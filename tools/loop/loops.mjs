#!/usr/bin/env node
/**
 * The loop board: every area that learns, its one number, and whether the
 * loop is actually moving it (docs/loop.md, "Loops everywhere").
 *
 *   node tools/loop/loops.mjs            the board (text)
 *   node tools/loop/loops.mjs --json     the same, as JSON
 *   node tools/loop/loops.mjs --record   append today's values to metrics/loops.jsonl
 *
 * Registry: metrics/loops.json. History: metrics/loops.jsonl (append-only).
 * A running loop whose number hasn't improved over its last 3 snapshots is
 * flagged "flat: change or retire" for the retro. Dependency-free.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { load, measures, calibration, backlog, jsonl } from './next.mjs';
import { trace } from './research.mjs';
import { summary as evalSummary } from '../evals/run.mjs';
import { headline } from '../metrics/performance.mjs';

const ROOT = new URL('../../', import.meta.url);
/** Snapshots a loop gets to show movement before it's called flat. */
export const FLAT_AFTER = 3;

/** Median of numbers, or null. */
export function median(xs) {
  const v = xs.filter((x) => typeof x === 'number').sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * Has a loop's number improved across its last snapshots?
 * @param {number[]} values oldest first, current last
 * @param {'up'|'down'} better
 * @returns {'moving'|'flat'|'slipping'|'new'}
 */
export function trend(values, better) {
  const v = values.filter((x) => typeof x === 'number');
  if (v.length < 2) return 'new';
  const sign = better === 'down' ? -1 : 1;
  const last = v.slice(-FLAT_AFTER - 1);
  const d = sign * (last.at(-1) - last[0]);
  if (d > 0) return 'moving';
  if (d < 0) return 'slipping';
  return last.length > FLAT_AFTER ? 'flat' : 'new';
}

/**
 * Recovery loop measure: followed and agreed, over the last 14 days of readiness signals.
 * @param {object[]} signals owner signals (private ledger) @returns {number|null}
 */
export function recoveryAgree(signals, now = Date.now()) {
  const r = (signals ?? []).filter((g) => g.kind === 'readiness' && Date.parse(g.at) > now - 14 * 86400000);
  return r.length ? r.filter((g) => g.followed && g.agreed).length / r.length : null;
}

/**
 * Eval loop measures from metrics/evals.jsonl (tools/evals/run.mjs --record):
 * each case's latest row, summed as run.mjs does. Null with no rows.
 * @param {object[]} rows
 */
export function latestEvals(rows) {
  const last = new Map();
  for (const r of rows ?? []) if (r.id && (!last.has(r.id) || r.at >= last.get(r.id).at)) last.set(r.id, r);
  if (!last.size) return null;
  return evalSummary([...last.values()].map((r) => ({ ...r, ok: r.kind !== 'regression' || r.pass === r.n })));
}

/** Current value of every measure a loop can name. */
export function values(s, kitLines = null) {
  const m = measures(s);
  const ci = s.ci.filter((r) => r.kind === 'push' && typeof r.push_to_live_s === 'number').slice(-20);
  const cal = calibration(s.signals, s.variants);
  const k = backlog(s.findings, s.commits7d ?? null, []);
  return {
    ...m.now,
    'ship.pushToLive': median(ci.map((r) => r.push_to_live_s)),
    'ship.lastAt': ci.at(-1)?.pushed_at ?? null,
    'panel.agree': cal.compared ? cal.agree / cal.compared : null,
    'ideas.yield': k.warming ? null : k.yield,
    'ideas.sparks7d': k.sparks7d,
    'kit.claudeLines': kitLines,
    // Recovery loop (P-86): of the owner's readiness check-ins in the last 14 days, the share where he
    // followed the call and agreed with it after. Null until there is one.
    'recovery.agree': recoveryAgree(s.signals),
    // Research loop: of problem findings marked fixed, the share a re-test verified (tools/loop/research.mjs).
    'research.closed': trace(s.findings).closure,
    // Eval loops (ADR 0020): coach judgment and agent rule-following, as mean capability pass rates;
    // regression cases at 100% as the guard (tools/evals/run.mjs).
    'evals.coach': s.evals?.coach ?? null,
    'evals.agents': s.evals?.agents ?? null,
    'evals.regression': s.evals?.regression ?? null,
    // Performance loop (North Star, Dec 20): agent tokens per validated change over 7 days (tools/metrics/performance.mjs).
    'perf.tokensPerChange': s.perf ? headline({ ci: s.perf.ci, cost: s.perf.cost, since: new Date((s.now ?? new Date()).getTime() - 7 * 864e5).toISOString(), now: s.now ?? new Date() }).tokens_per_validated_change : null,
    prev: { ...m.prev, 'ship.pushToLive': median(s.ci.filter((r) => r.kind === 'push' && typeof r.push_to_live_s === 'number').slice(-40, -20).map((r) => r.push_to_live_s)) },
  };
}

/**
 * The board: each loop with its value, target, trend over its history, and
 * a verdict. The loops loop is computed last, from the others' trends.
 */
export function board(registry, vals, history = []) {
  const prev = vals.prev || {};
  // Snapshots once recorded; until then, the measure's own previous round where one exists.
  const series = (id, measure) => {
    const h = history.filter((x) => x.loop === id).map((x) => x.value);
    return h.length || !(measure in prev) ? h : [prev[measure]];
  };
  const rows = registry.loops.map((l) => {
    const value = l.measure ? vals[l.measure] ?? null : null;
    const t = l.status === 'running' && l.id !== 'loops' ? trend([...series(l.id, l.measure), value], l.better) : 'new';
    const atTarget = value !== null && (l.better === 'down' ? value <= l.target : value >= l.target);
    const verdict = l.status !== 'running' ? 'proposed: needs a measure before it runs'
      : l.id === 'ideas' && value === null ? `warming up: ${vals['ideas.sparks7d']} sparks so far, judged after a week`
      : value === null && l.id !== 'loops' ? 'no data yet'
      : t === 'flat' ? 'flat: change or retire (retro)'
      : t === 'slipping' ? 'slipping: fix lane' : atTarget ? 'at target: raise it (retro)' : t;
    return { ...l, value, trend: t, verdict };
  });
  const running = rows.filter((r) => r.status === 'running' && r.id !== 'loops' && r.value !== null);
  const judged = running.filter((r) => r.trend !== 'new');
  const meta = rows.find((r) => r.id === 'loops');
  if (meta) {
    meta.value = judged.length ? judged.filter((r) => r.trend === 'moving').length / judged.length : null;
    meta.verdict = meta.value === null ? 'no data yet: needs 2 snapshots per loop' : meta.value >= meta.target ? 'at target' : 'some loops stuck: retro';
  }
  return rows;
}

const fmt = (v) => (v === null || v === undefined ? '—' : Number.isInteger(v) ? String(v) : v.toFixed(2));

/** The board as text. */
export function text(rows) {
  return ['Loop board (one number per loop; --record each lap to see movement)', '',
    ...rows.map((r) => `${r.id.padEnd(9)} ${r.area.padEnd(20)} ${(r.measure || '—').padEnd(16)} ${fmt(r.value).padStart(5)} → ${r.better === 'down' ? '≤' : '≥'}${r.target}  ${r.verdict}`)].join('\n');
}

function main(argv) {
  const read = (p) => (existsSync(new URL(p, ROOT)) ? readFileSync(new URL(p, ROOT), 'utf8') : '');
  const s = { ...load(), ci: jsonl(read('metrics/ci.jsonl')), evals: latestEvals(jsonl(read('metrics/evals.jsonl'))) };
  const registry = JSON.parse(read('metrics/loops.json'));
  const history = jsonl(read('metrics/loops.jsonl'));
  const rows = board(registry, values(s, read('CLAUDE.md').split('\n').length - 1), history);
  if (argv.includes('--record')) {
    const at = new Date().toISOString();
    const lines = rows.filter((r) => r.status === 'running' && r.value !== null).map((r) => JSON.stringify({ at, loop: r.id, value: r.value }));
    appendFileSync(new URL('metrics/loops.jsonl', ROOT), lines.join('\n') + '\n');
    console.log(`recorded ${lines.length} loops`);
    return;
  }
  console.log(argv.includes('--json') ? JSON.stringify(rows, null, 2) : text(rows));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));

#!/usr/bin/env node
/**
 * The decide step of the learning loop (docs/loop.md): read every evidence
 * source the repo and the private project folder hold, say where the bar
 * stands, and rank what the next round should work on.
 *
 *   node tools/loop/next.mjs                 lap card for an agent (text)
 *   node tools/loop/next.mjs --json          the same, as JSON
 *   node tools/loop/next.mjs --owner         five plain lines for the owner
 *   node tools/loop/next.mjs --headroom 0.6  scale fan-out width to usage left (0-1)
 *   node tools/loop/next.mjs --promote       record the next bar rung if earned
 *   node tools/loop/next.mjs --write         run the efficiency audit with writes first (coordinator, nightly)
 *
 * Sources: docs/ux-scores.csv (tuned tasks; held-out rows are task ids ho-* and hv<N>-*;
 * slice rounds are skipped for the bar),
 * docs/eyes-off-scores.csv, docs/strength-scores.csv (strength rounds: one
 * summary row per round, task 'all', pass = the round's rate; method
 * 'pictures' = could_do yes on technique pictures), metrics/bar.json, metrics/findings.jsonl,
 * metrics/incidents.jsonl, metrics/variants.jsonl, docs/ideas.md, and the
 * owner's signals in $LOOP_PRIVATE_DIR/owner-signals.jsonl (default
 * /mnt/project-files/domestique/loop; absent in CI, which is fine), and the
 * last metrics/efficiency.jsonl row. Read-only by default (every builder
 * runs it): only `--write` first runs the efficiency audit with --file
 * --ratchet (tools/metrics/efficiency.mjs, ADR 0023), so a process budget
 * breach becomes a ranked spark with no human step. The coordinator (or a
 * nightly) runs `npm run loop -- --write`; CI or LOOP_NO_EFFICIENCY=1 skips
 * it even then.
 * Dependency-free; every function below is pure except load() and main().
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { adjustedWald, pct } from '../ux-eval/stats.mjs';
import { trace, reviewerStats, secondReads, text as researchText } from './research.mjs';
import { top as topSparks, sparksOf, text as sparksText } from './sparks.mjs';
import { due, start, line as repeatLine, load as loadMisses } from './repeats.mjs';
import { weight, line as focusLine, loadFocus } from './focus.mjs';
import { loadSizes, sizeOf } from '../ux-eval/bank-size.mjs';
import { isBlind, scopeOf, effectiveSample } from '../ux-eval/method.mjs';
import { training, lines as perfLines, load as loadPerf } from '../metrics/performance.mjs';

const ROOT = new URL('../../', import.meta.url);
export const PRIVATE_DIR = process.env.LOOP_PRIVATE_DIR || '/mnt/project-files/domestique/loop';

/** Weight of an owner signal by how he formed it: on the bike beats a screenshot. */
export const BASIS_WEIGHT = { ride: 3, tried: 2, shots: 1, none: 0.5 };

/** Parse JSON lines, skipping blanks and broken lines. */
export function jsonl(text = '') {
  return text.split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

/** Parse a simple CSV with a header row into objects. */
export function csv(text = '') {
  const [head, ...lines] = text.trim().split('\n');
  if (!head) return [];
  const cols = head.split(',');
  return lines.filter(Boolean).map((l) => Object.fromEntries(l.split(',').map((v, i) => [cols[i], v])));
}

/**
 * Group score rows into rounds (date|commit|method), in file order, keeping
 * only rows that pass the filter. Each round: pass rate, mean ease, n.
 * Panel rows (blind-panel, ADR 0029) key as blind, so a round is one round;
 * its interval is drawn on the effective sample (ci.n: a panel's riders
 * count once per task; method.mjs, review ab0f8b9).
 * @param {object[]} rows score rows
 * @param {(r: object) => boolean} keep
 */
export function roundsOf(rows, keep, bankOf = () => '') {
  const groups = new Map();
  for (const r of rows.filter(keep)) {
    const b = bankOf(r.task);
    const k = `${r.date}|${r.commit}|${scopeOf(r.method)}${b ? `|${b}` : ''}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return [...groups].map(([key, rs]) => {
    const eases = rs.map((r) => Number(r.ease)).filter((n) => n > 0);
    const x = rs.reduce((s, r) => s + (Number(r.pass) || 0), 0);
    const eff = effectiveSample(rs);
    return {
      key, commit: rs[0].commit, bank: bankOf(rs[0].task) || 'tuned', tasks: new Set(rs.map((r) => r.task)).size, n: rs.length, x,
      pass: x / rs.length,
      ci: adjustedWald(eff.x, eff.n),
      seq: eases.length ? eases.reduce((a, b) => a + b, 0) / eases.length : null,
    };
  });
}

/** Held-out bank of a task id: ho-* is the first bank, hv<N>-* bank vN; null for the tuned bank. */
export const heldBank = (task = '') => { const v = /^hv(\d+)-/.exec(task); return v ? `heldout-v${v[1]}` : /^ho-/.test(task) ? 'heldout' : null; };
const isHeldOut = (r) => heldBank(r.task) !== null;
/**
 * Drop slice rounds (tools/ux-eval/slice.mjs), so a 5-task slice is never
 * read as the full set. A round that metrics/rounds.jsonl records with
 * `bank_size` is a slice exactly when that row says `slice: true` (round.mjs
 * report --log writes it); otherwise a round with fewer distinct tasks than
 * its bank's recorded size (tools/ux-eval/bank-size.mjs, the same helper
 * rounds.mjs reads: tasks.json for the tuned bank) is a slice. Only a bank
 * with no recorded size falls back to the most tasks any of its rounds
 * scored (legacy banks; review 8104a0e).
 * @param {object[]} rounds roundsOf() output
 * @param {{sizes?: Map<string, number>, recorded?: object[]}} [o] sizes: bank-size sizes(); recorded: rounds.jsonl rows
 */
export function fullRounds(rounds, { sizes: known = new Map(), recorded = [] } = {}) {
  const most = new Map();
  for (const r of rounds) most.set(r.bank, Math.max(most.get(r.bank) || 0, r.tasks));
  const told = new Map(recorded.filter((x) => 'bank_size' in x && typeof x.slice === 'boolean').map((x) => [x.round, x.slice]));
  return rounds.filter((r) => (told.has(r.key) ? !told.get(r.key) : r.tasks >= sizeOf(r.bank, known, most.get(r.bank))));
}
/** A findings row is a problem unless it is an opportunity (kind: opportunity). */
const isProblem = (f) => f.kind !== 'opportunity';
/**
 * Severity rule (docs/loop.md): a severity 3 that one rider found is logged
 * `status: "candidate"` and counts toward the bar only once a second rider
 * or a reviewer confirms it (a row with the same id, `status: "open"`,
 * `confirmed_by`). Candidates show on the card but never block shipping.
 */
export const isCandidate = (f) => isProblem(f) && f.status === 'candidate';
const COST = { S: 1, M: 3, L: 8 };

/** Rank an opportunity like an idea: points it may move x confidence / cost. */
export function oppRank(o) {
  if (o.rank !== undefined && o.rank !== null) return Number(o.rank);
  const moves = Number(o.moves) || 0;
  return moves ? Math.round((moves * (Number(o.confidence) || 0.5)) / (COST[o.cost] || 3) * 10) / 10 : null;
}

/** Latest row per id wins (append-only ledgers update by appending). */
export function latestById(rows) {
  const m = new Map();
  for (const r of rows) if (r.id) m.set(r.id, { ...(m.get(r.id) || {}), ...r });
  return [...m.values()];
}

/**
 * Ideas from docs/ideas.md headers: "### I-3: Name  (date, status, phase, stream, issue)"
 * and the "rank <n>" on their Score line.
 */
export function parseIdeas(md = '') {
  const out = [];
  for (const block of md.split(/\n(?=### )/)) {
    const h = block.match(/^### ([IO]-\d+): (.+?)\s+\(([^)]*)\)/);
    if (!h) continue;
    const [, id, name, meta] = h;
    const status = (meta.split(',')[1] || '').trim();
    const rank = Number((block.match(/rank (\d+(?:\.\d+)?)/) || [])[1]) || null;
    out.push({ id, name, status, rank, owner: id.startsWith('I-') });
  }
  return out;
}

/**
 * Every measure the bar can name, now and at the previous round.
 * @param {object} s state from load()
 */
export function measures(s) {
  // the bar reads full rounds only; each held-out bank version is its own round
  const banks = { sizes: s.bankSizes ?? new Map(), recorded: s.rounds ?? [] };
  const tuned = fullRounds(roundsOf(s.scores, (r) => isBlind(r.method) && !isHeldOut(r)), banks);
  const held = fullRounds(roundsOf(s.scores, (r) => isBlind(r.method) && isHeldOut(r), heldBank), banks);
  const eyes = roundsOf(s.eyesOff, () => true);
  // The owner is the primary real tester (P-305): his persona's share of the latest full held-out round,
  // shown beside the bar, not gated (6 or so answers a round is too few to gate on)
  const ownerOf = (r) => (r ? roundsOf(s.scores, (x) => isBlind(x.method) && x.persona === 'owner' && `${x.date}|${x.commit}|${scopeOf(x.method)}|${heldBank(x.task)}` === r.key, heldBank)[0] ?? null : null);
  const ownerNow = ownerOf(held.at(-1));
  // strength: lifter task rounds (pass), and technique-picture rounds (could do it safely: yes)
  const lift = roundsOf(s.strength ?? [], (r) => r.method !== 'pictures');
  const pics = roundsOf(s.strength ?? [], (r) => r.method === 'pictures');
  const findings = latestById(s.findings).filter(isProblem);
  const open = (sev) => (findings.length ? findings.filter((f) => f.status === 'open' && Number(f.severity) >= sev).length : null);
  const open34 = open(3);
  const open2 = open(2);
  const candidates34 = findings.length ? findings.filter((f) => isCandidate(f) && Number(f.severity) >= 3).length : null;
  const sigs = ownerSignals(s.signals);
  const judged = sigs.filter((g) => ['rating', 'ride', 'demo'].includes(g.kind) && g.basis !== 'none' && g.verdict).slice(-5);
  const notWorse = judged.length ? judged.filter((g) => g.verdict !== 'worse').length / judged.length : null;
  const at = (rs, i, f) => (rs.at(i) ? rs.at(i)[f] : null);
  return {
    now: {
      'tuned.pass': at(tuned, -1, 'pass'), 'tuned.seq': at(tuned, -1, 'seq'),
      'heldout.pass': at(held, -1, 'pass'), 'heldout.seq': at(held, -1, 'seq'),
      'eyesoff.pass': at(eyes, -1, 'pass'),
      'strength.pass': at(lift, -1, 'pass'), 'strength.safe': at(pics, -1, 'pass'),
      'sev34.open': open34, 'sev34.candidates': candidates34, 'sev2.open': open2,
      'heldout.owner.pass': ownerNow?.pass ?? null, 'heldout.owner.seq': ownerNow?.seq ?? null, 'heldout.owner.n': ownerNow?.n ?? 0,
      'owner.notWorse': notWorse, 'owner.rides': sigs.filter((g) => g.kind === 'ride').length,
    },
    prev: {
      'tuned.pass': at(tuned, -2, 'pass'), 'tuned.seq': at(tuned, -2, 'seq'),
      'heldout.pass': at(held, -2, 'pass'), 'heldout.seq': at(held, -2, 'seq'),
      'eyesoff.pass': at(eyes, -2, 'pass'),
      'strength.pass': at(lift, -2, 'pass'), 'strength.safe': at(pics, -2, 'pass'),
    },
    rounds: { tuned: tuned.length, heldout: held.length, eyesoff: eyes.length, strength: lift.length, pictures: pics.length },
    // 95% adjusted Wald intervals for the latest pass rates (tools/ux-eval/stats.mjs)
    ci: { 'tuned.pass': at(tuned, -1, 'ci'), 'heldout.pass': at(held, -1, 'ci'), 'eyesoff.pass': at(eyes, -1, 'ci'), 'strength.pass': at(lift, -1, 'ci'), 'strength.safe': at(pics, -1, 'ci') },
  };
}

/** Owner signals with resolve rows folded in (append-only file). */
export function ownerSignals(rows = []) {
  const resolved = new Map(rows.filter((r) => r.kind === 'resolve').map((r) => [r.ref, r.by]));
  return rows.filter((r) => r.kind !== 'resolve').map((r) => ({ ...r, resolvedBy: resolved.get(r.id) || null }));
}

/** Does a value meet a criterion? null (no data yet) never meets. */
export function meets(value, op, target) {
  if (value === null || value === undefined || Number.isNaN(value)) return false;
  return op === '<=' ? value <= target : value >= target;
}

/** Criteria of rung i, cumulative: rung 3 carries rungs 1-2's checks, later rungs overriding a measure. */
export function criteriaOf(bar, i) {
  const m = new Map();
  for (const r of bar.rungs.slice(0, i + 1)) for (const c of r.criteria) m.set(c.measure, c);
  return [...m.values()];
}

/**
 * Where the bar stands: the rung we hold ourselves to (one past the last
 * reached, capped), each check now, and whether the next rung is earned
 * (met now and at the previous round for round-based measures).
 */
export function barStatus(bar, m) {
  const reached = bar.reached?.length || 0;
  const top = reached >= bar.rungs.length;
  const idx = Math.min(reached, bar.rungs.length - 1);
  const checks = criteriaOf(bar, idx).map((c) => {
    const value = m.now[c.measure];
    const met = meets(value, c.op, c.target);
    const prevMet = c.measure in m.prev ? meets(m.prev[c.measure], c.op, c.target) : met;
    return { ...c, value, met, prevMet };
  });
  const earned = !top && checks.every((c) => c.met && c.prevMet);
  return { rung: bar.rungs[idx], index: idx, reached, top, checks, earned };
}

/** Owner verdicts against what the blind panel shipped: does the panel judge like he does? */
export function calibration(signals, variants) {
  const shipped = new Set(variants.filter((v) => v.status === 'shipped' && v.sha).map((v) => String(v.sha).slice(0, 7)));
  const rated = ownerSignals(signals).filter((g) => g.verdict && g.change && shipped.has(String(g.change).slice(0, 7)));
  const disagree = rated.filter((g) => g.verdict === 'worse');
  return { compared: rated.length, agree: rated.length - disagree.length, disagree };
}

/** Fan-out width per open design question from usage headroom (0-1), or null if unknown. */
export function width(headroom) {
  if (headroom === null || headroom === undefined || Number.isNaN(headroom)) return null;
  return headroom > 0.5 ? 5 : headroom > 0.2 ? 3 : 1;
}

/**
 * The next round's work in two lanes, served every lap (docs/loop.md):
 * fix (unguarded incidents, open severity 4-3, owner reactions not yet
 * answered, bar gaps) and grow (owner and our ideas, logged opportunities,
 * and bright spots: changes the owner liked on the bike or a device, to
 * build on). Severity 3-4 blocks shipping, not exploring. While a focus is
 * in force (s.focus, which load() reads from metrics/focus.json; none by default), demoted-line
 * fix items move after the rest and demoted grow ranks are multiplied by its
 * factor, so they sort below the lead line until it expires. Candidates
 * (one rider's severity 3, unconfirmed) are listed apart and block nothing.
 * @returns {{fix: object[], grow: object[], candidates: object[]}}
 */
export function queue(s, m, status) {
  const fix = [];
  for (const i of s.incidents.filter((x) => !x.guard)) fix.push({ why: 'incident without a guard', what: i.cause, plain: i.cause, kind: 'incident' });
  const open = latestById(s.findings).filter((f) => isProblem(f) && f.status === 'open' && Number(f.severity) >= 3)
    .sort((a, b) => b.severity - a.severity);
  for (const f of open) fix.push({ why: `severity ${f.severity} open (blocks ship)`, what: `${f.id} ${f.where}${f.task ? ` [${f.task}]` : ''}`, stream: f.stream, plain: f.where, kind: 'finding' });
  if (s.repeat) fix.push({ why: 'the same kind of miss, a third time or more: start its fix, no need to ask', what: repeatLine(s.repeat), plain: `stop a repeat: ${s.repeat.name}`, kind: 'repeat' });
  const candidates = latestById(s.findings).filter((f) => isCandidate(f) && Number(f.severity) >= 3)
    .sort((a, b) => b.severity - a.severity)
    .map((f) => ({ why: `severity ${f.severity} candidate: one rider; needs a second rider or a reviewer`, what: `${f.id} ${f.where}${f.task ? ` [${f.task}]` : ''}`, stream: f.stream, plain: f.where, kind: 'candidate' }));
  const sigs = ownerSignals(s.signals).filter((x) => !x.resolvedBy);
  for (const g of sigs.filter((x) => ['worse', 'mixed'].includes(x.verdict)))
    fix.push({ why: `owner said ${g.verdict} (${g.basis})`, what: `${g.id} ${g.change || ''} ${g.note || ''}`.trim(), plain: g.note || 'your last reaction', kind: 'owner' });
  for (const c of status.checks.filter((x) => !x.met))
    fix.push({ why: `bar gap: ${c.label}`, what: `${c.measure} is ${fmt(c.value)}, needs ${c.op} ${c.target}`, plain: c.label, kind: 'bar' });
  const focus = s.focus ?? null;
  const on = s.now ?? new Date();
  const w = (x) => weight(x, focus, on);
  fix.sort((a, b) => w(b) - w(a)); // stable: demoted items keep their order, after the rest

  const grow = [];
  for (const g of sigs.filter((x) => x.verdict === 'better' && ['ride', 'tried'].includes(x.basis)))
    grow.push({ rank: 99, why: `bright spot: owner liked it (${g.basis}), build on it`, what: `${g.id} ${g.change || ''} ${g.note || ''}`.trim(), plain: `build on ${g.change || g.note}`, kind: 'bright' });
  for (const x of parseIdeas(s.ideas).filter((i) => ['new', 'shaped', 'queued'].includes(i.status)))
    grow.push({ rank: x.rank, why: `${x.owner ? "owner's" : 'our'} idea, rank ${x.rank ?? 'not scored'}`, what: `${x.id} ${x.name}`, plain: x.name, kind: 'idea' });
  // Sparks: only the top 10 open ones are read (tools/loop/sparks.mjs), plus any already shaped or queued.
  const topIds = new Set(topSparks(s.findings, on, undefined, focus).map((r) => r.id));
  for (const o of latestById(s.findings).filter((f) => !isProblem(f) && (topIds.has(f.id) || ['shaped', 'queued'].includes(f.status)))) {
    const rank = oppRank(o);
    grow.push({ rank, why: `opportunity (${o.source || 'unsourced'}), rank ${rank ?? 'not scored'}`, what: `${o.id} ${o.where}${o.task ? ` [${o.task}]` : ''}`, stream: o.stream, plain: o.where, kind: 'opportunity' });
  }
  for (const g of grow) if (w(g) !== 1) { g.rank = g.rank === null || g.rank === undefined ? null : Math.round(g.rank * w(g) * 100) / 100; g.why += ', ranked below (focus)'; }
  grow.sort((a, b) => (b.rank ?? -1) - (a.rank ?? -1));
  return { fix, grow, candidates };
}

const fmt = (v) => (v === null || v === undefined ? 'no data' : Number.isInteger(v) ? String(v) : v.toFixed(2));

/** Commits on the checked-out branch in the last n days, or null where git can't say. */
function commitsSince(root, days) {
  try { return Number(execSync(`git rev-list --count --since="${days} days ago" HEAD`, { cwd: new URL(root).pathname, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()); } catch { return null; }
}

/**
 * Is work queueing up work? Sparks (P-n rows) logged in the last 7 days
 * against commits in the same days, the open grow lane, and the newest open
 * provocation to play with. Yield under 0.3 sparks per commit is flagged.
 */
export function backlog(findings, commits7d, grow, now = new Date()) {
  const since = new Date(now.getTime() - 7 * 864e5).toISOString().slice(0, 10);
  const opps = latestById(findings).filter((f) => !isProblem(f));
  const recent = opps.filter((o) => (o.at || '') >= since).length;
  const yieldPer = commits7d ? recent / commits7d : null;
  const provocation = opps.filter((o) => o.type === 'provocation' && (o.status || 'open') === 'open').at(-1) || null;
  const first = opps.map((o) => o.at).filter(Boolean).sort()[0] || null;
  const warming = !first || first > since; // under a week of sparks: commits before the habit would read as dry
  return { open: grow.length, sparks7d: recent, commits7d, yield: yieldPer, dry: !warming && yieldPer !== null && yieldPer < 0.3, warming, provocation };
}

/** Read every source; missing files read as empty. */
export function load(root = ROOT, privateDir = PRIVATE_DIR) {
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  const r = (p) => read(new URL(p, root));
  return {
    scores: csv(r('docs/ux-scores.csv')),
    eyesOff: csv(r('docs/eyes-off-scores.csv')),
    strength: csv(r('docs/strength-scores.csv')),
    bar: JSON.parse(r('metrics/bar.json') || '{"rungs":[]}'),
    findings: jsonl(r('metrics/findings.jsonl')),
    incidents: jsonl(r('metrics/incidents.jsonl')),
    variants: jsonl(r('metrics/variants.jsonl')),
    reviews: jsonl(r('metrics/reviews.jsonl')),
    efficiency: jsonl(r('metrics/efficiency.jsonl')).at(-1) || null,
    perf: loadPerf(root),
    focus: loadFocus(new URL('metrics/focus.json', root)),
    ...(({ rounds, sizes }) => ({ rounds, bankSizes: sizes }))(loadSizes(root)),
    ideas: r('docs/ideas.md'),
    signals: jsonl(read(`${privateDir}/owner-signals.jsonl`)),
    repeat: (({ rows, reg }) => start(due(rows, reg), reg))(loadMisses(privateDir)),
    hasPrivate: existsSync(privateDir),
    commits7d: commitsSince(root, 7),
  };
}

/** Assemble the lap: measures, bar, queue, calibration, width. */
export function lap(s, headroom = null) {
  const m = measures(s);
  const status = barStatus(s.bar, m);
  const q = queue(s, m, status);
  const research = { trace: trace(s.findings), reviewers: reviewerStats(s.findings, s.reviews || []), reads: secondReads(s.reviews || []) };
  const focus = s.focus ?? null;
  const sparks = { open: sparksOf(s.findings).filter((o) => (o.status || 'open') === 'open').length, top: topSparks(s.findings, s.now ?? new Date(), undefined, focus) };
  return { focus: focusLine(focus, s.now ?? new Date()), repeat: s.repeat ?? null, measures: m, bar: status, queue: q, sparks, research, backlog: backlog(s.findings, s.commits7d ?? null, q.grow), calibration: calibration(s.signals, s.variants), efficiency: s.efficiency ?? null, performance: s.perf ? training({ ...s.perf, now: s.now ?? new Date(), reset: s.reset ?? null }) : null, width: width(headroom), hasPrivate: s.hasPrivate, findingsLogged: s.findings.length };
}

/** Lap card for agents. */
export function text(l) {
  const b = l.bar;
  const out = [`Bar: rung ${b.index + 1}, ${b.rung?.name ?? '?'} (${b.reached} reached)${b.top ? '; top rung held: add a harder one (retro)' : ''}`];
  if (l.focus) out.unshift(l.focus);
  if (l.repeat) out.push(`Third time, start its fix: ${repeatLine(l.repeat)}`);
  const ci = (c) => (l.measures.ci?.[c.measure] ? ` [95% CI ${pct(l.measures.ci[c.measure])}, n ${l.measures.ci[c.measure].n}]` : '');
  for (const c of b.checks) out.push(`  ${c.met ? '✓' : '✗'} ${c.label}: ${fmt(c.value)}${ci(c)} (${c.op} ${c.target})${c.met && !c.prevMet ? ' (needs a second round)' : ''}${c.measure === 'sev34.open' && l.measures.now['sev34.candidates'] ? ` confirmed; ${l.measures.now['sev34.candidates']} more as candidates` : ''}`);
  const own = l.measures.now;
  if (own['heldout.owner.n']) out.push(`  · Owner slice, held-out (watch, not gated): pass ${fmt(own['heldout.owner.pass'])}, ease ${fmt(own['heldout.owner.seq'])}, n ${own['heldout.owner.n']}${own['heldout.owner.n'] < 10 ? ' (too few to read alone)' : ''}`);
  if (b.earned) out.push('  Earned: run --promote to raise the bar.');
  if (!l.findingsLogged) out.push('  Note: metrics/findings.jsonl is empty, so open severity is unknown, not zero.');
  if (!l.hasPrivate) out.push('  Note: no private folder here, so owner signals are not counted.');
  const lane = (name, xs) => {
    out.push('', `${name}:`);
    if (!xs.length) out.push('  (empty)');
    xs.slice(0, 6).forEach((x, i) => out.push(`  ${i + 1}. ${x.what}  ← ${x.why}${x.stream ? `, ${x.stream}` : ''}`));
  };
  lane('Fix lane (blocks shipping when severity 3-4)', l.queue.fix);
  const cand = l.queue.candidates || [];
  if (cand.length) {
    out.push('', `Candidates (${cand.length}, not counted toward the bar until a second rider or a reviewer confirms; confirm or drop them in the next round):`);
    cand.slice(0, 6).forEach((x, i) => out.push(`  ${i + 1}. ${x.what}${x.stream ? `, ${x.stream}` : ''}`));
  }
  lane('Grow lane (every lap takes at least one, whatever the fix lane holds)', l.queue.grow);
  const k = l.backlog;
  out.push('', `Backlog: ${k.open} open in the grow lane; ${k.sparks7d} sparks in 7 days${k.commits7d ? ` from ${k.commits7d} commits (${k.yield.toFixed(2)} per commit)` : ''}${k.dry ? '. DRY: work is not queueing up work; every builder logs 1-3 sparks (tools/loop/spark.mjs)' : ''}${k.warming ? '. Under a week of sparks, so no dry flag yet' : ''}`);
  if (k.provocation) out.push(`Provocation to play with: ${k.provocation.id} ${k.provocation.where}`);
  const e = efficiencyLine(l.efficiency);
  if (e) out.push('', e);
  if (l.performance) out.push('', 'Performance (the North Star, in training terms; tools/metrics/performance.mjs):', ...perfLines(l.performance).map((x) => `  ${x}`));
  if (l.sparks) out.push('', sparksText(l.sparks.top, l.sparks.open));
  if (l.research) out.push('', researchText(l.research.trace, l.research.reviewers, l.research.reads));
  const c = l.calibration;
  out.push('', `Panel vs owner: ${c.compared ? `${c.agree} of ${c.compared} agree` : 'nothing compared yet'}${c.disagree.length ? `; disagree on ${c.disagree.map((d) => d.change).join(', ')} (re-brief personas or keys)` : ''}`);
  out.push(`Fan-out: ${l.width ? `${l.width} variants per open design question` : 'pass --headroom 0-1 to size it'}`);
  return out.join('\n');
}

/**
 * One line on process cost from the last efficiency run (metrics/efficiency.jsonl):
 * budgets passing, the worst breach, zero-catch layers. null with no run yet.
 */
export function efficiencyLine(e) {
  if (!e) return null;
  const w = e.worst ? `; worst breach ${e.worst.metric} ${e.worst.value} vs ${e.worst.budget}` : '; no breach';
  const z = e.zero_catch?.length ? `; zero catches (path-only or remove): ${e.zero_catch.join(', ')}` : '';
  return `Efficiency: budgets passing ${e.passing}/${e.budgets}${w}${z} (${String(e.at).slice(0, 16)}; node tools/metrics/efficiency.mjs)`;
}

/** First clause of a line, for the owner's glance. */
const short = (t = '') => t.split(/[:;]/)[0].trim();

/** Five plain lines for the owner: where the climb stands and what's next. */
export function ownerText(l) {
  const b = l.bar;
  const met = b.checks.filter((c) => c.met).length;
  const gap = b.checks.find((c) => !c.met);
  const top = (xs) => xs.slice(0, 2).map((x) => short(x.plain)).join('; ') || 'nothing queued';
  return [
    `Climb: step ${b.index + 1} (${b.rung?.name ?? '?'}), ${met} of ${b.checks.length} checks held.`,
    gap ? `Biggest gap: ${gap.label} (${fmt(gap.value)}, aiming for ${gap.target}).` : 'Every check held. Next round proves it twice, then the bar goes up.',
    `Next fixes: ${top(l.queue.fix)}.`,
    `Next opportunities: ${top(l.queue.grow)}.`,
    `Backlog: ${l.backlog.open} openings waiting, ${l.backlog.sparks7d} new this week${l.backlog.dry ? ' (running dry)' : ''}.`,
    `Your reactions: ${l.calibration.compared ? `the test riders agreed with you on ${l.calibration.agree} of ${l.calibration.compared} changes` : 'none matched to a change yet'}.`,
  ].join('\n');
}

/** Run the writing efficiency audit before the card? Only on --write, never in CI (CI never writes metrics). */
export const shouldAudit = (argv = [], env = {}) => argv.includes('--write') && !env.CI && !env.LOOP_NO_EFFICIENCY;

async function main(argv) {
  const has = (f) => argv.includes(f);
  const hv = argv[argv.indexOf('--headroom') + 1];
  // self-correcting efficiency audit before the card: breaches become ranked sparks (ADR 0023)
  if (shouldAudit(argv, process.env)) {
    try {
      const { record, headSha } = await import('../metrics/efficiency.mjs');
      const { measure } = await import('../metrics/context.mjs'); // bytes each agent role loads at start, so the context budget ratchets too
      const { row } = record({ file: true, doRatchet: true, sha: headSha(), context: await measure().catch(() => null) });
      if (!has('--json') && (row.filed.length || row.ratcheted.length)) console.log(`Efficiency audit: filed ${row.filed.join(', ') || 'nothing'}; ratcheted ${row.ratcheted.map((c) => `${c.metric} ${c.from} → ${c.to}`).join(', ') || 'nothing'}\n`);
    } catch (e) { console.error(`efficiency audit skipped: ${e.message}`); }
  }
  const s = { ...load(), reset: process.env.USAGE_RESET_UTC || null };
  const l = lap(s, has('--headroom') ? Number(hv) : null);
  if (has('--promote')) {
    if (!l.bar.earned) { console.log('Not earned yet:\n' + text(l)); return 1; }
    const bar = s.bar;
    bar.reached = [...(bar.reached || []), { rung: l.bar.rung.id, at: new Date().toISOString().slice(0, 10), evidence: Object.fromEntries(l.bar.checks.map((c) => [c.measure, c.value])) }];
    writeFileSync(new URL('metrics/bar.json', ROOT), JSON.stringify(bar, null, 2) + '\n');
    console.log(`Reached ${l.bar.rung.name}. The next rung is now the bar.`);
    return 0;
  }
  console.log(has('--json') ? JSON.stringify(l, null, 2) : has('--owner') ? ownerText(l) : text(l));
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2)).then((code) => { process.exitCode = code; });

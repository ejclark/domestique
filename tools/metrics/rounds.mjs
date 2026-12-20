#!/usr/bin/env node
/**
 * Fold docs/ux-scores.csv into metrics/rounds.jsonl: one row per UX round
 * (date, commit, method), appended once; rows already there are kept.
 *
 *   node tools/metrics/rounds.mjs [--dry] [--explicit '{"heldout-v4":{"size":15,"slice":true}}']
 *
 * Fields: see metrics/README.md. Dependency-free.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { adjustedWald } from '../ux-eval/stats.mjs';
import { SEQ_STEM } from '../ux-eval/seq.mjs';
import { loadSizes, sizeOf } from '../ux-eval/bank-size.mjs';
import { scopeOf, effectiveSample, PANEL_METHOD } from '../ux-eval/method.mjs';

const CSV = new URL('../../docs/ux-scores.csv', import.meta.url);
const FILE = new URL('../../metrics/rounds.jsonl', import.meta.url);

/**
 * The held-out bank a task id belongs to: `heldout-vN` for `hvN-*`,
 * `heldout` for `ho-*`, '' for a tuned task. One function so every reader of
 * the ledger folds ids the same way (round.mjs report uses it too).
 * @param {string} id
 */
export function heldoutOf(id) {
  const s = String(id || '');
  const v = /^hv(\d+)-/.exec(s);
  return v ? `heldout-v${v[1]}` : s.startsWith('ho-') ? 'heldout' : '';
}

/**
 * Rounds from score rows: pass rate overall and per persona, its 95%
 * adjusted Wald interval (`pass_ci95`, tools/ux-eval/stats.mjs), mean ease
 * (SEQ), and which ease wording the riders saw (`scale`: `seq` for the
 * standard Single Ease Question, `legacy` for our older "how easy was it to
 * find" wording) when `scaleOf` can tell.
 * A round that scored fewer distinct tasks than its bank holds is a slice
 * (`slice: true`, `slice_of`: the bank's size), so its score is never read
 * as the full set's. Panel rows (method blind-panel, ADR 0029) fold into
 * their blind round; the round records `panel` (riders per agent), `n_eff`
 * (observations: a task's panel riders count once) and, from round.mjs
 * report --log, `agents` and the `independence` check, and `pass_ci95` is
 * drawn on the effective sample (review ab0f8b9). Bank size is recorded, not guessed (review 8104a0e):
 * `explicit[bank]` ({size, slice, date, commit}: what round.mjs report --log
 * knows; slice applies to that date and commit's round only), else
 * `bankSize(bank)` (tools/ux-eval/bank-size.mjs: tasks.json for the tuned
 * bank, recorded `bank_size` rows for held-out banks); a round sized that
 * way carries `bank_size` and an explicit `slice` true or false. Only a bank
 * with no recorded size falls back to the most distinct tasks any round of
 * it scored (legacy banks, each ran in full before slices existed).
 * @param {string} csv text of docs/ux-scores.csv
 * @param {{scaleOf?: (commit: string) => 'seq'|'legacy'|null, bankSize?: (bank: string) => number|null, explicit?: Record<string, {size?: number, slice?: boolean, agents?: number, panel?: number, independence?: object}>}} [o]
 * @returns {object[]}
 */
export function roundsFromCsv(csv, { scaleOf = () => null, bankSize = () => null, explicit = {} } = {}) {
  const [head, ...lines] = csv.trim().split('\n');
  const cols = head.split(',');
  const groups = new Map();
  for (const line of lines) {
    const r = Object.fromEntries(line.split(',').map((v, i) => [cols[i], v]));
    // Held-out rows (task ids ho-*) are their own round, so a tuned-bank
    // score never hides a held-out one; tuned rounds keep the 3-part key.
    const held = heldoutOf(r.task);
    // panel rows (blind-panel) join their blind round: one round, one key (ADR 0029)
    const key = `${r.date}|${r.commit}|${scopeOf(r.method)}${held ? `|${held}` : ''}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  const distinct = (rs) => new Set(rs.map((r) => r.task)).size;
  const seen = new Map();
  for (const [key, rs] of groups) {
    const bank = key.split('|')[3] || 'tuned';
    seen.set(bank, Math.max(seen.get(bank) || 0, distinct(rs)));
  }
  return [...groups].map(([key, rs]) => {
    const [date, commit, method, held] = key.split('|');
    const bank = held || 'tuned';
    const ex = explicit[bank] || {};
    const mine = !ex.commit || (ex.commit === commit && ex.date === date); // slice is told for the logged round only
    const recorded = ex.size ?? bankSize(bank);
    const size = recorded ?? seen.get(bank);
    const isSlice = mine && typeof ex.slice === 'boolean' ? ex.slice : distinct(rs) < size;
    const slice = recorded ? { bank_size: recorded, slice: isSlice, ...(isSlice ? { slice_of: recorded } : {}) } : isSlice ? { slice: true, slice_of: size } : {};
    const by_persona = {};
    for (const r of rs) {
      const p = (by_persona[r.persona] ??= { n: 0, pass: 0 });
      p.n++;
      p.pass += Number(r.pass) || 0;
    }
    const eases = rs.map((r) => Number(r.ease)).filter((n) => n > 0);
    const pass = rs.reduce((s, r) => s + (Number(r.pass) || 0), 0);
    // the interval counts a panel's riders once per task (review ab0f8b9); the point estimate stays per answer
    const eff = effectiveSample(rs);
    const ci = adjustedWald(eff.x, eff.n);
    const panelled = rs.some((r) => r.method === PANEL_METHOD);
    const told = ex.commit && mine ? { ...(Number.isInteger(ex.agents) ? { agents: ex.agents } : {}), ...(ex.independence ? { independence: ex.independence } : {}) } : {};
    const scale = method === 'blind' || method === 'live' ? scaleOf(commit) : null;
    return { round: key, date, commit, method, bank: held || 'tuned', tasks: rs.length, pass_rate: Math.round((pass / rs.length) * 1000) / 1000, pass_ci95: [ci.lo, ci.hi].map((v) => Math.round(v * 1000) / 1000), seq_mean: eases.length ? Math.round((eases.reduce((a, b) => a + b, 0) / eases.length) * 10) / 10 : null, ...(scale ? { scale } : {}), ...slice, ...(panelled ? { panel: (ex.commit && mine && ex.panel) || eff.panel, n_eff: eff.n } : {}), ...told, by_persona, source: 'docs/ux-scores.csv' };
  });
}

/**
 * Which ease wording a round scored at `commit` saw: `seq` when the commit
 * descends from the first one whose seq.mjs carried the standard SEQ stem
 * (found with git's pickaxe, so a rebase can't stale it), else `legacy`;
 * null where git can't say. A round rendered with `render.mjs --seq legacy`
 * after the switch is mislabelled `seq`: say so in its note.
 */
export function gitScaleOf(cwd = new URL('../../', import.meta.url).pathname) {
  const git = (...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  let since = null;
  try { since = git('log', '-S', SEQ_STEM, '--format=%H', '--reverse', '--', 'tools/ux-eval/seq.mjs').split('\n')[0] || null; } catch { return () => null; }
  return (commit) => {
    if (!since) return 'legacy';
    try { git('merge-base', '--is-ancestor', since, commit); return 'seq'; } catch (e) { return e.status === 1 ? 'legacy' : null; }
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const have = new Set(existsSync(FILE) ? readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).round) : []);
  const { sizes: known } = loadSizes();
  const i = process.argv.indexOf('--explicit'); // round.mjs report --log: {bank: {size, slice}} for the round it logs
  const explicit = i > 0 ? JSON.parse(process.argv[i + 1]) : {};
  const fresh = roundsFromCsv(readFileSync(CSV, 'utf8'), { scaleOf: gitScaleOf(), bankSize: (b) => sizeOf(b, known), explicit }).filter((r) => !have.has(r.round));
  if (process.argv.includes('--dry')) fresh.forEach((r) => console.log(JSON.stringify(r)));
  else if (fresh.length) appendFileSync(FILE, fresh.map((r) => JSON.stringify(r)).join('\n') + '\n');
  console.error(`rounds.jsonl: +${fresh.length}`);
}

#!/usr/bin/env node
/**
 * Fold docs/ux-scores.csv into metrics/rounds.jsonl: one row per UX round
 * (date, commit, method), appended once; rows already there are kept.
 *
 *   node tools/metrics/rounds.mjs [--dry]
 *
 * Fields: see metrics/README.md. Dependency-free.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { adjustedWald } from '../ux-eval/stats.mjs';
import { SEQ_STEM } from '../ux-eval/seq.mjs';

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
 * as the full set's. Bank size: `bankSize(bank)` when it knows (the tuned
 * bank's tasks.json), else the most distinct tasks any round of that bank
 * scored (held-out banks live outside the repo; each ran in full at least once).
 * @param {string} csv text of docs/ux-scores.csv
 * @param {{scaleOf?: (commit: string) => 'seq'|'legacy'|null, bankSize?: (bank: string) => number|null}} [o]
 * @returns {object[]}
 */
export function roundsFromCsv(csv, { scaleOf = () => null, bankSize = () => null } = {}) {
  const [head, ...lines] = csv.trim().split('\n');
  const cols = head.split(',');
  const groups = new Map();
  for (const line of lines) {
    const r = Object.fromEntries(line.split(',').map((v, i) => [cols[i], v]));
    // Held-out rows (task ids ho-*) are their own round, so a tuned-bank
    // score never hides a held-out one; tuned rounds keep the 3-part key.
    const held = heldoutOf(r.task);
    const key = `${r.date}|${r.commit}|${r.method}${held ? `|${held}` : ''}`;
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
    const size = bankSize(held || 'tuned') ?? seen.get(held || 'tuned');
    const slice = distinct(rs) < size ? { slice: true, slice_of: size } : {};
    const by_persona = {};
    for (const r of rs) {
      const p = (by_persona[r.persona] ??= { n: 0, pass: 0 });
      p.n++;
      p.pass += Number(r.pass) || 0;
    }
    const eases = rs.map((r) => Number(r.ease)).filter((n) => n > 0);
    const pass = rs.reduce((s, r) => s + (Number(r.pass) || 0), 0);
    const ci = adjustedWald(pass, rs.length);
    const scale = method === 'blind' || method === 'live' ? scaleOf(commit) : null;
    return { round: key, date, commit, method, bank: held || 'tuned', tasks: rs.length, pass_rate: Math.round((pass / rs.length) * 1000) / 1000, pass_ci95: [ci.lo, ci.hi].map((v) => Math.round(v * 1000) / 1000), seq_mean: eases.length ? Math.round((eases.reduce((a, b) => a + b, 0) / eases.length) * 10) / 10 : null, ...(scale ? { scale } : {}), ...slice, by_persona, source: 'docs/ux-scores.csv' };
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
  const tuned = JSON.parse(readFileSync(new URL('../../test/ux/tasks.json', import.meta.url), 'utf8')).tasks.length;
  const fresh = roundsFromCsv(readFileSync(CSV, 'utf8'), { scaleOf: gitScaleOf(), bankSize: (b) => (b === 'tuned' ? tuned : null) }).filter((r) => !have.has(r.round));
  if (process.argv.includes('--dry')) fresh.forEach((r) => console.log(JSON.stringify(r)));
  else if (fresh.length) appendFileSync(FILE, fresh.map((r) => JSON.stringify(r)).join('\n') + '\n');
  console.error(`rounds.jsonl: +${fresh.length}`);
}

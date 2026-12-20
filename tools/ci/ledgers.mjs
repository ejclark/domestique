#!/usr/bin/env node
/**
 * Union-merge safety for the append-only ledgers (ADR 0024). `.gitattributes`
 * merges metrics/*.jsonl with `merge=union`, so a rebase keeps both sides'
 * rows instead of stopping. That hides two clashes a conflict used to show:
 * two builders' rows claiming the same new id (P-n from spark.mjs, F-n from a
 * round draft), and one round logged twice. This check, run by
 * tools/ci/push.mjs after each rebase and by test/ship/metrics.test.js:
 *
 * - every metrics/*.jsonl line parses and each non-empty file ends with a newline;
 * - each finding id has exactly one first row: a row with `where` that is not
 *   a correction (`correction: true` rows restate `where` on purpose; status
 *   updates carry no `where`). Ids that already had several first rows
 *   before this check are grandfathered (GRANDFATHERED), never rewritten;
 * - round keys are unique: `round` in rounds.jsonl, `round|part` in round-cost.jsonl;
 *   and `metric|from` in budget-ratchets.jsonl: two ratchets from one budget
 *   are two parallel runs union-merged (review ab0f8b9; readers keep the tightest).
 *
 * On a P-n first-row clash the push renumbers the builder's own rows (lines
 * its commits add that main lacks) to the next free id (spark.mjs nextId)
 * and commits that; any other clash (an F-n, or one with no first row of the
 * builder's) is refused with the ids, since an F-n is cited by name in
 * reports and commits and must be renamed by hand.
 *
 *   node tools/ci/ledgers.mjs           check the checked-out metrics/, exit 1 on a problem
 *   node tools/ci/ledgers.mjs --json    the same, as JSON
 * Dependency-free; every function but main() is pure.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { nextId } from '../loop/spark.mjs';

/** Ids with several first rows before the check existed (Dec 20, 8104a0e review): listed, never rewritten. */
export const GRANDFATHERED = ['F-1', 'F-2', 'F-3', 'F-4', 'F-6', 'F-15', 'F-16', 'F-17', 'F-18', 'F-19', 'F-20', 'F-21', 'F-22', 'F-23', 'F-24', 'F-25', 'F-27', 'F-29', 'F-33', 'P-33', 'F-35', 'F-36', 'F-37', 'F-38', 'F-39', 'F-40', 'F-41', 'F-42', 'F-44', 'F-45', 'F-46', 'F-47', 'F-48', 'F-49', 'P-91'];

/** Unique-key rules per ledger: the key a row must not share with another row of the same file. */
export const KEYS = {
  'rounds.jsonl': (r) => r.round,
  'round-cost.jsonl': (r) => (r.round ? `${r.round}|${r.part ?? ''}` : null),
  'budget-ratchets.jsonl': (r) => (r.metric ? `${r.metric}|${r.from}` : null),
};

/** Parse JSONL text into {row, line} pairs plus the 1-based numbers of lines that don't parse. */
export function parse(text = '') {
  const rows = [], bad = [];
  text.split('\n').forEach((l, i) => { if (!l.trim()) return; try { rows.push({ row: JSON.parse(l), line: i + 1 }); } catch { bad.push(i + 1); } });
  return { rows, bad };
}

/** Is a findings row a first row (claims the id with its text)? */
export const isFirst = (r) => !!r && r.where !== undefined && r.correction !== true;

/**
 * Finding ids with more than one first row, minus the grandfathered ones.
 * @param {object[]} rows findings rows in file order
 * @returns {Array<{id: string, count: number}>}
 */
export function firstRowClashes(rows, grandfathered = GRANDFATHERED) {
  const n = new Map();
  for (const r of rows) if (r?.id && isFirst(r)) n.set(r.id, (n.get(r.id) || 0) + 1);
  return [...n].filter(([id, c]) => c > 1 && !grandfathered.includes(id)).map(([id, count]) => ({ id, count }));
}

/** Keys that appear on more than one row. */
export function duplicateKeys(rows, key) {
  const n = new Map();
  for (const r of rows) { const k = key(r); if (k) n.set(k, (n.get(k) || 0) + 1); }
  return [...n].filter(([, c]) => c > 1).map(([k]) => k);
}

/**
 * Every problem in a set of ledger files.
 * @param {Record<string, string>} files name (e.g. findings.jsonl) to text
 * @returns {{problems: string[], clashes: Array<{id: string, count: number}>}}
 */
export function check(files, grandfathered = GRANDFATHERED) {
  const problems = [];
  let clashes = [];
  for (const [name, text] of Object.entries(files)) {
    const { rows, bad } = parse(text);
    for (const n of bad) problems.push(`metrics/${name}:${n} row does not parse`);
    if (text.length && !text.endsWith('\n')) problems.push(`metrics/${name}: no newline at the end (the next append would join two rows)`);
    if (name === 'findings.jsonl') {
      clashes = firstRowClashes(rows.map((x) => x.row), grandfathered);
      for (const c of clashes) problems.push(`metrics/findings.jsonl: ${c.id} has ${c.count} first rows (rows with "where"); one id, one first row`);
    }
    if (KEYS[name]) for (const k of duplicateKeys(rows.map((x) => x.row), KEYS[name])) problems.push(`metrics/${name}: key ${k} logged twice`);
  }
  return { problems, clashes };
}

/** Read every metrics/*.jsonl under a root directory. */
export function readLedgers(root) {
  const dir = join(root, 'metrics');
  if (!existsSync(dir)) return {};
  return Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
}

/**
 * Renumber the builder's own rows for clashing P-n ids. `mine` holds the
 * exact lines the builder's commits add (absent upstream). Each clashing P-n
 * with a first row among them moves, with every row of the builder's for
 * that id, to the next free P-n (spark.mjs nextId); the rest are refused.
 * @param {string} text findings.jsonl after the rebase
 * @param {Set<string>} mine lines the builder added
 * @param {Array<{id: string}>} clashes
 * @returns {{text: string, renamed: Array<{from: string, to: string}>, refused: string[]}}
 */
export function renumber(text, mine, clashes) {
  const lines = text.split('\n');
  const rows = parse(text).rows.map((x) => x.row);
  const renamed = [], refused = [];
  for (const { id } of clashes) {
    const own = lines.map((l, i) => (mine.has(l) ? i : -1)).filter((i) => i >= 0 && (() => { try { return JSON.parse(lines[i]).id === id; } catch { return false; } })());
    if (!/^P-\d+$/.test(id) || !own.some((i) => isFirst(JSON.parse(lines[i])))) { refused.push(id); continue; }
    const to = nextId(rows);
    for (const i of own) { const r = JSON.parse(lines[i]); r.id = to; lines[i] = JSON.stringify(r); }
    rows.push({ id: to });
    renamed.push({ from: id, to });
  }
  return { text: lines.join('\n'), renamed, refused };
}

function main(argv) {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const out = check(readLedgers(root));
  console.log(argv.includes('--json') ? JSON.stringify(out, null, 2) : out.problems.length ? out.problems.join('\n') : `ledgers ok (${GRANDFATHERED.length} ids grandfathered with several first rows)`);
  return out.problems.length ? 1 : 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.slice(2));

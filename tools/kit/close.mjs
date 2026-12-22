#!/usr/bin/env node
/**
 * A builder's close-out after a push, as one command (P-290): a fixed row per
 * finding with the pushed sha (metrics/findings.jsonl, append-only, the same
 * shape research.mjs reads), the stream log line (docs/agent-kit.md), review
 * rows for the lenses walked, and the lens list for that sha so none is
 * missed. Then the builder commits the close-out and pushes once.
 *
 *   node tools/kit/close.mjs --sha 1a2b3c4 --findings F-1,P-2 [--stream kit] [--note "..."]
 *        [--walked architect,data] [--verdict pass|changes] [--phase explore|exploit]
 *        [--skills review] [--base <rev>] [--dry]
 *
 * Run it on the branch before the pull request is marked ready: a close-out
 * pushed after the merge never reaches main (ADR 0048).
 * --base defaults to where the branch left main, so main's own commits, merged
 * in by push.mjs, don't route lenses; on main itself, <sha>~1.
 * Paths for tests: --ledger, --reviews, --log-dir.
 */
import { readFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadLenses, route, text, reviewRow } from '../loop/reviewers.mjs';
import { list } from './brief.mjs';
import { jsonl } from '../loop/next.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const LOG_DIR = '/mnt/project-files/domestique/streams';

/**
 * The fixed rows to append: one per finding, skipping any already fixed at this sha (rerun-safe).
 * @param {string[]} ids finding ids (F-n, P-n)
 * @param {string} sha the pushed sha
 * @param {object[]} existing ledger rows
 * @param {string} [note]
 */
export function fixedRows(ids, sha, existing, note, now = new Date()) {
  if (!/^[0-9a-f]{7,40}$/.test(sha || '')) throw new Error('--sha <pushed sha> (7-40 hex) is required');
  for (const id of ids) if (!/^[A-Z]+-\d+$/.test(id)) throw new Error(`not a finding id: ${id}`);
  const at = now.toISOString().slice(0, 10);
  return ids
    .filter((id) => !existing.some((r) => r.id === id && r.status === 'fixed' && r.sha === sha))
    .map((id) => ({ id, at, status: 'fixed', sha, ...(note ? { note } : {}) }));
}

/** One stream log line: `<ISO time> <sha> phase=<p> skills=<a,b> <what changed>`. */
export function logLine({ sha, phase = 'exploit', skills = 'review', what }, now = new Date()) {
  if (!['explore', 'exploit'].includes(phase)) throw new Error('--phase explore|exploit');
  return `${now.toISOString().replace(/\.\d{3}Z$/, 'Z')} ${sha} phase=${phase} skills=${skills} ${String(what).replace(/\s+/g, ' ').trim()}`;
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
}

/** Lenses for the commits base..sha, or null when git can't read them. */
function lensesFor(sha, base) {
  try {
    const files = git(['diff', '--name-only', base, sha]).split('\n').filter(Boolean);
    const created = git(['diff', '--name-only', '--diff-filter=A', base, sha]).split('\n').filter(Boolean);
    const added = git(['diff', '-U0', base, sha]).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
    return route(files, added, loadLenses(), created);
  } catch { return null; }
}

/** Where the branch at sha left origin/main; <sha>~1 when sha is on main already, or main can't be read. */
export function branchBase(sha, cwd = ROOT) {
  try {
    const git = (...a) => execFileSync('git', a, { cwd, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const base = git('merge-base', 'origin/main', sha);
    return base && base !== git('rev-parse', `${sha}^{commit}`) ? base : `${sha}~1`;
  } catch { return `${sha}~1`; }
}

/**
 * Run the close-out. Returns the lines it printed (for tests).
 * @param {Record<string, string|boolean>} f flags
 */
export function close(f, now = new Date()) {
  const out = [];
  const sha = String(f.sha || '');
  const ids = list(f.findings);
  const note = typeof f.note === 'string' ? f.note : '';
  // Plain `??`, no comparison: a planted bug (tools/mutate) must not turn a test's temp path into the real ledger.
  for (const k of ['ledger', 'reviews', 'log-dir']) if (f[k] === true) throw new Error(`--${k} needs a path`);
  const ledger = String(f.ledger ?? join(ROOT, 'metrics/findings.jsonl'));
  const reviews = String(f.reviews ?? join(ROOT, 'metrics/reviews.jsonl'));
  const logDir = String(f['log-dir'] ?? LOG_DIR);
  const stream = typeof f.stream === 'string' ? f.stream : 'kit';
  const rows = fixedRows(ids, sha, jsonl(existsSync(ledger) ? readFileSync(ledger, 'utf8') : ''), note, now);
  const line = logLine({ sha, phase: typeof f.phase === 'string' ? f.phase : undefined, skills: typeof f.skills === 'string' ? f.skills : undefined, what: note || (ids.length ? `${ids.join(', ')} fixed` : 'pushed') }, now);
  const registry = loadLenses();
  const walked = list(f.walked).map((lens) => reviewRow({ log: lens, sha, verdict: typeof f.verdict === 'string' ? f.verdict : 'pass' }, registry, now));
  if (!f.dry) {
    if (rows.length) appendFileSync(ledger, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    if (walked.length) appendFileSync(reviews, walked.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
  const logFile = join(logDir, `${stream}.log`);
  const already = existsSync(logFile) && readFileSync(logFile, 'utf8').includes(` ${sha} phase=`);
  const logged = !f.dry && !already && (existsSync(logDir) || Boolean(f['log-dir']));
  if (logged) { mkdirSync(logDir, { recursive: true }); appendFileSync(logFile, line + '\n'); }
  out.push(`${f.dry ? 'would append' : 'appended'} ${rows.length} fixed row(s)${rows.length ? `: ${rows.map((r) => r.id).join(', ')} @ ${sha}` : ''}${ids.length > rows.length ? ` (${ids.length - rows.length} already fixed at this sha)` : ''}`);
  out.push(`${logged ? `stream ${stream}` : already ? `stream ${stream} already has ${sha}` : `stream log not written (no ${logDir} here, or --dry); the line`}: ${line}`);
  if (walked.length) out.push(`reviews: ${walked.map((r) => `${r.lens} ${r.verdict}`).join(', ')}`);
  const routed = lensesFor(sha, typeof f.base === 'string' ? f.base : branchBase(sha));
  if (!routed) out.push(`lenses: git can't read ${sha} here; run node tools/loop/reviewers.mjs --base ${sha}~1`);
  else {
    out.push(text(routed));
    const missing = routed.filter((r) => !r.independent.length && !walked.some((w) => w.lens === r.id)).map((r) => r.id);
    if (missing.length) out.push(`not walked yet: ${missing.join(', ')} (once walked, log each: node tools/loop/reviewers.mjs --log <lens> --sha ${sha} --verdict pass|changes)`);
  }
  out.push(`next: 1-3 sparks (node tools/loop/spark.mjs "..." --type feature|opportunity|provocation --from ${sha}), commit the close-out, node tools/ci/push.mjs; only then mark the pull request ready`);
  return out;
}

function main(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  for (const l of close(f)) console.log(l);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}

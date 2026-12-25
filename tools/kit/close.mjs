#!/usr/bin/env node
/**
 * A builder's close-out after a push, as one command (P-290): a fixed row per
 * finding with the pushed sha (metrics/findings.jsonl, append-only, the same
 * shape research.mjs reads), the stream log line (docs/agent-kit.md), a review
 * row for each lens a fresh reader read, and whether that sha still needs one. Then the builder commits the close-out and pushes once.
 *
 *   node tools/kit/close.mjs --sha 1a2b3c4 --findings F-1,P-2 [--stream kit] [--note "..."]
 *        [--read architect:changes,data:pass] [--raised F-60,F-61] [--phase explore|exploit]
 *        [--skills <names opened>] [--base <rev>] [--dry]
 *
 * It refuses, and writes nothing, while a push he will notice has not been
 * asked "can he now do the thing?" (tools/kit/done.mjs, ADR 0071).
 *
 * --base defaults to where main stood before the push, else <sha>~1 (the lens list and the question cover every commit of it).
 * Paths for tests: --ledger, --reviews, --log-dir, --done.
 */
import { readFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { callsFor, loadLenses, newFolders, route, text, reviewRow } from '../loop/reviewers.mjs';
import { list } from './brief.mjs';
import { LEDGER as ASKED, ON, baseOf, canLog, hold, latest, note as keep, pushed, readLedger, standIns } from './done.mjs';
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
export function logLine({ sha, phase = 'exploit', skills = 'none', what }, now = new Date()) {
  if (!['explore', 'exploit'].includes(phase)) throw new Error('--phase explore|exploit');
  return `${now.toISOString().replace(/\.\d{3}Z$/, 'Z')} ${sha} phase=${phase} skills=${skills} ${String(what).replace(/\s+/g, ' ').trim()}`;
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
}

/** Lenses for the commits base..sha, or null when git can't read them. */
function lensesFor(sha, base) {
  try {
    const files = git(['diff', '--no-renames', '--name-only', base, sha]).split('\n').filter(Boolean);
    const created = git(['diff', '--no-renames', '--name-only', '--diff-filter=A', base, sha]).split('\n').filter(Boolean);
    const added = git(['diff', '-U0', base, sha]).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
    return route(files, added, loadLenses(), [...created, ...newFolders(created, base)]);
  } catch { return null; }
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
  for (const k of ['ledger', 'reviews', 'log-dir', 'done']) if (f[k] === true) throw new Error(`--${k} needs a path`);
  const ledger = String(f.ledger ?? join(ROOT, 'metrics/findings.jsonl'));
  const reviews = String(f.reviews ?? join(ROOT, 'metrics/reviews.jsonl'));
  const logDir = String(f['log-dir'] ?? LOG_DIR);
  const base = typeof f.base === 'string' ? f.base : /^[0-9a-f]{7,40}$/.test(sha) ? baseOf(sha) : `${sha}~1`;
  const askedIn = String(f.done ?? ASKED);
  const work = ON && canLog(askedIn) && /^[0-9a-f]{7,40}$/.test(sha) ? pushed(sha, base) : null;
  const asked = work ? readLedger(askedIn) : [];
  const again = `node tools/kit/close.mjs ${Object.entries({ ...f, base: work?.base }).filter(([, v]) => v !== undefined).map(([k, v]) => (v === true ? `--${k}` : `--${k} ${JSON.stringify(String(v))}`)).join(' ')}`;
  const stop = work && hold({ sha, lines: work.lines, rows: asked, again });
  if (stop && !f.dry) {
    keep(askedIn, asked, sha, 'held', latest(asked, sha)?.why ?? `${work.lines} lines he loads, nobody asked`, now);
    throw new Error(stop);
  }
  const stream = typeof f.stream === 'string' ? f.stream : 'kit';
  const known = jsonl(existsSync(ledger) ? readFileSync(ledger, 'utf8') : '');
  const rows = fixedRows(ids, sha, known, note, now);
  const line = logLine({ sha, phase: typeof f.phase === 'string' ? f.phase : undefined, skills: typeof f.skills === 'string' ? f.skills : undefined, what: note || (ids.length ? `${ids.join(', ')} fixed` : 'pushed') }, now);
  const registry = loadLenses();
  // --walked is the old flag, for briefs written before Dec 25: the builder's own look, logged as such.
  const walked = [
    ...list(f.read).map((x) => {
      const [log, verdict] = x.split(':');
      if (!verdict) throw new Error(`--read ${log}: say what the reader said, ${log}:pass or ${log}:changes`);
      return reviewRow({ log, sha, verdict, independent: true }, registry, now);
    }),
    ...list(f.walked).map((log) => reviewRow({ log, sha, verdict: typeof f.verdict === 'string' ? f.verdict : 'pass' }, registry, now)),
  ];
  // Each id under the one lens that raised it (the finding's `reviewer`), else the first that asked for changes: never counted twice.
  for (const id of list(f.raised)) {
    const sent = walked.filter((r) => r.verdict === 'changes');
    const to = sent.find((r) => r.lens === known.findLast((k) => k.id === id && k.reviewer)?.reviewer) ?? sent[0];
    if (!to) throw new Error(`--raised ${id}: no lens in --read asked for changes, so say which one did`);
    to.raised.push(id);
  }
  // Read already, and logged here or by reviewers.mjs --log: not asked for again, and a rerun adds no second row.
  const before = jsonl(existsSync(reviews) ? readFileSync(reviews, 'utf8') : '').filter((r) => r.sha && r.independent && (sha.startsWith(r.sha) || r.sha.startsWith(sha)));
  const fresh = walked.filter((r) => !(r.independent && before.some((b) => b.lens === r.lens && b.verdict === r.verdict)));
  if (!f.dry) {
    if (rows.length) appendFileSync(ledger, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    if (fresh.length) appendFileSync(reviews, fresh.map((r) => JSON.stringify(r)).join('\n') + '\n');
  }
  const logFile = join(logDir, `${stream}.log`);
  const already = existsSync(logFile) && readFileSync(logFile, 'utf8').includes(` ${sha} phase=`);
  const logged = !f.dry && !already && (existsSync(logDir) || Boolean(f['log-dir']));
  if (logged) { mkdirSync(logDir, { recursive: true }); appendFileSync(logFile, line + '\n'); }
  out.push(`${f.dry ? 'would append' : 'appended'} ${rows.length} fixed row(s)${rows.length ? `: ${rows.map((r) => r.id).join(', ')} @ ${sha}` : ''}${ids.length > rows.length ? ` (${ids.length - rows.length} already fixed at this sha)` : ''}`);
  out.push(`${logged ? `stream ${stream}` : already ? `stream ${stream} already has ${sha}` : `stream log not written (no ${logDir} here, or --dry); the line`}: ${line}`);
  if (walked.length) out.push(`reviews: ${walked.map((r) => `${r.lens} ${r.verdict}`).join(', ')}`);
  const routed = lensesFor(sha, base);
  if (!routed) out.push(`lenses: git can't read ${sha} here; run node tools/loop/reviewers.mjs --base ${base}`);
  else {
    const unread = callsFor(routed).length ? routed.filter((r) => ![...walked, ...before].some((w) => w.lens === r.id && w.independent)).map((r) => r.id) : [];
    out.push(callsFor(routed).length && !unread.length ? 'read by a fresh reader, under every lens that fired' : text(routed));
    if (unread.length) out.push(`no fresh read logged here for: ${unread.join(', ')} (skill review; log each: node tools/loop/reviewers.mjs --log <lens> --sha ${sha} --verdict pass|changes --independent)`);
  }
  if (stop) out.push(stop);
  else if (!f.dry && latest(asked, sha)) keep(askedIn, asked, sha, 'closed', latest(asked, sha).says, now);
  const pretend = work ? standIns(work.message) : [];
  if (pretend.length && !latest(asked, sha)?.settled) out.push(`tell him what it was tried on: the hand-back says ${pretend.join(', ')}, so "it works" is not known for his phone yet`);
  out.push(`next: 1-3 sparks (node tools/loop/spark.mjs "..." --type feature|opportunity|provocation --from ${sha}), commit the close-out, node tools/ci/push.mjs`);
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

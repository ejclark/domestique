#!/usr/bin/env node
/**
 * The last look at a piece of work, as one command (P-290): it refuses while a push he will notice has not been asked "can he now
 * do the thing?" (tools/kit/done.mts, ADR 0071), then names the reviewers that sha needs. What was looked at and what is left goes in
 * the pull request's own text: no log is kept (ADR 0117).
 *
 *   node tools/kit/close.mts --sha 1a2b3c4 [--base <rev>] [--dry]
 *
 * --base defaults to where main stood before the push, else where the branch left main, else <sha>~1 (the lens list and the question cover every commit of it).
 * Path for tests: --done.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadLenses, route, text } from '../loop/reviewers.mts';
import { LEDGER as ASKED, ON, baseOf, canLog, hold, latest, note as keep, pushed, readLedger, standIns } from './done.mts';
import { firstOf, ownLines, sit, spotCheck } from '../loop/bench.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
}

/** Lenses for the commits base..sha, or null when git can't read them. */
function lensesFor(sha, base) {
  try {
    const files = git(['diff', '--name-only', base, sha]).split('\n').filter(Boolean);
    const created = git(['diff', '--name-only', '--diff-filter=A', base, sha]).split('\n').filter(Boolean);
    const added = git(['diff', '-U0', base, sha]).split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
    const registry = loadLenses();
    const key = firstOf(base, sha);
    const routed = sit(route(files, added, registry, created), { files, lines: ownLines(files, base, sha), key, lenses: registry.lenses });
    return Object.assign(routed, { spot: spotCheck(files, key) });
  } catch { return null; }
}

/**
 * Run the close-out. Returns the lines it printed (for tests).
 * @param f flags
 */
export function close(f: Record<string, string|boolean>, now = new Date()) {
  const out = [];
  const sha = String(f.sha || '');
  if (!/^[0-9a-f]{7,40}$/.test(sha)) throw new Error('--sha <pushed sha> (7-40 hex) is required');
  // Plain `??`, no comparison: a planted bug (tools/mutate) must not turn a test's temp path into the real ledger.
  if (f.done === true) throw new Error('--done needs a path');
  const base = typeof f.base === 'string' ? f.base : baseOf(sha);
  const askedIn = String(f.done ?? ASKED);
  const work = ON && canLog(askedIn) ? pushed(sha, base) : null;
  const asked = work ? readLedger(askedIn) : [];
  const again = `node tools/kit/close.mts ${Object.entries<string|boolean>({ ...f, base: work?.base }).filter(([, v]) => v !== undefined).map(([k, v]) => (v === true ? `--${k}` : `--${k} ${JSON.stringify(String(v))}`)).join(' ')}`;
  const stop = work && hold({ sha, lines: work.lines, rows: asked, again });
  if (stop && !f.dry) {
    keep(askedIn, asked, sha, 'held', latest(asked, sha)?.why ?? `${work.lines} lines he loads, nobody asked`, now);
    throw new Error(stop);
  }
  const routed = lensesFor(sha, base);
  if (!routed) out.push(`lenses: git can't read ${sha} here; run node tools/loop/reviewers.mts --base ${base}`);
  else {
    out.push(text(routed));
    out.push(...routed.spot);
    const owed = routed.filter((r) => r.independent.length).map((r) => r.id);
    if (owed.length) out.push(`A FRESH READER is owed before release: ${owed.join(', ')} (someone who didn't build it; say in the pull request who looked and what they said)`);
  }
  if (stop) out.push(stop);
  else if (!f.dry && latest(asked, sha)) keep(askedIn, asked, sha, 'closed', latest(asked, sha).says, now);
  const pretend = work ? standIns(work.message) : [];
  if (pretend.length && !latest(asked, sha)?.settled) out.push(`tell him what it was tried on: the hand-back says ${pretend.join(', ')}, so "it works" is not known for his phone yet`);
  out.push('next: node tools/ci/push.mts (its turn to go out? mark the pull request ready first: docs/ship-safety.md)');
  return out;
}

function main(argv) {
  const f: Loose = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  for (const l of close(f)) console.log(l);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}

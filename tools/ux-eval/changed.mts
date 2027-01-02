#!/usr/bin/env node
/**
 * Which tasks' screens changed between two commits (virtual-DOM epic, piece
 * 2). The text render of each task's screen (screens.mts, what render.mts
 * puts in a rider's prompt) is our virtual DOM: render every task at both
 * commits, diff, and a re-test needs riders only where the text moved.
 *
 *   node tools/ux-eval/changed.mts --from <sha> [--to HEAD] [--bank tasks.json ...] [--json]
 *   node tools/ux-eval/changed.mts --history 10 [--bank ...] [--json]
 *
 * Each side is a detached `git worktree` of that commit (a one-commit-deep
 * fetch from origin first when the commit isn't local), rendered in its own
 * node process with that commit's own screens.mts, so the app code and the
 * renderer both come from the commit. The bank is read once, from the path
 * given (default the current test/ux/tasks.json), and fed to both sides: a
 * new task or a re-keyed answer isn't a screen change. A task compares by
 * its screen text plus the voice lines heard; a task that throws on one side
 * compares by the error, so a state the old renderer can't draw counts as
 * changed (the safe way round). A side with no screens.mts marks every task
 * changed.
 *
 * It also lists site files the range changed that the render can't show
 * (`unseen`: style sheets, and src/ modules outside screens.mts's import
 * closure): a re-test can't see those either, so they need screens.mts
 * work, not riders.
 *
 * --history N: the last N commits that changed src/ or ride.html, each
 * against its parent, and the median share of tasks changed: the expected
 * rider saving of `round.mts prep --changed-since`.
 *
 * Pure parts (hashText, diffHashes, sample, median) take values; only
 * renderAt(), changedTasks()' default renderer and main() touch git.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, relative, posix } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEFAULT_BANK, loadBank } from './bank.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const SCREENS_REL = 'tools/ux-eval/screens.mts';

/** Stable short hash of a task's screen and heard lines. */
export const hashText = (screen, heard = []) => createHash('sha1').update(`${screen}\n--heard--\n${heard.join('\n')}`).digest('hex').slice(0, 16);

/**
 * Compare two {id: hash} maps over the ids of one bank.
 * @param ids every task id in the bank, in bank order
 * @param a from side (null: renderer missing, every task changed)
 * @param b to side
 * */
export function diffHashes(ids: string[], a: Record<string, string>|null, b: Record<string, string>|null): {changed: string[], unchanged: string[], total: number} {
  const changed = ids.filter((id) => !a || !b || a[id] == null || b[id] == null || a[id] !== b[id]);
  return { changed, unchanged: ids.filter((id) => !changed.includes(id)), total: ids.length };
}

/** Unchanged tasks still ridden per bank, so drift elsewhere still shows. */
export const SAMPLE = 3;

/**
 * A fixed, independent sample of unchanged tasks: each id ranked by a hash
 * of the round, a salt (the bank) and the id, lowest n kept, so the same
 * round picks the same tasks and the pick doesn't lean on what changed.
 * @returns sorted ids
 */
export function sample(unchanged: string[], round: number|string, n: number = SAMPLE, salt: string = ''): string[] {
  const rank = (id) => createHash('sha1').update(`${round}|${salt}|${id}`).digest('hex');
  return [...unchanged].sort((x, y) => (rank(x) < rank(y) ? -1 : rank(x) > rank(y) ? 1 : 0)).slice(0, n).sort();
}

/** Median of numbers, or null. */
export function median(xs) {
  const v = xs.filter((x) => typeof x === 'number' && !Number.isNaN(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * Render every task of each bank with one tree's screens.mts, in this
 * process (the --dump child). A task that throws hashes its error.
 * @param tree a checkout's root
 * @param banks absolute bank paths
 * @returns per bank: {id: hash}, or null with no screens.mts
 */
export async function dumpTree(tree: string, banks: string[]): Promise<Record<string, Record<string, string>|null>> {
  const file = join(tree, SCREENS_REL);
  if (!existsSync(file)) return Object.fromEntries(banks.map((b) => [b, null]));
  const { SCREENS } = await import(pathToFileURL(file).href);
  const out: Loose = {};
  for (const b of banks) {
    out[b] = {};
    for (const t of loadBank(b).tasks) {
      try {
        const fn = SCREENS[t.screen];
        if (!fn) throw new Error(`no screen ${t.screen}`);
        const { screen, heard = [] } = fn(t.state ?? {});
        out[b][t.id] = hashText(screen, heard);
      } catch (e) { out[b][t.id] = `error:${hashText(String(e?.message ?? e))}`; }
    }
  }
  return out;
}

const git = (root, args, opt = {}) => execFileSync('git', args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], ...opt }).toString().trim();

/** Full sha for a commit-ish, fetching it one commit deep from origin when it isn't local. */
export function resolveSha(root, ref) {
  try { return git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]); } catch { /* not local */ }
  git(root, ['fetch', '-q', '--depth', '1', 'origin', ref]);
  return git(root, ['rev-parse', '--verify', 'FETCH_HEAD^{commit}']);
}

/**
 * Hashes for every bank at one commit: a temporary detached worktree,
 * rendered by a child node process, removed afterwards.
 * @param root repo root
 * */
export function renderAt(root: string, sha: string, banks: string[]) {
  const dir = mkdtempSync(join(tmpdir(), 'changed-'));
  const tree = join(dir, 'tree');
  try {
    git(root, ['worktree', 'add', '-q', '--detach', tree, sha]);
    const args = [SELF, '--dump', tree, ...banks.flatMap((b) => ['--bank', b])];
    return JSON.parse(execFileSync(process.execPath, args, { cwd: tree, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 << 20 }).toString());
  } finally {
    try { git(root, ['worktree', 'remove', '--force', tree]); } catch { /* already gone */ }
    try { git(root, ['worktree', 'prune']); } catch { /* best effort */ }
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Changed tasks per bank between two commits.
 * @param io injectable for tests
 * */
export function changedTasks({ from, to = 'HEAD', banks = [DEFAULT_BANK], root = ROOT }: {from: string, to?: string, banks?: string[], root?: string}, io: {render?: (root: string, sha: string, banks: string[]) => Record<string, Record<string, string>|null>, resolve?: (root: string, ref: string) => string, unseen?: (root: string, a: string, b: string) => string[], idsAt?: typeof idsAt} = {}): {from: string, to: string, unseen: string[], banks: Array<{bank: string, changed: string[], unchanged: string[], total: number; added?: string[]}>} {
  if (!from) throw new Error('--from <sha> is required');
  const rs = io.resolve ?? resolveSha, render = io.render ?? renderAt;
  const paths = banks.map((b) => resolve(b));
  const a = rs(root, from), b = rs(root, to);
  const ha = render(root, a, paths), hb = a === b ? ha : render(root, b, paths);
  const blind = io.unseen ? io.unseen(root, a, b) : a === b ? [] : unseenAt(root, a, b);
  const known = io.idsAt ?? idsAt;
  return { from: a.slice(0, 7), to: b.slice(0, 7), unseen: blind, banks: paths.map((p) => {
    const d = diffHashes(loadBank(p).tasks.map((t) => t.id), ha[p], hb[p]);
    // a task the bank didn't have at `from` is new: it needs its first ride (review of 167ad5e)
    const before = known(root, a, p);
    if (!before) return { bank: p, ...d };
    const added = d.unchanged.filter((id) => !before.has(id));
    return { bank: p, changed: d.changed.concat(added), unchanged: d.unchanged.filter((id) => before.has(id)), total: d.total, added };
  }) };
}

/**
 * Task ids a bank held at a commit, or null when git doesn't track it there
 * (a held-out bank kept outside the repo has no history to compare).
 * */
export function idsAt(root: string, sha: string, bankPath: string): Set<string>|null {
  const rel = relative(root, bankPath);
  if (rel.startsWith('..')) return null;
  try {
    const txt = execFileSync('git', ['show', `${sha}:${rel}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return new Set((JSON.parse(txt).tasks || []).map((t) => t.id));
  } catch { return null; }
}

/** Static relative imports of a module's source text. */
export const importsOf = (src) => [...src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)].map((m) => m[1]);

/**
 * Site files a range changed that the screen render can't show: JS under
 * src/ outside screens.mts's import closure at `to`, and style sheets (a
 * text render never sees a style). A real change there with 0 tasks changed
 * means the eval renderer is behind the page, not that riders have nothing
 * to re-test (LESSONS: a fix the eval renderer never drew).
 * @param files paths the range changed
 * @param closure repo paths screens.mts reaches
 * */
export function unseen(files: string[], closure: Set<string>): string[] {
  return files.filter((f) => (/^src\/.*\.m?[jt]s$/.test(f) && !closure.has(f)) || /^[^/]+\.css$/.test(f) || f === 'ride.html');
}

/** Repo paths screens.mts imports, directly or not, at one commit (read with git show). */
export function closureAt(root, sha, start = SCREENS_REL) {
  const seen = new Set<string>(), todo = [start];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    let src;
    try { src = git(root, ['show', `${sha}:${f}`], { maxBuffer: 64 << 20 }); } catch { continue; }
    seen.add(f);
    for (const rel of importsOf(src)) todo.push(posix.normalize(posix.join(posix.dirname(f), rel)));
  }
  return seen;
}

/** Site files changed between two commits that the screen render can't show. */
export function unseenAt(root, a, b) {
  const files = git(root, ['diff', '--name-only', a, b, '--', 'src/', '*.css', 'ride.html']).split('\n').filter(Boolean);
  return unseen(files, closureAt(root, b));
}

/** The last n commits with a parent that changed the site (src/ or ride.html), newest first. */
export function siteCommits(root, n) {
  return git(root, ['log', '--format=%h %p', '--', 'src/', 'ride.html']).split('\n').map((l) => l.trim().split(' ')).filter((x) => x.length > 1).map((x) => x[0]).slice(0, n);
}

/** One line per bank: "changed 4 of 30 (13%): live-01, ...". */
export const line = (r) => `changed ${r.changed.length} of ${r.total} (${r.total ? Math.round((r.changed.length / r.total) * 100) : 0}%)${r.changed.length ? `: ${r.changed.join(', ')}` : ''}`;

/** What was asked for: a flag with nothing after it is true. */
type Asked = { bank: string[], dump?: string, from?: string, to?: string|true, root?: string|true, history?: string|true, json?: string|true };
function argsOf(argv) {
  const f: Asked = { bank: [] };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) continue;
    const v = argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    if (k === '--bank') f.bank.push(v); else f[k.slice(2)] = v;
  }
  return f;
}

async function main(argv) {
  const f = argsOf(argv);
  if (f.dump) { process.stdout.write(JSON.stringify(await dumpTree(resolve(f.dump), f.bank.map((b) => resolve(b))))); return; }
  const root = typeof f.root === 'string' ? resolve(f.root) : ROOT;
  const banks = f.bank.length ? f.bank : [DEFAULT_BANK];
  if (f.history) {
    const rows = siteCommits(root, Number(f.history) || 10).map((sha) => {
      const r = changedTasks({ from: `${sha}^`, to: sha, banks, root });
      const changed = r.banks.reduce((s, x) => s + x.changed.length, 0), total = r.banks.reduce((s, x) => s + x.total, 0);
      return { sha, changed, total, share: total ? Math.round((changed / total) * 1000) / 1000 : 0, ids: r.banks.flatMap((x) => x.changed), unseen: r.unseen };
    });
    const med = median(rows.map((r) => r.share));
    if (f.json) return console.log(JSON.stringify({ commits: rows, median_share: med }, null, 2));
    for (const r of rows) console.log(`${r.sha}: changed ${r.changed} of ${r.total} (${Math.round(r.share * 100)}%)${r.ids.length ? `: ${r.ids.join(', ')}` : ''}${r.unseen.length ? `; not in the screen render: ${r.unseen.join(', ')}` : ''}`);
    const blind = rows.filter((r) => r.unseen.length).length;
    if (blind) console.log(`${blind} of ${rows.length} commits changed site files the screen render can't show (style sheets, or src/ modules screens.mts never imports): riders can't see those changes either; draw them in screens.mts to make them testable.`);
    console.log(`Median share changed over ${rows.length} site commits: ${med == null ? '-' : `${Math.round(med * 100)}%`} (round.mts prep --changed-since renders only those, plus a ${SAMPLE}-task drift sample per bank)`);
    return;
  }
  const r = changedTasks({ from: f.from, to: typeof f.to === 'string' ? f.to : 'HEAD', banks, root });
  if (f.json) return console.log(JSON.stringify(r, null, 2));
  for (const b of r.banks) console.log(`${r.from}..${r.to} ${banks.length > 1 ? `${b.bank}: ` : ''}${line(b)}`);
  if (r.unseen.length) console.log(`Not in the screen render (riders can't see these changes): ${r.unseen.join(', ')}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.stderr ? `${e.message}\n${e.stderr}` : e.message); process.exitCode = 1; });
}

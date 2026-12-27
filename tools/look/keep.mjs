#!/usr/bin/env node
/**
 * Keeps what a look made (.github/workflows/browser.yml) as one commit without a past under refs/looks/<key>, and drops the looks older
 * than a week: nothing on a branch grows. It reads files and never runs one. A file of another kind, or past the size, is left out by name.
 *
 *   KEY=<key> node tools/look/keep.mjs <dir>
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MOST_BYTES, keyProblem, mayKeep, refOf, stale } from './look.mjs';

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.isFile() ? [join(dir, e.name)] : []));

/** What goes in, smallest first, and what is left out. @param {string} dir @returns {{keep: string[], left: string[]}} */
export function pick(dir, most = MOST_BYTES) {
  const all = (existsSync(dir) ? files(dir) : []).map((f) => ({ f: relative(dir, f), n: statSync(f).size })).sort((a, b) => a.n - b.n);
  let sum = 0;
  const keep = [], left = [];
  for (const { f, n } of all) (mayKeep(f) && (sum += n) <= most ? keep : left).push(f);
  return { keep, left };
}

/** @param {{dir: string, key: string, repo: string, now?: number}} o repo: a checkout that may push */
export function keepLook({ dir, key, repo, now = Date.now() }) {
  const wrong = keyProblem(key);
  if (wrong) throw new Error(wrong);
  const git = (args, env = {}) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  const work = mkdtempSync(join(tmpdir(), 'look-'));
  const tree = join(work, 'tree');
  mkdirSync(tree);
  const { keep, left } = pick(dir);
  for (const f of keep) { mkdirSync(dirname(join(tree, f)), { recursive: true }); cpSync(join(dir, f), join(tree, f)); }
  if (left.length || !keep.length) writeFileSync(join(tree, 'LEFT-OUT.txt'), keep.length ? `${left.join('\n')}\n` : 'The look left nothing behind: read its run on GitHub.\n');
  const env = { GIT_INDEX_FILE: join(work, 'index'), GIT_WORK_TREE: tree };
  git(['add', '-f', '-A', '.'].map((x) => (x === '.' ? tree : x)), env);
  const who = { GIT_AUTHOR_NAME: 'github-actions[bot]', GIT_AUTHOR_EMAIL: '41898475+github-actions[bot]@users.noreply.github.com' };
  const commit = git(['commit-tree', git(['write-tree'], env), '-m', `look ${key}`], { ...who, GIT_COMMITTER_NAME: who.GIT_AUTHOR_NAME, GIT_COMMITTER_EMAIL: who.GIT_AUTHOR_EMAIL });
  git(['push', '-q', 'origin', `${commit}:${refOf(key)}`]);
  return { commit, kept: keep.length, left, dropped: drop(git, now) };
}

/** When each look was kept is in its commit. A drop that fails is the next look's to do. */
function drop(git, now) {
  try {
    git(['fetch', '-q', '--depth', '1', '--filter=tree:0', 'origin', '+refs/looks/*:refs/looks/*']);
    const refs = git(['for-each-ref', '--format=%(refname) %(committerdate:unix)', 'refs/looks/']).split('\n').filter(Boolean).map((l) => { const [ref, at] = l.split(' '); return { ref, at: Number(at) * 1000 }; });
    const old = stale(refs, now);
    if (old.length) git(['push', '-q', 'origin', ...old.map((r) => `:${r}`)]);
    return old.length;
  } catch { return 0; }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { console.log(JSON.stringify(keepLook({ dir: resolve(process.argv[2] ?? 'out'), key: process.env.KEY, repo: process.cwd() }))); } catch (e) { console.error(String(e.stderr || e.message)); process.exitCode = 1; }
}

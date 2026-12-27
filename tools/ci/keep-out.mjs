#!/usr/bin/env node
/**
 * Commits that must never reach main's history. An ordinary merge carries every commit of a branch in, for good: on
 * Dec 27 two went in that a note said to keep out. So the list is a file the release check reads: tools/ci/keep-out.txt,
 * one full 40-letter id a line and nothing else, because everybody can read this repo. No reason goes in it.
 *
 *   node tools/ci/keep-out.mjs        does this branch carry one that main doesn't have? exit 1 and which (push.mjs asks the same)
 *   node tools/ci/keep-out.mjs --ci   on GitHub: fetches the history it needs first, and only when the list has something in it.
 *                                     DRAFT=true names them for the "held" check in place of failing (ADR 0110)
 *
 * What it can't do: know a change by its content. The same change under another id goes through, which is what squashing is for.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const LIST = 'tools/ci/keep-out.txt';
export const SQUASH = 'Squash it onto a new branch, so main gets the change and not those commits: git switch -c <new branch> origin/main && git merge --squash <this branch> && git commit';

/** The ids in the list. Anything else on a line is refused: a short id could fit two commits, and a word could say why. */
export function idsIn(text) {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const bad = lines.findIndex((l) => !/^[0-9a-f]{40}$/.test(l));
  if (bad >= 0) throw new Error(`${LIST}: entry ${bad + 1} is not a full commit id, and nothing else belongs there`);
  return lines;
}

/** Those of the listed commits that HEAD would bring to main. One main has already is past helping. */
export function carried(root, ids = idsIn(readFileSync(join(root, LIST), 'utf8'))) {
  if (!ids.length) return [];
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] });
  if (git('rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error("this clone holds only the newest commits, so it can't tell what the branch carries: git fetch --unshallow origin");
  const coming = new Set(git('rev-list', 'origin/main..HEAD').split('\n'));
  return ids.filter((id) => coming.has(id));
}

function main(ci) {
  const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const ids = idsIn(readFileSync(join(root, LIST), 'utf8'));
  if (!ids.length) return console.log('Nothing is kept out of main.');
  if (ci) { // the ids and who came before whom, no files
    const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const deep = git('rev-parse', '--is-shallow-repository') === 'true' ? ['--unshallow'] : [];
    git('fetch', '-q', '--filter=tree:0', ...deep, 'origin', git('rev-parse', 'HEAD'), '+refs/heads/main:refs/remotes/origin/main');
  }
  const out = carried(root, ids);
  if (!out.length) return console.log(`None of the ${ids.length} commits kept out of main is on this branch.`);
  const what = `This branch carries ${out.length} commit(s) that must never reach main: ${out.join(', ')}.`;
  if (ci && process.env.DRAFT === 'true') {
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `carried=${out.length}\n`);
    return console.log(`::notice title=Held::${what} It can stay a draft, and it can't merge. ${SQUASH}`);
  }
  console.error(`${what}\n${SQUASH}`);
  process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.includes('--ci')); } catch (e) { console.error(String(e.stderr || e.message).trim()); process.exitCode = 1; }
}

#!/usr/bin/env node
/**
 * The shared push for every builder (CLAUDE.md push rule, ADR 0019):
 * refuse untracked code files, rebase on main, refuse merge-conflict
 * markers in changed files and unparseable metrics rows, run the full tests on a
 * clean checkout of the commit (so a file that was never committed fails
 * here, not on main), then push; if main moved meanwhile, repeat.
 * Two near-misses on Dec 19 (an import renamed in parallel; an imported
 * file never staged) passed the builder's own `npm test` and broke main.
 *
 *   node tools/ci/push.mjs          rebase, clean-test, push HEAD to main
 *   node tools/ci/push.mjs --dry    everything but the push
 */
import { execSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Paths that can be imported or served; untracked ones mean a commit is missing something. */
const CODE = /\.(m?js|cjs|css|html|json|webmanifest)$/;
/** Untracked paths that are never code (append-only data, notes). */
const NOT_CODE = /^(docs|metrics)\//;

/** The untracked code files in a `git ls-files --others --exclude-standard` listing. */
export function untrackedCode(listing) {
  return listing.split('\n').map((s) => s.trim()).filter((p) => p && CODE.test(p) && !NOT_CODE.test(p));
}

/**
 * Line numbers (1-based) of merge-conflict markers. A bare ======= counts only
 * beside a <<<<<<< or >>>>>>> line, so a Markdown setext heading is safe.
 */
export function conflictLines(text) {
  const lines = text.split('\n');
  const ends = lines.map((l, i) => (/^(<{7}|>{7})( |$)/.test(l) ? i + 1 : 0)).filter(Boolean);
  if (!ends.length) return [];
  const mids = lines.map((l, i) => (/^={7}$/.test(l) ? i + 1 : 0)).filter(Boolean);
  return [...ends, ...mids].sort((a, b) => a - b);
}

/** Line numbers (1-based) of non-blank JSONL lines that don't parse. */
export function badJsonl(text) {
  return text.split('\n').map((l, i) => { if (!l.trim()) return 0; try { JSON.parse(l); return 0; } catch { return i + 1; } }).filter(Boolean);
}

/** A rejected push because main moved on (worth a fresh rebase and test), not a real failure. */
export const movedOn = (stderr) => /non-fast-forward|fetch first|rejected/.test(stderr);

const sh = (cmd, opts = {}) => execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts });

/** Run npm test on a clean worktree of HEAD; returns the tail of the output or throws. */
function cleanTest(root) {
  const dir = join(mkdtempSync(join(tmpdir(), 'push-')), 'clean');
  sh(`git worktree add --detach -q "${dir}" HEAD`, { cwd: root });
  try {
    return sh('npm test 2>&1', { cwd: dir, timeout: 300000 }).split('\n').filter((l) => /^# (pass|fail)/.test(l)).join(', ');
  } finally {
    sh(`git worktree remove --force "${dir}"`, { cwd: root });
    rmSync(dirname(dir), { recursive: true, force: true });
  }
}
const dirname = (p) => p.replace(/\/[^/]+$/, '');

/** Conflict markers in files this push changes, and unparseable metrics rows anywhere. */
function hygiene(root) {
  const changed = sh('git diff --name-only origin/main...HEAD', { cwd: root }).split('\n').filter(Boolean);
  const out = [];
  for (const f of changed) {
    try { for (const n of conflictLines(readFileSync(join(root, f), 'utf8'))) out.push(`${f}:${n} merge-conflict marker`); } catch { /* deleted or binary */ }
  }
  for (const f of readdirSync(join(root, 'metrics')).filter((x) => x.endsWith('.jsonl'))) {
    for (const n of badJsonl(readFileSync(join(root, 'metrics', f), 'utf8'))) out.push(`metrics/${f}:${n} row does not parse`);
  }
  return out;
}

function main(dry) {
  const root = sh('git rev-parse --show-toplevel').trim();
  const loose = untrackedCode(sh('git ls-files --others --exclude-standard', { cwd: root }));
  if (loose.length) {
    console.error(`Refusing: untracked code files. Commit them, or move scratch out of the repo:\n  ${loose.join('\n  ')}`);
    return 1;
  }
  for (let attempt = 1; attempt <= 5; attempt++) {
    sh('git pull --rebase -q origin main', { cwd: root });
    const dirty = hygiene(root);
    if (dirty.length) {
      console.error(`Refusing: ${dirty.length} problem(s) a test run can miss:\n  ${dirty.slice(0, 12).join('\n  ')}`);
      return 1;
    }
    const head = sh('git rev-parse --short HEAD', { cwd: root }).trim();
    try {
      console.log(`clean checkout of ${head}: ${cleanTest(root)}`);
    } catch (e) {
      console.error(`Tests fail on a clean checkout of ${head}: tests are red, or the commit needs a file that isn't committed.\n${String(e.stdout || e.message).split('\n').filter((l) => /not ok|Error|Cannot find/.test(l)).slice(0, 12).join('\n')}`);
      return 1;
    }
    try { // Reminder, never a block: the expert lenses this push needs (ADR 0017).
      const lenses = sh('node tools/loop/reviewers.mjs --base origin/main', { cwd: root }).trim();
      if (lenses) console.log(lenses);
    } catch { /* router missing or failed: push anyway */ }
    if (dry) { console.log(`dry run: would push ${head} to main`); return 0; }
    try {
      sh('git push -q origin HEAD:main', { cwd: root });
      console.log(`pushed ${head}`);
      return 0;
    } catch (e) {
      if (!movedOn(String(e.stderr)) && !/429/.test(String(e.stderr))) { console.error(String(e.stderr)); return 1; }
      console.log(`main moved on (attempt ${attempt}); rebasing and testing again`);
      execSync(`sleep ${3 + Math.floor(Math.random() * 6)}`); // jitter, so racing builders don't collide again in lockstep
    }
  }
  console.error('main kept moving: try again in a minute');
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.includes('--dry'));

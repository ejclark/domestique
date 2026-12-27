#!/usr/bin/env node
/**
 * The shared push for every builder (CLAUDE.md push rule, ADR 0048). It never
 * touches main: it readies a branch for its pull request, and GitHub merges.
 * In order: refuse untracked code files, bring main in with a merge (a branch
 * already pushed is never rewritten, and the shas our logs cite stay real),
 * refuse merge-conflict markers in changed files, unparseable metrics rows and
 * a judged page no critic has looked at (tools/critic, ADR 0083) and commits
 * that must never reach main's history (keep-out.txt, ADR 0048), run the full
 * tests on a clean checkout of the commit (so a file that was never committed
 * fails here, not in the gate), then push the branch.
 * Two near-misses on Dec 19 (an import renamed in parallel; an imported
 * file never staged) passed the builder's own `npm test` and broke main.
 * A merge that conflicts is aborted (P-294): the branch is left as it was,
 * the conflicting files are printed with the next step, and the push stops.
 * Ledgers are union-merged here (.gitattributes, ADR 0024). GitHub's own merge
 * ignores that, so a pull request it calls conflicted often only needs this run
 * again. After each merge tools/ci/ledgers.mjs checks them: every row parses,
 * each file ends with a newline, one first row per finding id, unique round
 * keys. A P-n the builder's commits claim that main claimed meanwhile is
 * renumbered to the next free id and committed; any other clash refuses.
 *
 *   node tools/ci/push.mjs          merge main in, clean-test, push this branch
 *   node tools/ci/push.mjs --dry    everything but the push
 *   node tools/ci/push.mjs --draft  a held draft whose page no critic has read yet: it goes up so that GitHub can walk it (tools/look, ADR 0103).
 *                                   Only that one point waits: GitHub runs everything else and calls it held, and it can't merge until the reading is recorded (ADR 0110).
 */
import { execFileSync, execSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { check, readLedgers, renumber } from './ledgers.mjs';
import { check as unjudged } from '../critic/gate.mjs';
import { SQUASH, carried } from './keep-out.mjs';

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

/** The paths a `git diff --name-only --diff-filter=U` listing names (unmerged files). */
export const unmerged = (listing) => listing.split('\n').map((s) => s.trim()).filter(Boolean);

/** Is a merge or rebase stopped in this repo (left by a conflict or a crash)? */
function stopped(root) {
  const git = sh('git rev-parse --git-dir', { cwd: root }).trim();
  const dir = git.startsWith('/') ? git : join(root, git);
  return ['MERGE_HEAD', 'rebase-merge', 'rebase-apply'].some((f) => existsSync(join(dir, f)));
}

/** Why this branch can't carry a pull request, or null: main takes merges only, and a detached HEAD has no name to push. */
export function branchProblem(branch) {
  if (branch === 'HEAD') return 'HEAD is detached. Name the work first: git switch -c <branch>.';
  if (branch === 'main') return 'you are on main, which only takes merged pull requests (ADR 0048). Move your commits to a branch: git switch -c <branch>.';
  return null;
}

/**
 * Merge origin/main into this branch, without leaving a half-done merge behind.
 * @returns {{ok: true} | {ok: false, conflicts: string[], error: string}}
 *   conflicts: the files that clashed (the merge was aborted); empty when it failed another way
 */
export function mergeMain(root) {
  try {
    sh('git fetch -q origin main', { cwd: root });
    sh('git merge -q --no-edit FETCH_HEAD', { cwd: root });
    return { ok: true };
  } catch (e) {
    const error = String(e.stderr || e.message).trim();
    let conflicts = [];
    if (stopped(root)) {
      try { conflicts = unmerged(sh('git diff --name-only --diff-filter=U', { cwd: root })); } catch { /* listing failed: still abort */ }
      try { sh('git merge --abort', { cwd: root }); } catch { /* nothing to abort */ }
    }
    return { ok: false, conflicts, error };
  }
}

// room for what a full test run prints: at 1 MB, Node's own limit, a green run was called red (Dec 27: 4,333 tests, 206 bytes over)
const sh = (cmd, opts = {}) => execSync(cmd, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64e6, ...opts });

/**
 * Run npm test on a clean copy of HEAD, one commit deep like CI's checkout,
 * so a test that leans on git history fails here and not in the gate
 * (Dec 20: eight runs failed in CI on a test that passed in a full worktree).
 * Returns the tail of the output or throws.
 */
function cleanTest(root, unread) {
  const dir = join(mkdtempSync(join(tmpdir(), 'push-')), 'clean');
  const head = sh('git rev-parse HEAD', { cwd: root }).trim();
  sh(`git init -q "${dir}" && git -C "${dir}" fetch -q --depth 1 "file://${root}" ${head} && git -C "${dir}" checkout -q FETCH_HEAD`, { cwd: root });
  try {
    const out = sh('npm test 2>&1', { cwd: dir, timeout: 300000, env: { ...process.env, CRITIC_GATE: unread ? '' : '1', CRITIC_OWED: '', ...(unread && { CI: '' }) } });
    const ran = Number((/^# tests (\d+)/m.exec(out) || [])[1] || 0);
    const floor = JSON.parse(readFileSync(join(dir, 'test/floor.json'), 'utf8')).tests;
    // the deploy gate fails under the floor too (P-319); say so here, before the queue
    if (ran < floor) throw new Error(`only ${ran} tests ran; the floor is ${floor} (test/floor.json). A test file stopped early or was dropped; if a removal is intended, lower the floor in the same commit.`);
    return out.split('\n').filter((l) => /^# (tests|pass|fail)/.test(l)).join(', ');
  } finally {
    rmSync(dirname(dir), { recursive: true, force: true });
  }
}
/** Each failing test with what it says of why: its name alone left a test that fails now and then without a cause (Dec 26). @param {string} out what npm test printed */
export function whyRed(out) {
  const blocks = out.split(/\n(?=\s*(?:not )?ok \d+ )/).filter((b) => /^\s*not ok \d+ /.test(b) && !/^.*# TODO/.test(b.split('\n')[0]));
  return blocks.slice(0, 6).map((b) => b.split('\n').slice(0, 24).join('\n')).join('\n') || out.split('\n').slice(-20).join('\n');
}
const dirname = (p) => p.replace(/\/[^/]+$/, '');

/**
 * May this branch go up before the critics have read it? Only while nothing can release it: no pull request yet, or a draft.
 * @param {{draft: boolean, number: number}[]|null} open its open pull requests; null when GitHub didn't say
 */
export function unreadProblem(open) {
  if (!open) return "GitHub didn't say whether this branch's pull request is a draft, so nothing goes up unread.";
  const ready = open.filter((p) => !p.draft);
  return ready.length ? `pull request ${ready.map((p) => p.number).join(', ')} is ready, not a draft: only a held draft goes up unread.` : null;
}

/** Of what the critics' gate holds against a page: only that nobody has read this version, not a stop without an answer or a screen nobody judges. @param {{unread?: boolean}} r */
export const unreadOnly = (r) => r.unread === true;

/** This branch's open pull requests, or null. */
function pullsOf(branch, root) {
  try {
    const repo = process.env.PIXEL_REPO || 'ejclark/domestique';
    return JSON.parse(execFileSync('gh', ['api', `repos/${repo}/pulls?state=open&head=${repo.split('/')[0]}:${branch}`, '--jq', '[.[] | {number, draft}]'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
  } catch { return null; }
}

/** Conflict markers in files this push changes, and unparseable metrics rows anywhere. */
function hygiene(root) {
  const changed = sh('git diff --name-only origin/main...HEAD', { cwd: root }).split('\n').filter(Boolean);
  const out = [];
  for (const f of changed) {
    try { for (const n of conflictLines(readFileSync(join(root, f), 'utf8'))) out.push(`${f}:${n} merge-conflict marker`); } catch { /* deleted or binary */ }
  }
  return [...out, ...ledgerGuard(root)];
}

/** Lines a diff adds (`+` lines, not the `+++` header). */
export const addedLines = (diff) => diff.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));

/**
 * The union-merge check after main comes in (ledgers.mjs, ADR 0024): renumber the
 * builder's own clashing P-n rows and commit that, then return what is
 * still wrong (unparseable rows, missing final newlines, refused id clashes,
 * round keys logged twice).
 */
function ledgerGuard(root) {
  const first = check(readLedgers(root));
  if (!first.clashes.length) return first.problems;
  const file = join(root, 'metrics', 'findings.jsonl');
  const mine = new Set(addedLines(sh('git diff --unified=0 origin/main...HEAD -- metrics/findings.jsonl', { cwd: root })));
  const r = renumber(readFileSync(file, 'utf8'), mine, first.clashes);
  if (r.renamed.length) {
    writeFileSync(file, r.text);
    const what = r.renamed.map((x) => `${x.from} → ${x.to}`).join(', ');
    sh('git add metrics/findings.jsonl', { cwd: root });
    sh(`git -c user.name=Claude -c user.email=noreply@anthropic.com commit -q -m "Renumber sparks that clashed with main: ${what}" -m "Union merge kept main's rows and ours under the same ids (ADR 0024); ours move to the next free ids." -m "Phase: exploit"`, { cwd: root });
    console.log(`renumbered your clashing spark ids: ${what} (cite the new ids from here on)`);
  }
  return check(readLedgers(root)).problems;
}

function main({ dry, draft }) {
  const root = sh('git rev-parse --show-toplevel').trim();
  const loose = untrackedCode(sh('git ls-files --others --exclude-standard', { cwd: root }));
  if (loose.length) {
    console.error(`Refusing: untracked code files. Commit them, or move scratch out of the repo:\n  ${loose.join('\n  ')}`);
    return 1;
  }
  if (stopped(root)) {
    console.error('Refusing: a merge or rebase is stopped here. Finish it (git merge --continue, git rebase --continue) or drop it (--abort), then push again.');
    return 1;
  }
  const branch = sh('git rev-parse --abbrev-ref HEAD', { cwd: root }).trim();
  const wrong = branchProblem(branch);
  if (wrong) { console.error(`Refusing: ${wrong}`); return 1; }
  const merge = mergeMain(root);
  if (!merge.ok && merge.conflicts.length) {
    console.error(`Refusing: your commits conflict with main in ${merge.conflicts.length} file(s); the merge was aborted and your branch is as it was:\n  ${merge.conflicts.join('\n  ')}\nNext: git merge origin/main, fix those files, git add them, git merge --continue, then run this again.`);
    return 1;
  }
  if (!merge.ok) {
    console.error(`Refusing: merging origin/main failed (no conflict; nothing changed):\n${merge.error.split('\n').slice(0, 6).join('\n')}`);
    return 1;
  }
  const unread = unjudged(root); // no critic looked at this version: said here in a second, and the clean test holds it too (ADR 0083)
  const waits = draft ? unread.filter(unreadOnly) : []; // the one point a held draft may leave open
  const out = carried(root); // commits that must never reach main's history: a held draft may carry them, a release may not
  if (out.length && !draft) { console.error(`Refusing: this branch carries ${out.length} commit(s) that must never reach main: ${out.join(', ')}.\n${SQUASH}\nOnly keeping a draft? Run this with --draft.`); return 1; }
  if (out.length) console.log(`Held: this draft carries ${out.length} commit(s) that must never reach main. ${SQUASH}`);
  const no = waits.length || out.length ? unreadProblem(pullsOf(branch, root)) : null;
  if (no) { console.error(`Refusing: ${no}`); return 1; }
  const dirty = [...hygiene(root), ...unread.filter((r) => !waits.includes(r)).map((r) => r.why)];
  if (dirty.length) {
    console.error(`Refusing: ${dirty.length} problem(s) a test run can miss:\n  ${dirty.slice(0, 12).join('\n  ')}`);
    return 1;
  }
  const head = sh('git rev-parse --short HEAD', { cwd: root }).trim();
  try {
    console.log(`clean checkout of ${head}: ${cleanTest(root, waits.length > 0)}`);
  } catch (e) {
    const all = String(e.stdout || e.message);
    console.error(`Tests fail on a clean checkout of ${head}: tests are red, or the commit needs a file that isn't committed.\n${whyRed(all)}`);
    return 1;
  }
  try { // Reminder, never a block: the expert lenses this push needs (ADR 0017).
    const lenses = sh('node tools/loop/reviewers.mjs --base origin/main', { cwd: root }).trim();
    if (lenses) console.log(lenses);
  } catch { /* router missing or failed: push anyway */ }
  if (dry) { console.log(`dry run: would push ${head} to ${branch}`); return 0; }
  const there = sh(`git ls-remote origin "refs/heads/${branch}"`, { cwd: root }).split('\t')[0];
  if (there === sh('git rev-parse HEAD', { cwd: root }).trim()) { console.log(`nothing new: ${branch} is already at ${head} on GitHub, so no new check starts`); return 0; }
  try {
    execFileSync('git', ['push', '-q', '-u', 'origin', `HEAD:refs/heads/${branch}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    const err = String(e.stderr || e.message);
    console.error(/non-fast-forward|fetch first|rejected/.test(err) ? `Refusing: ${branch} has commits on GitHub that you lack. Next: git fetch origin ${branch} && git merge --no-edit FETCH_HEAD, then run this again.` : err);
    return 1;
  }
  if (waits.length) console.log(`pushed ${head} to ${branch}, unread: keep its pull request a draft. GitHub calls it held, and it can't merge, until the critics have read it. Next: node tools/look/ask.mjs critic`);
  else console.log(`pushed ${head} to ${branch}. Next: its pull request (docs/ship-safety.md, "From draft to live").`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { process.exitCode = main({ dry: process.argv.includes('--dry'), draft: process.argv.includes('--draft') }); } catch (e) {
    // Any other git failure: one clear line, never a stack trace.
    console.error(`push stopped: ${String(e.stderr || e.message).trim().split('\n').slice(0, 4).join('\n')}`);
    process.exitCode = 1;
  }
}

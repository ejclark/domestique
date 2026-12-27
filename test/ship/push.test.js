/** The shared push (tools/ci/push.mjs, ADR 0048): it pushes a branch, never main; untracked code and conflicts stop it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { untrackedCode, branchProblem } from '../../tools/ci/push.mjs';

test('untracked code files are caught; notes and data are not', () => {
  const listing = 'src/gauge-dial.js\nstrength.css\ndocs/notes.md\nmetrics/x.json\nscratch.txt\ntools/parts/catalog.mjs\n';
  assert.deepEqual(untrackedCode(listing), ['src/gauge-dial.js', 'strength.css', 'tools/parts/catalog.mjs']);
  assert.deepEqual(untrackedCode(''), []);
});

test('main and a detached HEAD are refused by name; a work branch is not', () => {
  assert.match(branchProblem('main'), /only takes merged pull requests/);
  assert.match(branchProblem('HEAD'), /detached/);
  assert.equal(branchProblem('claude/ride-finish'), null);
});

/*
 * P-294: a conflict with main used to crash push.mjs with a stack trace and
 * leave the repo half done. Now it aborts, names the files, and exits 1. A temp origin and two clones that edit the same line.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, existsSync as exists, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUSH = fileURLToPath(new URL('../../tools/ci/push.mjs', import.meta.url));
const ID = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const env = { ...process.env, ...ID, GIT_CONFIG_NOSYSTEM: '1' };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();

/** origin (bare) with main, and clone `b` on branch `work` whose one commit clashes with a newer commit on origin. */
function pair() {
  const tmp = mkdtempSync(join(tmpdir(), 'push-pair-'));
  const origin = join(tmp, 'origin.git');
  git(tmp, 'init', '-q', '--bare', '-b', 'main', origin);
  const a = join(tmp, 'a');
  git(tmp, 'clone', '-q', origin, a);
  git(a, 'checkout', '-q', '-b', 'main');
  writeFileSync(join(a, 'notes.txt'), 'one\n');
  git(a, 'add', '.'); git(a, 'commit', '-q', '-m', 'base'); git(a, 'push', '-q', 'origin', 'main');
  const b = join(tmp, 'b');
  git(tmp, 'clone', '-q', origin, b);
  git(b, 'switch', '-q', '-c', 'work');
  writeFileSync(join(a, 'notes.txt'), 'from a\n');
  git(a, 'commit', '-q', '-am', 'a edits'); git(a, 'push', '-q', 'origin', 'main');
  writeFileSync(join(b, 'notes.txt'), 'from b\n');
  git(b, 'add', '.'); git(b, 'commit', '-q', '-m', 'b edits');
  return { tmp, b };
}

test('a conflicted merge is aborted, its files named, and the push exits 1 without a stack trace', () => {
  const { tmp, b } = pair();
  try {
    const before = git(b, 'rev-parse', 'HEAD');
    const r = spawnSync('node', [PUSH, '--dry'], { cwd: b, env, encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /conflict with main/);
    assert.match(r.stderr, /notes\.txt/);
    assert.match(r.stderr, /Next: /);
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
    assert.equal(exists(join(b, '.git', 'MERGE_HEAD')), false, 'merge aborted');
    assert.equal(git(b, 'rev-parse', '--abbrev-ref', 'HEAD'), 'work', 'still on the branch');
    assert.equal(git(b, 'rev-parse', 'HEAD'), before, 'the branch is as it was');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('a merge or rebase already stopped (left by an old crash) is refused before anything runs', () => {
  const { tmp, b } = pair();
  try {
    for (const [start, abort] of [[['pull', '--rebase', '-q', 'origin', 'main'], 'rebase'], [['pull', '--no-rebase', '-q', 'origin', 'main'], 'merge']]) {
      spawnSync('git', start, { cwd: b, env });
      const r = spawnSync('node', [PUSH, '--dry'], { cwd: b, env, encoding: 'utf8' });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /a merge or rebase is stopped here/);
      git(b, abort, '--abort');
    }
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('the push lands on the branch and leaves main alone; a branch that moved on GitHub is refused, never forced', () => {
  const { tmp, b } = pair();
  try {
    git(b, 'reset', '-q', '--hard', 'origin/main'); // drop the clash
    writeFileSync(join(b, 'package.json'), '{"scripts":{"test":"echo \\"# tests 1\\""}}\n');
    mkdirSync(join(b, 'test'));
    writeFileSync(join(b, 'test', 'floor.json'), '{"tests":1}\n');
    mkdirSync(join(b, 'tools', 'critic'), { recursive: true });
    writeFileSync(join(b, 'tools', 'critic', 'screens.json'), '{"pages":{}}\n'); // no page for a critic to judge
    mkdirSync(join(b, 'tools', 'ci'), { recursive: true });
    const keepOut = (text) => writeFileSync(join(b, 'tools', 'ci', 'keep-out.txt'), text);
    keepOut('');
    git(b, 'add', '.'); git(b, 'commit', '-q', '-m', 'work');
    const mine = git(b, 'rev-parse', 'HEAD');
    const push = () => spawnSync('node', [PUSH], { cwd: b, env, encoding: 'utf8' });
    const main = git(b, 'ls-remote', 'origin', 'refs/heads/main');
    keepOut(`${mine}\n`);
    const listed = push();
    assert.equal(listed.status, 1, 'it carries a commit that must never reach main');
    assert.match(listed.stderr, /never reach main[^]*merge --squash/);
    keepOut('');
    const first = push();
    assert.equal(first.status, 0, first.stderr);
    assert.match(first.stdout, /pushed \w+ to work/);
    assert.equal(git(b, 'ls-remote', 'origin', 'refs/heads/main'), main, 'main did not move');
    git(b, 'merge-base', '--is-ancestor', mine, 'HEAD'); // main came in by merge: the cited sha survives (throws if not)
    const tip = git(b, 'ls-remote', 'origin', 'refs/heads/work');
    assert.match(push().stdout, /nothing new: work is already at/, 'a second run says that no check starts');
    git(b, 'reset', '-q', '--hard', 'HEAD~1');
    git(b, 'commit', '-q', '--allow-empty', '-m', 'another line of work');
    const second = push();
    assert.equal(second.status, 1);
    assert.match(second.stderr, /has commits on GitHub that you lack/);
    assert.equal(git(b, 'ls-remote', 'origin', 'refs/heads/work'), tip, 'the branch on GitHub is as it was');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

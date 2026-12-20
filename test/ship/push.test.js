/** The shared push (tools/ci/push.mjs): untracked code blocks a push; a moved main retries. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { untrackedCode, movedOn } from '../../tools/ci/push.mjs';

test('untracked code files are caught; notes and data are not', () => {
  const listing = 'src/gauge-dial.js\nstrength.css\ndocs/notes.md\nmetrics/x.json\nscratch.txt\ntools/parts/catalog.mjs\n';
  assert.deepEqual(untrackedCode(listing), ['src/gauge-dial.js', 'strength.css', 'tools/parts/catalog.mjs']);
  assert.deepEqual(untrackedCode(''), []);
});

test('a rejected push because main moved is retried, other errors are not', () => {
  assert.equal(movedOn(' ! [rejected]        HEAD -> main (fetch first)'), true);
  assert.equal(movedOn('Permission denied'), false);
});

/*
 * P-294: a rebase that conflicts used to crash push.mjs with a stack trace and
 * leave the rebase half done (HEAD detached). Now it aborts, names the files,
 * and exits 1. A temp origin and two clones that edit the same line.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, existsSync as exists, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUSH = fileURLToPath(new URL('../../tools/ci/push.mjs', import.meta.url));
const ID = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };
const env = { ...process.env, ...ID, GIT_CONFIG_NOSYSTEM: '1' };
const git = (cwd, ...a) => execFileSync('git', a, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();

/** origin (bare) with main, and clone `b` whose one commit clashes with a newer commit on origin. */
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
  writeFileSync(join(a, 'notes.txt'), 'from a\n');
  git(a, 'commit', '-q', '-am', 'a edits'); git(a, 'push', '-q', 'origin', 'main');
  writeFileSync(join(b, 'notes.txt'), 'from b\n');
  git(b, 'add', '.'); git(b, 'commit', '-q', '-m', 'b edits');
  return { tmp, b };
}

test('a conflicted rebase is aborted, its files named, and the push exits 1 without a stack trace', () => {
  const { tmp, b } = pair();
  try {
    const before = git(b, 'rev-parse', 'HEAD');
    const r = spawnSync('node', [PUSH, '--dry'], { cwd: b, env, encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /conflict with main/);
    assert.match(r.stderr, /notes\.txt/);
    assert.match(r.stderr, /Next: /);
    assert.doesNotMatch(r.stderr, /\n\s+at /, 'no stack trace');
    assert.doesNotMatch(r.stdout, /main moved on/, 'a conflict is not retried');
    assert.equal(exists(join(b, '.git', 'rebase-merge')) || exists(join(b, '.git', 'rebase-apply')), false, 'rebase aborted');
    assert.equal(git(b, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main', 'HEAD back on the branch, not detached');
    assert.equal(git(b, 'rev-parse', 'HEAD'), before, 'the branch is as it was');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

test('a rebase already stopped (left by an old crash) is refused before anything runs', () => {
  const { tmp, b } = pair();
  try {
    spawnSync('git', ['pull', '--rebase', '-q', 'origin', 'main'], { cwd: b, env });
    const r = spawnSync('node', [PUSH, '--dry'], { cwd: b, env, encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /a rebase is stopped here/);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

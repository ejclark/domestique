/** Some commits must never reach main's history (tools/ci/keep-out.txt): an ordinary merge would carry them in for good. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LIST, carried, idsIn } from '../../tools/ci/keep-out.mjs';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const TOOL = new URL('../../tools/ci/keep-out.mjs', import.meta.url).pathname;

/** A made-up GitHub (bare), and a clone with a branch that has one ordinary commit and one to keep out. */
function world(t) {
  const dir = mkdtempSync(join(tmpdir(), 'keep-out-')), hub = join(dir, 'hub.git'), work = join(dir, 'work');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const at = (cwd) => (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  at(dir)('init', '-q', '--bare', '-b', 'main', hub);
  at(hub)('config', 'uploadpack.allowFilter', 'true'); at(hub)('config', 'uploadpack.allowAnySHA1InWant', 'true');
  at(dir)('init', '-q', '-b', 'main', work);
  const git = at(work);
  const commit = (name) => { writeFileSync(join(work, name), name); git('add', '.'); git('commit', '-qm', name); return git('rev-parse', 'HEAD'); };
  mkdirSync(join(work, 'tools/ci'), { recursive: true });
  const list = (...ids) => writeFileSync(join(work, LIST), ids.map((i) => `${i}\n`).join(''));
  list(); commit('one');
  git('remote', 'add', 'origin', hub); git('push', '-q', 'origin', 'main'); git('fetch', '-q', 'origin');
  git('switch', '-qc', 'work'); commit('fine'); const secret = commit('kept-out'); commit('after');
  const run = (cwd, args = [], env = {}) => spawnSync(process.execPath, [TOOL, ...args], { cwd, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: '', DRAFT: '', ...env } });
  return { dir, hub, work, at, git, commit, list, secret, run };
}

test('Q: My branch holds a commit that must never reach main. Can it be released? No, not with an ordinary merge; squashed it can', (t) => {
  const w = world(t);
  assert.deepEqual(carried(w.work), [], 'an empty list stops nobody');
  w.list('0'.repeat(40), w.secret);
  assert.deepEqual(carried(w.work), [w.secret]);
  const no = w.run(w.work);
  assert.equal(no.status, 1);
  assert.match(no.stderr, new RegExp(`must never reach main: ${w.secret}[^]*merge --squash`));
  w.git('switch', '-qc', 'squashed', 'origin/main'); w.git('merge', '-q', '--squash', 'work'); w.git('commit', '-qm', 'all of it');
  w.list(w.secret);
  assert.deepEqual(carried(w.work), []);
  assert.equal(w.run(w.work).status, 0);
});

test('Q: It got into main before anyone listed it. Does every later release stop? No, that is past helping', (t) => {
  const w = world(t);
  w.git('push', '-q', 'origin', 'work:main'); w.git('fetch', '-q', 'origin'); w.commit('next');
  w.list(w.secret);
  assert.deepEqual(carried(w.work), []);
});

test("Q: GitHub's machine has only the newest commit. Does it still see one further back? Yes; and a draft is held, not failed", (t) => {
  const w = world(t);
  w.list(w.secret); w.git('add', '.'); w.git('commit', '-qm', 'list'); w.git('push', '-q', 'origin', 'work');
  const ci = join(w.dir, 'ci');
  w.at(w.dir)('clone', '-q', '--depth', '1', '-b', 'work', `file://${w.hub}`, ci);
  assert.match(w.run(ci).stderr, /only the newest commits/, 'never a quiet pass');
  const out = join(w.dir, 'out'), held = w.run(ci, ['--ci'], { DRAFT: 'true', GITHUB_OUTPUT: out });
  assert.equal(held.status, 0, held.stderr);
  assert.match(held.stdout, /::notice title=Held::/);
  assert.equal(readFileSync(out, 'utf8'), 'carried=1\n');
  assert.equal(w.run(ci, ['--ci']).status, 1);
});

test('Q: Can the list say why, or hold a short id? No: ids only, since everybody can read it', () => {
  assert.deepEqual(idsIn(`\n${'a'.repeat(40)}\n`), ['a'.repeat(40)]);
  for (const s of ['abc1234', `${'a'.repeat(40)} a reason`, '# a note']) assert.throws(() => idsIn(s), (e) => /not a full commit id/.test(e.message) && !e.message.includes(s), s);
  idsIn(read(LIST));
});

test('Q: Is it asked at every release? By the push tool, and by GitHub before the name `test` is given', () => {
  const wf = read('.github/workflows/deploy.yml');
  assert.match(wf, /id: kept[^]*?keep-out\.mjs --ci/);
  assert.match(wf, /cleared: \$\{\{ steps\.reading\.outputs\.owed == '' && steps\.kept\.outputs\.carried == '' && 'yes' \|\| '' \}\}/);
  assert.match(read('tools/ci/push.mjs'), /carried\(root\)/);
});

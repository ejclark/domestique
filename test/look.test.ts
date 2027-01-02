/** A browser for any job, on GitHub's machine (tools/look, ADR 0103): what may be asked, what is kept, and that an unread page can go up but never out. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { askProblem, keyOf, keyProblem, mayKeep, stale } from '../tools/look/look.mts';
import { askFor, split } from '../tools/look/ask.mts';
import { look } from '../tools/look/run.mts';
import { keepLook, pick } from '../tools/look/keep.mts';
import { deviceOf, pictureName } from '../tools/look/shots.mts';
import { middle, table } from '../tools/look/opens.mts';
import { spread, summed } from '../tools/look/feel.mts';
import { takeWalk } from '../tools/critic/critic.mts';
import { unreadOnly, unreadProblem } from '../tools/ci/push.mts';

const temp = () => mkdtempSync(join(tmpdir(), 'look-test-'));

test('only a tool of ours can be asked for', () => {
  assert.equal(askProblem(['tools/critic/walk.mts', '--out', '{out}']), null);
  for (const bad of [null, [], ['tools/../x.mjs'], ['/bin/sh'], ['npm'], ['tools/x.sh'], ['tools/x.mjs', 3], ['src/app.ts']]) assert.ok(askProblem(bad), JSON.stringify(bad));
});

test('a key says whose branch and which commit, and is safe as a name', () => {
  const key = keyOf({ branch: 'claude/Coach_no name', sha: 'c571c5928567', now: 1e12 });
  assert.notEqual(key, keyOf({ branch: 'claude/Coach_no name', sha: 'c571c5928567', now: 1e12 }), 'two asks in the same second');
  assert.match(keyOf({ branch: '', sha: 'c571c5928567', now: 1e12 }), /^look-c571c59-/, 'a commit on no branch');
  assert.match(key, /^coach-no-name-c571c59-[a-z0-9]+$/);
  assert.equal(keyProblem(key), null);
  assert.equal(keyProblem(keyOf({ branch: 'x'.repeat(90), sha: 'c571c5928567', now: 1e12 })), null);
  for (const bad of ['', undefined, 'a/b', '..', 'A', 'x y', '-ab']) assert.ok(keyProblem(bad), String(bad));
});

test('the short names ask for what the tools know: the walk as the critics want it for that page', () => {
  const { pages } = JSON.parse(readFileSync(new URL('../tools/critic/screens.json', import.meta.url), 'utf8'));
  assert.deepEqual(askFor(['critic'], pages), { page: 'strength.html', ask: ['tools/critic/walk.mts', '--out', '{out}', '--as', 'lift', '--size', '1512x860', '--laptop', '--ask'] });
  assert.deepEqual(askFor(['critic', '--page', 'ride.html'], pages).ask, ['tools/critic/walk.mts', '--out', '{out}', '--as', 'ride', '--ask']);
  assert.throws(() => askFor(['critic', '--page', 'today.html'], pages), /no walk/);
  assert.deepEqual(askFor(['e2e', '--only', 'a whole lift']).ask, ['tools/e2e/run.mts', '--require', '--only', 'a whole lift']);
  assert.deepEqual(split(['states', '--to', '/x', '--size', 'tv', '--wait', '0']), { mine: { to: '/x', wait: '0' }, words: ['states', '--size', 'tv'] });
  assert.throws(() => askFor(['dance']), /ask for/);
});

test('a run that fails says so, in the same place as one that passes', () => {
  const root = temp();
  mkdirSync(join(root, 'tools'));
  writeFileSync(join(root, 'tools/ok.mjs'), "import { writeFileSync } from 'node:fs'; writeFileSync(process.argv[2] + '/a.txt', 'seen'); console.log('fine');");
  writeFileSync(join(root, 'tools/bad.mjs'), "console.error('no'); process.exit(3);");
  const go = (ask) => { const out = join(temp(), 'out'); const r = look({ ask, root, out }); return { r, log: readFileSync(join(out, 'log.txt'), 'utf8'), out }; };
  const ok = go(['tools/ok.mjs', '{out}']);
  writeFileSync(join(root, 'tools/long.mjs'), 'setInterval(() => {}, 1000);');
  assert.equal(ok.r.code, 0);
  assert.equal(readFileSync(join(ok.out, 'a.txt'), 'utf8'), 'seen');
  const bad = go(['tools/bad.mjs']);
  assert.deepEqual([bad.r.code, bad.log], [3, 'no\n']);
  assert.match(go(['tools/none.mjs']).log, /isn't in the commit/);
  assert.equal(JSON.parse(readFileSync(join(bad.out, 'result.json'), 'utf8')).code, 3);
  // red on GitHub, which mails the owner, only when the tool never ran or died: out of time is an answer, and the job that asked gets it (ADR 0110)
  writeFileSync(join(root, 'tools/dies.mjs'), "process.kill(process.pid, 'SIGKILL');");
  const long = look({ ask: ['tools/long.mjs'], root, out: join(temp(), 'out'), ms: 300 });
  assert.deepEqual([ok.r.ran, bad.r.ran, go(['tools/none.mjs']).r.ran, go(['npm']).r.ran, go(['tools/dies.mjs']).r.ran, long.ran, long.code], [true, true, false, false, false, true, 124]);
  const onGitHub = (words) => spawnSync(process.execPath, [fileURLToPath(new URL('../tools/look/run.mts', import.meta.url)), '--root', root, '--out', join(temp(), 'out')], { encoding: 'utf8', env: { ...process.env, ASK: words } });
  assert.deepEqual([JSON.stringify(['tools/ok.mjs', '{out}']), JSON.stringify(['tools/bad.mjs']), JSON.stringify(['tools/none.mjs']), 'not json'].map((w) => onGitHub(w).status), [0, 0, 1, 1]);
  assert.match(onGitHub(JSON.stringify(['tools/bad.mjs'])).stdout, /::notice title=It said no \(3\)::/);
  const ours = temp(), out = join(temp(), 'out');
  mkdirSync(join(ours, 'tools'));
  writeFileSync(join(ours, 'tools/new.mjs'), 'console.log(process.argv[2]);');
  assert.equal(look({ ask: ['tools/new.mjs', '{root}'], root, out, ours }).code, 0, "today's camera on a page whose own commit doesn't have it");
  assert.equal(readFileSync(join(out, 'log.txt'), 'utf8').trim(), root);
});

test('pictures, words and numbers are kept, anything else is left out by name, and the smallest go first', () => {
  for (const f of ['01.png', 'laptop/start.long.png', 'result.json', 'walk.jsonl', 'clip.mp4']) assert.ok(mayKeep(f), f);
  for (const f of ['x.sh', '.git/config', 'a/../b.png', 'page.html', '.env', 'a/.x/b.png']) assert.ok(!mayKeep(f), f);
  const dir = temp();
  writeFileSync(join(dir, 'big.png'), 'x'.repeat(90));
  writeFileSync(join(dir, 'log.txt'), 'x');
  writeFileSync(join(dir, 'x.sh'), 'x');
  assert.deepEqual(pick(dir, 50), { keep: ['log.txt'], left: ['x.sh', 'big.png'] });
});

test('a look is kept on its own, on no branch, and a week later it is gone', () => {
  const day = 86400000;
  assert.deepEqual(stale([{ ref: 'a', at: 0 }, { ref: 'b', at: 9 * day }, { ref: 'c', at: NaN }], 10 * day), ['a']);
  const tmp = temp();
  const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } }).trim();
  git(tmp, 'init', '-q', '--bare', '-b', 'main', 'origin.git');
  git(tmp, 'clone', '-q', 'origin.git', 'repo');
  const repo = join(tmp, 'repo');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'one');
  git(repo, 'push', '-q', 'origin', 'HEAD:main');
  const dir = temp();
  mkdirSync(join(dir, 'laptop'));
  writeFileSync(join(dir, 'laptop/start.png'), 'png');
  writeFileSync(join(dir, 'run.sh'), 'x');
  const r = keepLook({ dir, key: 'first-look', repo });
  assert.deepEqual([r.kept, r.left, r.dropped], [1, ['run.sh'], 0]);
  assert.deepEqual(git(repo, 'ls-tree', '-r', '--name-only', r.commit).split('\n'), ['LEFT-OUT.txt', 'laptop/start.png']);
  assert.equal(git(repo, 'rev-list', '--count', r.commit), '1', 'without a past');
  writeFileSync(join(dir, 'laptop/start.png'), 'somebody else');
  assert.throws(() => keepLook({ dir, key: 'first-look', repo }), 'a name that is taken is never written over');
  assert.equal(git(repo, 'ls-remote', 'origin', 'refs/looks/first-look').split('\t')[0], r.commit);
  assert.equal(git(repo, 'ls-remote', '--heads', 'origin').split('\n').length, 1, 'no branch of its own');
  assert.equal(keepLook({ dir, key: 'second-look', repo, now: Date.now() + 8 * day }).dropped, 2);
  assert.equal(git(repo, 'ls-remote', 'origin', 'refs/looks/*'), '');
  assert.throws(() => keepLook({ dir, key: '../main', repo }), /a key is/);
});

test('a walk made elsewhere counts only for the version it was made of', () => {
  const from = temp(), dir = temp();
  assert.throws(() => takeWalk(from, dir, 'strength.html', 'aa'), /ask for a walk/);
  writeFileSync(join(from, 'walked.json'), '{"page":"strength.html","fingerprint":"aa"}');
  assert.throws(() => takeWalk(from, dir, 'strength.html', 'bb'), /ask for a walk/);
  assert.throws(() => takeWalk(from, dir, 'ride.html', 'aa'), /ask for a walk/);
  takeWalk(from, dir, 'strength.html', 'aa');
  assert.ok(readFileSync(join(dir, 'walked.json'), 'utf8'));
});

test('a page nobody has read may go up only while nothing can release it', () => {
  assert.equal(unreadProblem([]), null, 'no pull request yet');
  assert.equal(unreadProblem([{ number: 5, draft: true }]), null);
  assert.match(unreadProblem([{ number: 5, draft: false }]), /5 is ready/);
  assert.deepEqual([{ why: 'no critic has looked', unread: true }, { why: 'a stop nobody answered' }].map(unreadOnly), [true, false], 'only the reading waits');
  assert.match(unreadProblem(null), /didn't say/, 'not knowing is a no');
});

test('a check on GitHub holds the reading, and nothing merges without that check (test/ship/gate.test.ts has the draft that owes one)', () => {
  const yml = readFileSync(new URL('../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  assert.match(yml, /timeout 300 npm test/);
  assert.doesNotMatch(yml, /CRITIC_GATE/);
  assert.match(yml, /\n {2}test:\n {4}if: always\(\) && github\.ref != 'refs\/heads\/main'\n/, 'never skipped on a branch: GitHub counts skipped as passed');
  assert.match(readFileSync(new URL('./critic.test.ts', import.meta.url), 'utf8'), /atTheDoor/);
});

test('the job that runs what is looked at can only read; the one that writes never runs it', () => {
  const yml = readFileSync(new URL('../.github/workflows/browser.yml', import.meta.url), 'utf8');
  const [first, second] = yml.split(/\n {2}keep:\n/);
  assert.match(first, /permissions:\n {2}contents: read/);
  assert.doesNotMatch(first, /contents: write/);
  assert.equal(first.match(/persist-credentials: false/g).length, 2);
  assert.match(second, /contents: write/);
  assert.doesNotMatch(second, /inputs\.ref|run\.m[jt]s/);
  for (const m of yml.matchAll(/run: (.*)/g)) assert.doesNotMatch(m[1], /\$\{\{/, 'words from an ask reach a shell only as environment');
});

test('a size by name or by number; a picture is named after its page and size', () => {
  assert.equal(deviceOf('412x831').metrics.deviceScaleFactor, 2);
  assert.deepEqual([deviceOf('1512x860').metrics.width, deviceOf('tv').metrics.width], [1512, 1920]);
  assert.throws(() => deviceOf('big'), /no size/);
  assert.equal(pictureName('strength.html#progress', 'tv'), 'strength-progress.tv.png');
});

test('with a part and without it: one slow load can\'t carry a side, and the sides never mix', () => {
  assert.equal(middle([900, 100, 120]), 120);
  assert.equal(middle([4, 1, 3, 2]), 2);
  const load = (side, first, shift = 0) => ({ size: 'phone', side, first, shift });
  assert.deepEqual(table([load('with', 100), load('without', 90), load('without', 5000), load('with', 110, 0.2), load('with', 9000), load('without', 95)]),
    { 'phone with': { first: 110, shift: 0 }, 'phone without': { first: 95, shift: 0 } });
});

test('the phone feel: each name has its lowest, middle and highest, a side for itself, and time is added up by function', () => {
  const t = (side: string, v: number) => ({ side, what: 'Start', v });
  assert.deepEqual(spread([t('was ', 30), t('was ', 10), t('was ', 20), t('now ', 7)]), { 'was Start': { n: 3, low: 10, mid: 20, high: 30 }, 'now Start': { n: 1, low: 7, mid: 7, high: 7 } });
  const at = (id: number, functionName: string, children: number[] = []) => ({ id, children, callFrame: { functionName, url: 'https://127.0.0.1:1/src/a.js', lineNumber: 4 } });
  // tick calls draw, and draw calls itself: counted once in what draw took
  const { own, whole } = summed({ nodes: [at(1, 'tick', [2]), at(2, 'draw', [3]), at(3, 'draw')], samples: [1, 2, 3], timeDeltas: [1000, 2000, 4000] });
  assert.deepEqual(own, [['draw src/a.js:5', 6], ['tick src/a.js:5', 1]]);
  assert.deepEqual(whole, [['tick src/a.js:5', 7], ['draw src/a.js:5', 6]]);
});

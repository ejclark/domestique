// npm run e2e (tools/e2e/run.mts): skips cleanly without Chrome, serves the
// repo the way Pages does (plus a made-up version.json), refuses paths
// outside the repo, and covers the core paths by name. The Chrome run itself
// happens in the deploy gate and any session with Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import { partOf, shares } from '../../tools/e2e/parts.mts';
import { Cdp, waited, e2e, findChrome, liveToo, serve, SCENARIOS, turns } from '../../tools/e2e/run.mts';
import { telling, traffic } from '../../tools/lifter3d/phone.mts';

test('without Chrome the run is skipped with a clear line, not failed', async () => {
  assert.equal(findChrome({ CHROME: '' }), null);
  assert.equal(findChrome({ CHROME: '/no/such/chrome' }), null);
  assert.match((await e2e({ chrome: null })).skipped, /no Chrome found/);
  const out = execFileSync('node', ['tools/e2e/run.mts'], { env: { ...process.env, CHROME: '' }, encoding: 'utf8' });
  assert.match(out, /^e2e skipped: no Chrome found/);
});

test('the gate runs the end-to-end check before anything goes live, on a push and on a PR, and a run that was skipped fails it (ADR 0049)', () => {
  assert.throws(() => execFileSync('node', ['tools/e2e/run.mts', '--require'], { env: { ...process.env, CHROME: '' }, stdio: 'pipe' }), { status: 1 });
  const jobs = shipJobs();
  assert.match(jobs.e2e, /node tools\/e2e\/as-released\.m[jt]s --part/); assert.match(readFileSync('tools/e2e/as-released.mts', 'utf8'), /'--require', '--root', site/, 'on the bundled app, and a run without a browser fails');
  assert.match(jobs.unit, /timeout 300 npm test/);
  assert.match(jobs.unit, /test\/floor\.json/, 'and the run counts its tests');
  for (const job of ['unit', 'reading', 'e2e', 'questions', 'faults']) {
    const rule = jobs[job].match(/^    if: \$\{\{ (.*) \}\}$/m)[1];
    const runs = ({ sha = '', tested = '', stopped = false }: { sha?: string; tested?: string; stopped?: boolean } = {}) => Boolean(new Function('inputs', 'needs', 'cancelled', `return ${rule}`)({ sha }, { same: { outputs: { tested } } }, () => stopped));
    assert.deepEqual([runs(), runs({ sha: 'abc1234' }), runs({ tested: 'yes' })], [true, false, false], `${job} runs on every pull request, push and drill; without it go only a rollback, and a merge whose very files passed in the pull request (ADR 0126)`);
    assert.match(rule, /cancelled\(\)/, 'a status word: with the look itself failed or skipped, everything is tested');
    assert.deepEqual(jobs[job].match(/continue-on-error.*/g), ['continue-on-error: ${{ github.event.pull_request.draft == true && github.event.action != \'reopened\' }}'], `${job} can say no to everything but a draft, which can't be merged (ADR 0110)`);
  }
  assert.match(jobs.test, /needs: \[unit, reading, e2e, questions, faults, home, inside\]/, 'the one check a pull request has to pass waits for all of them');
  assert.match(jobs.test, /needs\.unit\.result \}\}" = success \] && \[ "\$\{\{ needs\.reading\.result \}\}" = success \] && \[ "\$\{\{ needs\.e2e\.result \}\}" = success/, 'and passes only when they did');
});

test('the gate runs every scenario: its parts together are the whole list, each path once (ADR 0105)', () => {
  const { e2e: job } = shipJobs();
  const parts = job.match(/part: \[(.*)\]/)[1].split(', ');
  assert.deepEqual(parts, parts.map((_, i) => `${i + 1}/${parts.length}`), 'none left out');
  assert.match(job, /as-released\.m[jt]s --part \$\{\{ matrix\.part \}\}/);
  assert.match(job, /fail-fast: false/, 'a part that fails lets the others say what they found');
  const names = (list) => list.map((s) => s.name).sort();
  const got = shares(SCENARIOS, parts.length);
  assert.deepEqual(names(got.flat()), names(SCENARIOS));
  assert.deepEqual(shares(SCENARIOS, parts.length), got, 'every machine works out the same shares');
  assert.ok(got.every((g) => g.length >= 5), 'none is nearly empty');
  const { seconds } = JSON.parse(readFileSync(new URL('../../tools/e2e/times.json', import.meta.url), 'utf8'));
  const longest = SCENARIOS.map((s) => s.name).sort((a, b) => (seconds[b] ?? 20) - (seconds[a] ?? 20)).slice(0, 3), holds = (g) => g.filter((s) => longest.includes(s.name)).length;
  assert.ok(got.every((g) => holds(g) <= 1), 'the three longest are apart');
  const took = (s) => seconds[s.name] ?? 20, sum = (g) => g.reduce((n, s) => n + took(s), 0);
  const ends = got.map((g) => { const beside = g.filter((s) => !s.alone); return Math.max(...beside.map(took), sum(beside) / 4) + sum(g.filter((s) => s.alone)); }), limit = Number(job.match(/timeout (\d+) node tools\/e2e\/as-released\.m[jt]s/)[1]);
  assert.ok(Math.max(...ends) < limit - 30, `each machine is planned to end well before it is cut off: ${ends.map(Math.round)} s of ${limit}. Too much for them: one more part in deploy.yml`);
  assert.deepEqual(shares([{ name: 'a' }, { name: 'b' }, { name: 'new' }], 2, { a: 50, b: 30 }).map((g) => g.map((s) => s.name)), [['a'], ['b', 'new']]);
  const two = [{ name: 'a' }, { name: 'b', apart: 'x' }, { name: 'c', apart: 'x' }], times = { a: 90, b: 20, c: 20 };
  assert.deepEqual(shares(two, 2, times).map((g) => g.map((s) => s.name)), [['a', 'c'], ['b']], 'two that would fill a machine stand on two');
  assert.deepEqual(shares(two, 1, times)[0].length, 3, 'and with one machine on that');
  assert.ok(got.every((g) => g.filter((s) => s.apart === 'long').length <= 1));
  assert.deepEqual(partOf('2/3'), { n: 2, of: 3 });
  for (const bad of ['0/3', '4/3', '3', undefined, '1/3x']) assert.throws(() => partOf(bad), /which of how many/);
});

/** The jobs of deploy.yml by name, as text. */
function shipJobs() {
  const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const parts = yml.split('\njobs:\n')[1].split(/^  (\w+):\n/m).slice(1);
  return Object.fromEntries(parts.flatMap((p, i) => (i % 2 ? [] : [[p, parts[i + 1]]])));
}

// GitHub's own rules for a job's `if`: with a status word in it (cancelled) it is judged as written, whatever happened to the
// jobs it needs; without one, a needed job that failed or was skipped skips it. The ship's rule, worked through as he'd meet it.
test('the ship goes live only when all passed on main, and a rollback needs neither (ADR 0049)', () => {
  const { ship } = shipJobs();
  assert.match(ship, /^    needs: \[same, unit, reading, e2e, questions, faults\]$/m);
  const rule = ship.match(/^    if: \$\{\{ (.*) \}\}$/m)[1];
  assert.match(rule, /cancelled\(\)/, 'a status word, or a rollback is skipped with the tests it skips');
  const goes = (unit, e2e, { faults = 'success', questions = faults, reading = unit, sha = '', event_name = 'push', ref = 'refs/heads/main', stopped = false, tested = '' }: { faults?: string; questions?: any; reading?: any; sha?: string; event_name?: string; ref?: string; stopped?: boolean; tested?: string } = {}) => Boolean(new Function('github', 'needs', 'inputs', 'cancelled', `return ${rule}`)({ event_name, ref }, { unit: { result: unit }, reading: { result: reading }, e2e: { result: e2e }, faults: { result: faults }, questions: { result: questions }, same: { outputs: { tested } } }, { sha }, () => stopped));
  assert.equal(goes('success', 'success'), true);
  for (const bad of ['failure', 'cancelled', 'skipped']) {
    assert.equal(goes(bad, 'success'), false, `tests: ${bad}`);
    assert.equal(goes('success', bad), false, `end to end: ${bad}`);
    assert.equal(goes('success', 'success', { reading: bad }), false, `two changes met in a page nobody read: ${bad}`);
    assert.equal(goes('success', 'success', { questions: bad }), false, `a plain question answered with no: ${bad}`);
    assert.equal(goes('success', 'success', { faults: bad }), false, `an old bug that got through: ${bad}`);
  }
  assert.equal(goes('skipped', 'skipped', { faults: 'skipped', event_name: 'workflow_dispatch', sha: 'abc1234' }), true, 'a rollback');
  assert.equal(goes('skipped', 'skipped', { faults: 'skipped', tested: 'yes' }), true, 'the very files that passed in the pull request (ADR 0126)');
  assert.equal(goes('skipped', 'skipped', { faults: 'skipped' }), false, 'nobody tested it');
  assert.equal(goes('success', 'success', { event_name: 'workflow_dispatch' }), true, 'ship by hand, or a drill');
  assert.equal(goes('success', 'success', { event_name: 'pull_request', ref: 'refs/pull/1/merge' }), false);
  assert.equal(goes('success', 'success', { event_name: 'workflow_dispatch', ref: 'refs/heads/x' }), false);
  assert.equal(goes('success', 'success', { stopped: true }), false);
});

test('one run on main at a time, tests and all, so an older push whose tests ran longer never lands on a newer one', () => {
  const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const [, group, cancel] = yml.split('\njobs:\n')[0].match(/^concurrency:\n  group: \$\{\{ (.*) \}\}\n  cancel-in-progress: (\w+)$/m);
  assert.equal(cancel, 'false', 'a running ship finishes');
  const of = (event_name, ref, run_id) => new Function('github', `return ${group}`)({ event_name, ref, run_id });
  assert.equal(of('push', 'refs/heads/main', 1), 'pages');
  assert.equal(of('workflow_dispatch', 'refs/heads/main', 2), 'pages', 'a rollback waits its turn too');
  assert.equal(of('pull_request', 'refs/pull/1/merge', 3), 3, 'pull requests wait for nobody');
});

const get = (url: string, path: string) => new Promise<{ status: number, type: string, body: string }>((resolve) => request(new URL(url), { path }, (res) => {
  let body = '';
  res.on('data', (d) => (body += d));
  res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
}).end());

test('the local server serves the page, modules, fixtures and a build stamp, and nothing outside the repo', async () => {
  const s = await serve();
  try {
    const page = await get(s.url, '/ride.html?mock=icu');
    assert.equal(page.status, 200);
    assert.match(page.body, /src="src\/mock\.[jt]s"/);
    assert.equal((await get(s.url, '/src/mock.js')).type, 'text/javascript');
    assert.equal((await get(s.url, '/test/fixtures/icu/athlete.json')).status, 200);
    assert.match(JSON.parse((await get(s.url, '/version.json')).body).version, /^local /);
    assert.equal((await get(s.url, '/nope.js')).status, 404);
    assert.notEqual((await get(s.url, '/%2e%2e/%2e%2e/etc/passwd')).status, 200);
  } finally {
    s.close();
  }
});

// The strip scenarios guard F-87 (Pause and Stop slid under the coach's strip as the address bar appeared: fails every run
// on the build before the fix) and, at laptop size (`--device mac`, by hand), F-88 (no main gauge in Power and Heart rate).
test('the scenarios cover the core paths', () => {
  assert.deepEqual(SCENARIOS.map((s) => s.name), ['first run', 'demo ride', 'group ride sheet opens where it can be tapped', 'icu connect (mock)', 'icu refused (mock)', 'wrong key box (mock)', 'talk (mock)', 'voice check (mock)', 'open mic (mock)', 'coach asks first (mock)', 'a newcomer finds the way to the coach (mock)', 'laps by voice (mock)', 'coach strip keeps every view clear (vo2, group)', 'coach strip keeps every view clear (steady, group)', 'coach strip keeps every view clear (vo2)', 'an open ride waits', 'stop, resume, done', 'ride bar, every view', 'the holds do what they say', 'the plain buttons do what they say', 'what is typed, set and picked is what is kept', 'lifting\'s plain buttons do what they say', 'a day to go easy on', 'what opens and shuts does both, and gives the place back', 'what it says is seen, and heard once; of several notes one shows', 'the ride views agree on one moment', 'night riders, before a ride only', 'paused, every view', 'the Lab, in Settings and on the ride', 'discard a saved ride', 'what the phone already holds', 'a ride on two devices', 'copying cut short on two devices', 'the browser killed right after a word: the word is kept', 'Done sends the whole report, from two devices, one with the signal cut', 'numbers and lifting setup on two devices', 'the phone’s workout on the laptop, signed out and in', 'the workout open on the phone, on the laptop', 'today page', 'front door', 'lifting from the laptop', 'new looks in a real lift, and the old ones back', 'lifts from the laptop, on the phone', 'the phone test, start to verdict', 'two microphones, start to result', 'how you say it, from talk to marks', 'think out loud, to the one question', 'signed in, back where it began', 'the big screen', 'one frame for a whole workout: nothing changes places from set to set to the end', 'the microphone on, off or gone: nothing on the lifting page moves, on a phone', 'the microphone on, off or gone: nothing on the lifting page moves, on a laptop and a TV', 'the connection is slow: the lifting page says it is catching up, and nothing moves for it', 'stop a workout now and copy the report, from a set and from a rest', 'a try-out on a phone says that nothing counted', 'the finish: every word whole, and "Don\'t count this workout" in view, over nothing', 'the finish: a count that is wrong is put right with three presses', 'the reps are done: both ways out stand there, big, and “keep going” goes on', 'every moving figure: never back, never a jump, on a slow computer', 'one skin on the lifter, working or not, from every side: standing and on the bench', 'one skin on the lifter, working or not, from every side: leaning, curling and on the floor', 'the 3D lifter stands soon on a slow phone, whatever day is picked', 'the flat figure is never swapped for the 3D one while it is being read', 'no buttons while the microphone works, and back at once when it dies', 'a page that loads again in the middle of a lift goes on by itself', 'every lifting screen at its own address: Back, refresh, links, a second tab', 'the tips on a how-to page: they stay, a swipe moves them, nothing shifts', 'a how-to page shows right beside wrong, in step', 'in a rest, what to avoid is right beside wrong in his place, and nothing else moves', 'on a laptop and a TV no word of a rest meets right beside wrong, or the line at the foot, on any lift', 'nothing lies over anything else at the edges of a set and a rest', 'a phone\'s rest, lifter first: every lift and 240 messy rests keep their places', 'the lifts first: every lift on the first screen of a phone, and the one tapped has all of it', 'Back comes back to the spot, from every lifting screen', 'a lifter changes their gear, and sees what it does to the lifts first', 'by key, on Lifting: what is pressed keeps its place, a box holds it and gives it back', 'by key, on the other apps: what is pressed keeps its place, a box holds it and gives it back', 'no words over words and no button cut off, on every lifting screen at a laptop’s and a TV’s size', 'every day of Lifting: workout, rest, done, missed, half done and another day, at every size', 'one lift large on a laptop, a TV and a phone on its side, and in a half-done workout',
    'menus, notices and questions never lie on one pile in a workout, on a laptop or a TV', 'a tap on what is drawn is taken, on every lifting screen, on a phone and a laptop', 'a tired lifter: every screen between two sets whole, and "back" keeps the set', 'someone new sets their weights: seen at once, a little or a lot, and kept', 'a rest is read at a glance', 'a workout left halfway: every way into Lifting lands on what is left', 'any file of the lifting page lost once: it comes up, and Start starts', 'a page opened while the service worker gets ready has it too', 'every lifting screen: a dozen words, nothing cut, lifts still new', 'every lifting screen: a dozen words, nothing cut, lifts they know', 'dinner game', 'a whole lift, closed midway', 'a whole ride, closed midway', 'hush the coach (mock)', 'a new version', 'a new version mid-ride, by voice', 'a new version mid-ride that fails', 'a new version mid-ride, no sensors', 'a new version in a practice ride, by tap', 'views wait for their sensor', 'the release\'s workout pictures', 'from the live version, mid-ride', 'from the live version, mid-workout']);
});

// Dec 30: the three that run by themselves all stood on one part. It took 230 to 350 s, the others 170 to 290, and was cut off at 330 with nothing wrong.
test('one that runs by itself counts for the whole machine it holds, so no part is much longer than the next', () => {
  const { seconds } = JSON.parse(readFileSync(new URL('../../tools/e2e/times.json', import.meta.url), 'utf8'));
  const long = (g) => g.reduce((sum, s) => sum + (seconds[s.name] ?? 20) / (s.alone ? 1 : 4), 0);
  const took = shares(SCENARIOS, 3).map(long);
  assert.ok(Math.max(...took) - Math.min(...took) < 30, `the parts would take ${took.map(Math.round).join(', ')} s`);
});

// Dec 27: two of the heaviest counted as light, stood on one machine with the check that watches time, and it failed with nothing wrong.
test('a long one is timed, so it is shared out as what it is; one that watches time runs by itself, last', () => {
  const { seconds } = JSON.parse(readFileSync(new URL('../../tools/e2e/times.json', import.meta.url), 'utf8'));
  assert.deepEqual(SCENARIOS.filter((x) => x.long && !seconds[x.name]).map((x) => x.name), [], 'its seconds go in tools/e2e/times.json');
  assert.deepEqual(turns([{ alone: true, long: true }, {}, { long: true }, {}]), { queue: [2, 1, 3], alone: [0] });
  assert.deepEqual(SCENARIOS.filter((x) => x.alone).map((x) => x.name), ['every moving figure: never back, never a jump, on a slow computer', 'the 3D lifter stands soon on a slow phone, whatever day is picked', 'any file of the lifting page lost once: it comes up, and Start starts']);
});

test('the live site is asked what it can answer, and never what a stand-in on this machine would', () => {
  const live = SCENARIOS.filter(liveToo).map((s) => s.name);
  for (const s of ['first run', 'demo ride', 'today page', 'front door', 'dinner game', 'stop, resume, done', 'a whole lift, closed midway', 'what the phone already holds']) assert.ok(live.includes(s), `${s} is no longer asked of the live site`);
  assert.deepEqual(live.filter((s) => /mock/.test(s)), []);
  assert.deepEqual(live.filter((s) => /version/.test(s)), [], 'an update brings its own builds and server: the live site is never asked');
  assert.deepEqual(live.filter((s) => /two devices|on the phone|signed in/.test(s)), [], 'its home is a server on this machine: a public page can\'t reach it');
});

// Dec 27: in one run of a release "the page never got ready". The same happened with a page of 290 made-up files: Chrome's own brake on the network hangs.
test('the phone timing knows when he stands in a bundle too: the line that notes it is still written the way it looks for', () => {
  assert.equal(telling(readFileSync(new URL('../../src/strength/in3d.ts', import.meta.url), 'utf8')).split('window.stands??=[]').length, 2);
});

test('a hung network brake is told from a page that never opens', () => {
  const told = (events, wait = 20000) => {
    let now = 0;
    const t = traffic(() => now);
    for (const [method, requestId, more] of events) { now += 10; t.heard({ method: `Network.${method}`, params: { requestId, ...more } }); }
    now += wait;
    return t.frozen();
  };
  const ask = (id, url) => ['requestWillBeSent', id, { request: { url } }];
  const ours = ask(1, 'https://127.0.0.1:1/src/a.js'), theirs = ask(2, 'https://fonts.example/a.woff2'), got = (id) => ['loadingFinished', id];
  assert.equal(told([ours, theirs]), true, 'nothing comes in any more, from two hosts');
  assert.equal(told([ours, theirs], 9000), false, 'slow is not hung');
  assert.equal(told([ours, theirs, got(1), got(2)]), false, 'everything came, and the page still isn\'t ready: its own fault');
  assert.equal(told([ours, theirs, got(2)]), false, 'only a file of ours is missing: its own fault');
  assert.equal(told([ours, theirs, ask(3, 'https://127.0.0.1:1/b.js'), ['loadingFailed', 3, { errorText: 'net::ERR_ABORTED' }]]), false, 'a file was refused');
});

// Dec 29: these ran at night, red eight nights in a row with a real fault in them, and stopped nothing (ADR 0117).
test('what has to catch an old bug is proven before anything goes live, and nothing of ours waits for a night somebody reads', () => {
  const { faults, home } = shipJobs();
  assert.match(faults, /fixed\.m[jt]s --plants/, 'twelve old ride bugs, put back');
  assert.match(faults, /SCREENS: 1\n\s+run: .*test\/screens-today\.test\.[jt]s test\/screen-checks\.test\.[jt]s/, "today's screens, and faults put into them");
  assert.match(home, /--only 'two devices' --require/);
  const at = (f) => readFileSync(new URL(`../../.github/workflows/${f}`, import.meta.url), 'utf8');
  const nights = readdirSync(new URL('../../.github/workflows/', import.meta.url)).filter((f) => f.endsWith('.yml') && /^  schedule:/m.test(at(f)));
  assert.deepEqual(nights, ['icu-contract.yml'], 'the one that asks a service of somebody else whether it changed');
});

// Dec 30: one walk in seven took 230 s in place of 60 and still passed, until one ran into the gate's limit. Nothing said where the time went.
test('a walk that waited long for one answer says which', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const c = new Cdp();
  Object.assign(c, { next: 1, pending: new Map(), longest: new Map(), ws: { send() {} } });
  const answer = async (asked, ms) => { const said = c.send('Runtime.evaluate', { expression: asked }, 'a'); t.mock.timers.tick(ms); c.pending.get(c.next - 1).resolve({}); await said; };
  const page = { longest: () => c.longest.get('a') };
  await answer('workout()', 90000);
  assert.equal(waited(page), undefined, 'a slow machine is not worth a word');
  await answer('slow()', 171000);
  await answer('quick()', 20);
  assert.equal(waited(page), 'one answer took 171 s: Runtime.evaluate slow()');
  assert.equal(waited({ beside: page }), 'one answer took 171 s: Runtime.evaluate slow()', 'the other device counts too');
  assert.equal(waited({}), undefined);
});

// Dec 31, issue 277: a page measured in the machine's own letters, for the moment before ours came, was called a fault of the layout by chance
test('a page is measured in our own lettering, and lettering that never came is said by name', async () => {
  const c = new Cdp();
  let without = [];
  Object.assign(c, { next: 1, pending: new Map(), longest: new Map(), listeners: [], ws: { send(text) {
    const { id, method } = JSON.parse(text);
    queueMicrotask(() => c.pending.get(id).resolve(method === 'Runtime.evaluate' ? { result: { value: without } } : { browserContextId: 'b', targetId: 't', sessionId: 's' }));
  } } });
  const p = await c.page();
  await p.letters();
  without = ['700 16px Manrope'];
  await assert.rejects(p.letters(), /^Error: the lettering never came, so nothing was measured: 700 16px Manrope$/);
});

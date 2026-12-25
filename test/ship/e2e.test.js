// npm run e2e (tools/e2e/run.mjs): skips cleanly without Chrome, serves the
// repo the way Pages does (plus a made-up version.json), refuses paths
// outside the repo, and covers the core paths by name. The Chrome run itself
// happens in the deploy gate, the nightly and any session with Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { request } from 'node:http';
import { e2e, findChrome, serve, SCENARIOS } from '../../tools/e2e/run.mjs';

test('without Chrome the run is skipped with a clear line, not failed', async () => {
  assert.equal(findChrome({ CHROME: '' }), null);
  assert.equal(findChrome({ CHROME: '/no/such/chrome' }), null);
  assert.match((await e2e({ chrome: null })).skipped, /no Chrome found/);
  const out = execFileSync('node', ['tools/e2e/run.mjs'], { env: { ...process.env, CHROME: '' }, encoding: 'utf8' });
  assert.match(out, /^e2e skipped: no Chrome found/);
});

test('the gate runs the end-to-end check before anything goes live, on a push and on a PR, and a run that was skipped fails it (ADR 0049)', () => {
  assert.throws(() => execFileSync('node', ['tools/e2e/run.mjs', '--require'], { env: { ...process.env, CHROME: '' }, stdio: 'pipe' }), { status: 1 });
  const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const [, ship] = yml.split('\n  ship:');
  assert.match(ship, /npm run -s e2e -- --require/);
  // whichever workflow tests pull requests, wherever that job moves to
  const dir = new URL('../../.github/workflows/', import.meta.url);
  const onPr = readdirSync(dir).filter((f) => f.endsWith('.yml')).map((f) => [f, readFileSync(new URL(f, dir), 'utf8')]).filter(([, t]) => /^  pull_request:/m.test(t) && /npm test/.test(t));
  assert.ok(onPr.length, 'no workflow tests pull requests');
  for (const [f, t] of onPr) assert.match(t.split('\n  ship:')[0], /npm run -s e2e -- --require/, `${f} tests pull requests without the end-to-end check`);
  assert.ok(ship.indexOf('e2e.rc" 2>/dev/null)" = 0 ]') < ship.indexOf('name: Deploy\n'), 'the verdict is read before the deploy');
  const gate = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8').split('\n  test:')[1].split('\n  ship:')[0];
  assert.match(gate, /needs: \[unit, e2e\]/, 'the one check that has to pass waits for both');
  assert.match(gate, /needs\.unit\.result \}\}" = success \] && \[ "\$\{\{ needs\.e2e\.result \}\}" = success/, 'and passes only when both did');
});

const get = (url, path) => new Promise((resolve) => request(new URL(url), { path }, (res) => {
  let body = '';
  res.on('data', (d) => (body += d));
  res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
}).end());

test('the local server serves the page, modules, fixtures and a build stamp, and nothing outside the repo', async () => {
  const s = await serve();
  try {
    const page = await get(s.url, '/ride.html?mock=icu');
    assert.equal(page.status, 200);
    assert.match(page.body, /src="src\/mock\.js"/);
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
// on the build before the fix) and, in the nightly's laptop run, F-88 (no main gauge in Power and Heart rate).
test('the scenarios cover the core paths', () => {
  assert.deepEqual(SCENARIOS.map((s) => s.name), ['first run', 'demo ride', 'group ride sheet opens where it can be tapped', 'icu connect (mock)', 'icu refused (mock)', 'wrong key box (mock)', 'talk (mock)', 'voice check (mock)', 'open mic (mock)', 'coach asks first (mock)', 'newcomer sends feedback (mock)', 'a whole ride of feedback, one send (mock)', 'laps by voice (mock)', 'coach strip keeps every view clear (vo2, group)', 'coach strip keeps every view clear (steady, group)', 'coach strip keeps every view clear (vo2)', 'an open ride waits', 'stop, resume, done', 'ride bar, every view', 'the Lab, in Settings and on the ride', 'discard a saved ride', 'what the phone already holds', 'a ride on two devices', 'today page', 'front door', 'lifting from the laptop', 'the big screen', 'every moving figure: never back, never a jump, on a slow computer', 'no buttons while the microphone works, and back at once when it dies', 'a page that loads again in the middle of a lift goes on by itself', 'every lifting screen: a dozen words, nothing cut, lifts still new', 'every lifting screen: a dozen words, nothing cut, lifts they know', 'dinner game', 'a whole lift, closed midway', 'a whole ride, closed midway', 'hush the coach (mock)', 'a new version', 'a new version mid-ride, by voice', 'a new version mid-ride that fails', 'a new version mid-ride, no sensors', 'a new version in a practice ride, by tap', 'feedback sent from a pause', 'views wait for their sensor', 'from the live version, mid-ride']);
});

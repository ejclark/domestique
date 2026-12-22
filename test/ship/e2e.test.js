// npm run e2e (tools/e2e/run.mjs): skips cleanly without Chrome, serves the
// repo the way Pages does (plus a made-up version.json), refuses paths
// outside the repo, and covers the core paths by name. The Chrome run itself
// happens in the nightly workflow and from any session with Chrome.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { request } from 'node:http';
import { e2e, findChrome, serve, SCENARIOS } from '../../tools/e2e/run.mjs';

test('without Chrome the run is skipped with a clear line, not failed', async () => {
  assert.equal(findChrome({ CHROME: '' }), null);
  assert.equal(findChrome({ CHROME: '/no/such/chrome' }), null);
  assert.match((await e2e({ chrome: null })).skipped, /no Chrome found/);
  const out = execFileSync('node', ['tools/e2e/run.mjs'], { env: { ...process.env, CHROME: '' }, encoding: 'utf8' });
  assert.match(out, /^e2e skipped: no Chrome found/);
});

const get = (url, path) => new Promise((resolve) => request(new URL(url), { path }, (res) => {
  let body = '';
  res.on('data', (d) => (body += d));
  res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], body }));
}).end());

test('the local server serves the page, modules, fixtures and a build stamp, and nothing outside the repo', async () => {
  const s = await serve();
  try {
    const page = await get(s.url, '/?mock=icu');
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

test('the scenarios cover the core paths', () => {
  assert.deepEqual(SCENARIOS.map((s) => s.name), ['first run', 'demo ride', 'icu connect (mock)', 'icu refused (mock)', 'wrong key box (mock)', 'talk (mock)', 'voice check (mock)', 'open mic (mock)', 'coach asks first (mock)', 'laps by voice (mock)', 'coach strip keeps every view clear', 'an open ride waits', 'stop, resume, done', 'today page']);
});

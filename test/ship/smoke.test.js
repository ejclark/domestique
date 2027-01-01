/**
 * The post-deploy smoke check's parsing: which assets it checks, how it reads
 * the demo ride's verdict, and the ride clock the in-page smoke watches.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampedRefs, stampedImports, smokeVerdict, parseArgs } from '../../tools/smoke/check.mjs';
import { READY, otherPages, openPages } from '../../tools/smoke/pages.mjs';
import { findChrome, serve } from '../../tools/e2e/run.mjs';
import { clockSec } from '../../src/smoke.js';

const root = fileURLToPath(new URL('../..', import.meta.url));

test('F-89: every page the build ships is opened after a deploy: a new page needs its READY line, and a dropped one loses it', () => {
  const build = readFileSync(join(root, '.github/workflows/build-site.sh'), 'utf8');
  const shipped = [...new Set(build.match(/\b[a-z-]+\.html\b/g))].concat('index.html').filter((f, i, all) => all.indexOf(f) === i && f !== 'ride.html' && existsSync(join(root, f)));
  assert.deepEqual(otherPages(root), shipped.sort(), 'a page in the repo is not shipped, or the other way round');
  assert.deepEqual(Object.keys(READY).sort(), otherPages(root));
});

test('the page check passes the real pages and fails one that never draws, raises an error, hangs, or is from another build', { skip: findChrome() ? false : 'no Chrome on this machine' }, async () => {
  const site = await serve(root);
  try {
    const said = await openPages(site.url, otherPages(root), { chrome: findChrome(), retryMs: 0, ms: 15000 });
    assert.deepEqual(said, Object.fromEntries(otherPages(root).map((p) => [p, 'pass'])));
  } finally {
    site.close();
  }
  const broken = mkdtempSync(join(tmpdir(), 'domestique-broken-'));
  writeFileSync(join(broken, 'today.html'), '<main id="today"></main><script type="module" src="gone.js"></script>');
  writeFileSync(join(broken, 'pulse.html'), '<b id="cadence-real">77 rpm</b><script>throw new Error("broke on open")</script>');
  writeFileSync(join(broken, 'strength.html'), '<script>for (;;) {}</script>');
  writeFileSync(join(broken, 'devices.html'), '<link href="theme.css?v=0ld0000"><div id="devices"><i></i></div>');
  const bad = await serve(broken);
  try {
    const opt = { chrome: findChrome(), retryMs: 0, sha7: 'abc1234' };
    const [slow, quick] = await Promise.all([openPages(bad.url, ['today.html', 'strength.html'], { ...opt, ms: 2000 }), openPages(bad.url, ['pulse.html', 'devices.html'], { ...opt, ms: 15000 })]);
    assert.match(slow['today.html'], /^fail: .*draw itself/);
    assert.match(slow['strength.html'], /^fail: .*draw itself/);
    assert.match(quick['pulse.html'], /^fail: page error: Error: broke on open/);
    assert.match(quick['devices.html'], /^fail: the page is not build abc1234/);
  } finally {
    bad.close();
    rmSync(broken, { recursive: true, force: true });
  }
});

test('stampedRefs finds local stamped sheets and scripts, not external links', () => {
  const html = '<link href="theme.css?v=abc1234"><script src="src/app.js?v=abc1234"></script><a href="https://x.io/a.css?v=1">';
  assert.deepEqual(stampedRefs(html), [
    { path: 'theme.css', v: 'abc1234' },
    { path: 'src/app.js', v: 'abc1234' },
  ]);
});

test('stampedImports finds stamped relative module imports', () => {
  const js = "import { a } from './a-b.js?v=abc1234';\nimport x from 'node:fs';";
  assert.deepEqual(stampedImports(js), [{ path: 'a-b.js', v: 'abc1234' }]);
});

test('smokeVerdict reads <html data-smoke>, or null when the page never set it', () => {
  assert.equal(smokeVerdict('<html lang="en" data-theme="night" data-smoke="pass"><body>'), 'pass');
  assert.equal(smokeVerdict('<html data-smoke="fail: live timed out">'), 'fail: live timed out');
  assert.equal(smokeVerdict('<html lang="en"><body data-smoke="pass">'), null);
});

test('parseArgs takes values and bare flags', () => {
  assert.deepEqual(parseArgs(['--url', 'u', '--no-browser', '--sha', 's']), { url: 'u', 'no-browser': true, sha: 's' });
});

test('clockSec reads the ride clock', () => {
  assert.equal(clockSec('0:06'), 6);
  assert.equal(clockSec('1:02:03'), 3723);
  assert.equal(clockSec('--'), 0);
});

test('ride.html loads the smoke module after the app, so it hears the boot', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  const app = html.indexOf('src="src/app.js"');
  const smoke = html.indexOf('src="src/smoke.js"');
  assert.ok(app > 0 && smoke > app);
});

/**
 * The post-deploy smoke check's parsing: which assets it checks, how it reads
 * the demo ride's verdict, and the ride clock the in-page smoke watches.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stampedRefs, stampedImports, smokeVerdict, parseArgs } from '../../tools/smoke/check.mjs';
import { clockSec } from '../../src/smoke.js';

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

test('index.html loads the smoke module after the app, so it hears the boot', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const app = html.indexOf('src="src/app.js"');
  const smoke = html.indexOf('src="src/smoke.js"');
  assert.ok(app > 0 && smoke > app);
});

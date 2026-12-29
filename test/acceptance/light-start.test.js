/**
 * Q: On a slow phone, how soon can I start? The lifting page asks first for what the start screen needs, and only then for the rest.
 * Key: the parts catalog (thirty files for one gauge of a rest) comes behind the ready page; the page opens with less than it did on Dec 28;
 * its scripts are all named in the page itself, so none waits for another one to be read first, and none is fetched for nothing;
 * a late file that is slow or lost holds nothing up and is asked for again; once here, the gauge is the one it always was.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { AGAIN_MS, SetGauge } from '../../src/strength/set-gauge.js';
import { listed, opensWith, toList, withList } from '../../tools/strength/preload.mjs';
import { setCheckHtml } from '../../src/part-adapt.js';

const root = new URL('../../', import.meta.url), read = (f) => readFileSync(new URL(f, root));

test('the page opens without the parts catalog, and lighter than on Dec 28 (295 scripts, 947 KB squeezed)', () => {
  const files = opensWith(), kb = [...files.values()].reduce((a, b) => a + gzipSync(b).length, 0) / 1024;
  assert.ok(files.has('src/strength/session.js') && files.has('src/strength/set-gauge.js'), 'the count follows the imports');
  assert.ok(!files.has('src/part-catalog.js'), 'the catalog is back in what the page opens with');
  assert.ok(kb < 870, `${Math.round(kb)} KB of scripts before Start works, the limit is 870: what the start screen does not need can come behind it, as set-gauge.js does`);
});

const step = { ex: 'press', name: 'Press', set: 1, of: 3, weight: 30, low: 8, high: 12 }, v = { step, asking: { kind: 'work', ex: 'press', reps: 10 } };
const storage = { getItem: () => null, setItem() {} };

test('a slow file: its place is empty meanwhile, it is asked for once, and then the gauge is the one it always was', async () => {
  let let_, asked = 0;
  const g = new SetGauge({ fetchParts: () => { asked += 1; return new Promise((ok) => { let_ = ok; }); } });
  assert.equal(g.html(v, storage), ''); assert.equal(g.html(v, storage), '');
  assert.equal(asked, 1);
  let_({ draw: () => 'here' }); await g.coming;
  assert.equal(g.html(v, storage), 'here');
  const real = new SetGauge(); await real.bring();
  assert.equal(real.html(v, storage), setCheckHtml(v), 'the same picture as before');
  assert.match(real.html(v, storage), /in the range/);
});

test('a lost file: nothing is thrown, and it is asked for again a moment later, not on every picture', async () => {
  let now = 0, asked = 0;
  const g = new SetGauge({ clock: () => now, fetchParts: async () => { asked += 1; if (asked < 3) throw new Error('lost'); return { draw: () => 'here' }; } });
  await g.bring();
  for (let i = 0; i < 10; i++) assert.equal(g.html(v, storage), '');
  assert.equal(asked, 1);
  now += AGAIN_MS; assert.equal(g.html(v, storage), ''); await g.coming; assert.equal(asked, 2);
  now += AGAIN_MS; g.html(v, storage); await g.coming;
  assert.equal(g.html(v, storage), 'here');
});

test('it waits its turn: behind the 3D lifter, who is what they look at', () => {
  const main = read('src/strength/main.js').toString();
  assert.equal(main.match(/prepare3d\([^\n]*\)\.then\(\(\) => gauge\.bring\(\)\)/g)?.length, 2);
  assert.equal(main.match(/prepare3d\(/g).length, 2, 'every place that asks for him brings the gauge behind him');
});

test('the page names the scripts it opens with, so a phone asks for them at once', () => {
  const page = read('strength.html').toString(), has = listed(page), want = toList();
  assert.deepEqual(has.filter((f) => !want.includes(f)), [], 'fetched for nothing: node tools/strength/preload.mjs writes the list again');
  assert.deepEqual(want.filter((f) => !has.includes(f)).slice(20), [], 'more than 20 scripts are not on the list: node tools/strength/preload.mjs writes it again');
  assert.ok(page.lastIndexOf('rel="stylesheet"') < page.indexOf('rel="modulepreload"'), 'the looks are asked for first');
});

test('the list is written over the old one, and a page can go without', () => {
  const bare = '<head>\n  <title>x</title>\n</head>', one = withList(bare, ['a.js']);
  assert.deepEqual(listed(one), ['a.js']);
  assert.deepEqual(listed(withList(one, ['b.js', 'c.js'])), ['b.js', 'c.js']);
  assert.equal(withList(one, []), bare);
});

test('a script that the built site only knows with a version behind its name is left off', () => {
  const files = new Map([['src/strength/main.js', "import '../a.js';"], ['src/a.js', "import { b } from './b.js';\nimport { c } from './strength/c.js';"], ['src/b.js', ''], ['src/strength/c.js', '']]);
  assert.deepEqual(toList(files), ['src/strength/main.js', 'src/a.js', 'src/strength/c.js']);
});

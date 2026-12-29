/**
 * Q: On a slow phone, how soon can I start? The lifting page asks first for what the start screen needs, and only then for the rest.
 * Key: the parts catalog (thirty files for one gauge of a rest) comes behind the ready page; the page opens with less than it did on Dec 28;
 * a late file that is slow or lost holds nothing up and is asked for again; once here, the gauge is the one it always was.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { posix } from 'node:path';
import { gzipSync } from 'node:zlib';
import { AGAIN_MS, SetGauge } from '../../src/strength/set-gauge.js';
import { setCheckHtml } from '../../src/part-adapt.js';

const root = new URL('../../', import.meta.url), read = (f) => readFileSync(new URL(f, root));
const imports = (src) => [...src.matchAll(/(?:^|\n|;|\})\s*(?:import|export)\s*(?:[^'"()]*?from\s*)?['"](\.[^'"]+)['"]/g)].map((m) => m[1]);
/** Every script the page has to have before it is ready: what main.js names, and what those name. */
function opensWith(first = 'src/strength/main.js') {
  const files = new Map(), left = [first];
  for (let f = left.pop(); f; f = left.pop()) {
    if (files.has(f) || !existsSync(new URL(f, root))) continue;
    const b = read(f);
    files.set(f, gzipSync(b).length);
    left.push(...imports(b.toString()).map((i) => posix.normalize(posix.join(posix.dirname(f), i))));
  }
  return files;
}

test('the page opens without the parts catalog, and lighter than on Dec 28 (295 scripts, 947 KB squeezed)', () => {
  const files = opensWith(), kb = [...files.values()].reduce((a, b) => a + b, 0) / 1024;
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

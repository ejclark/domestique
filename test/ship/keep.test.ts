/** A page that was open before a release can still ask for its own pieces after it (tools/weight/keep.mts, docs/adr/0131). */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { keep } from '../../tools/weight/keep.mts';
import { hashOf, list } from '../../tools/weight/list.mts';

const dirs = [], DAY = 86400000; after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));
/** A built release, listed as build-site.sh does it. */
const built = (version, files) => { const d = mkdtempSync(join(tmpdir(), 'keep-')); dirs.push(d); for (const [f, t] of Object.entries<string>(files)) { mkdirSync(dirname(join(d, f)), { recursive: true }); writeFileSync(join(d, f), t); } list(d, version); return d; };
const from = (d) => async (f) => (d && existsSync(join(d, f)) ? readFileSync(join(d, f)) : null), text = (d, f) => readFileSync(join(d, f), 'utf8');
const A = { 'ride.html': 'a', 'b/c-1.js': 'one', 'b/c-same.js': 'same', 'src/man.bin': 'old man' }, B = { 'ride.html': 'b', 'b/c-2.js': 'two', 'b/c-same.js': 'same', 'src/man.bin': 'new man' };

test('a lesson or the 3D man asked for after a release is still there, and nothing kept is on the new release\'s own list', async () => {
  const a = built('a', A), b = built('b', B), old = `b/is/${hashOf(Buffer.from('old man'))}.bin`;
  assert.deepEqual((await keep(b, from(a), [], 0)).sort(), ['b/c-1.js', old].sort()); assert.equal(text(b, 'b/c-1.js'), 'one'); assert.equal(text(b, old), 'old man'); assert.equal(text(b, 'src/man.bin'), 'new man');
  assert.equal(JSON.parse(text(b, 'files.json')).files['b/c-1.js'], undefined);
});
test('it stays for three days over any number of releases, then goes; one that comes back is the release\'s own again', async () => {
  const a = built('a', A), b = built('b', B), c = built('c', B), d = built('d', B), back = built('a', A);
  await keep(b, from(a), [], 0); await keep(c, from(b), [], 2 * DAY); assert.equal(text(c, 'b/c-1.js'), 'one'); await keep(d, from(c), [], 4 * DAY); assert.equal(existsSync(join(d, 'b/c-1.js')), false);
  assert.deepEqual((await keep(back, from(b), [], DAY)).sort(), ['b/c-2.js', `b/is/${hashOf(Buffer.from('new man'))}.bin`].sort()); assert.equal(text(back, 'b/c-1.js'), 'one');
});
test('the live site has no list, is down, or sends half a file: the release goes out all the same, without it', async () => {
  const b = built('b', B); assert.deepEqual(await keep(b, from(null)), []);
  const a = built('a', A); writeFileSync(join(a, 'b/c-1.js'), 'on'); assert.deepEqual((await keep(b, from(a), [], 0)), [`b/is/${hashOf(Buffer.from('old man'))}.bin`]); assert.equal(existsSync(join(b, 'b/c-1.js')), false);
});
test('only our own kind of name is written, whatever the live list says', async () => {
  const b = built('b', B), evil = { 'files.json': JSON.stringify({ files: { 'b/../../x.js': hashOf(Buffer.from('x')), 'b/deep/x.js': hashOf(Buffer.from('x')) } }) };
  assert.deepEqual(await keep(b, async (f) => (f === 'kept.json' ? null : Buffer.from(evil[f] ?? 'x'))), []);
});
test('from a live site that was never bundled: its scripts as they were, under their own names, for the page that is still open', async () => {
  const old = built('old', { 'ride.html': 'o', 'src/app.js': 'app', 'src/deep/lift.js': 'lift' }); rmSync(join(old, 'files.json')); const a = built('a', A), b = built('b', B);
  assert.deepEqual((await keep(a, from(old), ['src/app.js', 'src/deep/lift.js', 'src/new.js'], 0)).sort(), ['src/app.js', 'src/deep/lift.js']); assert.equal(text(a, 'src/deep/lift.js'), 'lift');
  assert.ok((await keep(b, from(a), [], DAY)).includes('src/app.js'), 'through the next release too');
});
test('back to a commit from before the bundler: the pieces of the bundled one stay for the page that is open', async () => {
  const a = built('a', A), old = built('old', { 'ride.html': 'o', 'src/app.js': 'app', 'src/man.bin': 'old man' }); rmSync(join(old, 'files.json'));
  assert.deepEqual((await keep(old, from(a), [], 0)).sort(), ['b/c-1.js', 'b/c-same.js']); assert.equal(text(old, 'b/c-1.js'), 'one');
});

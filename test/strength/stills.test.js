/** "Is it the same man everywhere?" The start page's cards and the body page show the 3D lifter standing still (src/strength/stills.js), each picture showing what he really does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { MOVED as ALL } from '../../src/strength/in3d.js';
import { EXERCISES } from '../../src/strength/library.js';
import { moveFor } from '../../src/strength/technique.js';
import { frame, framed, hasStill, stillPic, stillUrl } from '../../src/strength/stills.js';
import { stale } from '../../tools/lifter3d/stills.mjs';

const FILMING = ['pull-up', 'chin-up']; // their clips are being made
const MOVED = ALL.filter((id) => !FILMING.includes(id)), done = (l) => l.filter((id) => !FILMING.includes(id));
const DIR = new URL('../../src/lifter3d/stills/', import.meta.url), BARE = new URL('bare/', DIR);

test('every lift has its picture, none left over, and each shows the pose and the side he has in a set today (else: node tools/lifter3d/stills.mjs)', async () => {
  assert.deepEqual(done(await stale()), []); assert.deepEqual(done(await stale('bare')), [], 'and with nothing on top: --outfit bare');
  assert.deepEqual(readdirSync(BARE).filter((f) => f.endsWith('.webp')).sort(), MOVED.map((id) => `${id}-far.webp`).sort());
  assert.deepEqual(readdirSync(DIR).filter((f) => f.endsWith('.webp')).sort(), MOVED.map((id) => `${id}-far.webp`).sort());
  assert.ok(done(Object.keys(EXERCISES)).every(hasStill));
  assert.deepEqual(readdirSync(new URL('big/', DIR)).sort(), MOVED.map((id) => `${id}-far.webp`).sort(), 'and once more with all its dots, for a large screen');
});

test('they stay light: 20 KB a picture at most, a page of eight lifts under 100 KB, and they come only as he scrolls to them', () => {
  const sizes = MOVED.map((id) => statSync(new URL(`${id}-far.webp`, DIR)).size).sort((a, b) => b - a);
  assert.ok(sizes[0] < 20_000);
  assert.ok(sizes.slice(0, 8).reduce((a, b) => a + b, 0) < 100_000, 'even the eight heaviest');
  const big = MOVED.map((id) => statSync(new URL(`big/${id}-far.webp`, DIR)).size).sort((x, y) => y - x);
  assert.ok(big.slice(0, 8).reduce((x, y) => x + y, 0) < 260_000, 'the large ones, which only the finish page on a large screen asks for');
  assert.match(stillPic(moveFor('rdl')), /loading="lazy"/);
  assert.match(stillPic(moveFor('rdl')), /width="480" height="480"/, 'its room is kept, so nothing jumps when it comes');
});

test('a picture names its lift: when it never comes, or a lift has none, an empty frame says which lift it is, and no drawing', () => {
  assert.match(stillPic(moveFor('row')), /row-far\.webp" data-lift="row"/);
  assert.match(stillUrl('row'), /src\/lifter3d\/stills\/row-far\.webp$/);
  for (const html of [stillPic({ ...moveFor('row'), id: 'none' }), frame(moveFor('row'))]) { assert.match(html, /<span>One-arm dumbbell row<\/span>/); assert.doesNotMatch(html, /<svg/); }
  let lost = null; framed({ addEventListener: (_, f) => { lost = f; } }); const n = { classList: { contains: () => true }, dataset: { lift: 'rdl' } }; lost({ target: n }); assert.match(n.outerHTML, /Romanian deadlift/);
  for (const f of ['strength/technique-ui.js', 'today/main.js']) assert.match(readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8'), /framed\(document\)/, f);
});

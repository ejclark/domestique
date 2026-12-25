/** The gym round the 3D lifter: the bench is a machine that could really stand in each notch, and the dumbbells are the size they weigh. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BENCH, BACK_NOTCHES, SEAT_NOTCHES, pads } from '../../src/lifter3d/bench.js';
import { prop, rungs, bellSize, platesFor, PLATES, HANDLE } from '../../src/lifter3d/gear.js';
import { LOOKS, LOOK } from '../../src/lifter3d/looks.js';
import { sub, len } from '../../src/lifter3d/maths.js';
import { frames, options } from '../../tools/lifter3d/film.mjs';

test('each prop under the bench keeps its length and stands on its own rung in every notch, between the feet', () => {
  for (const [name, list] of [['back', BACK_NOTCHES], ['seat', SEAT_NOTCHES]]) {
    const all = list.map((d) => prop(name, pads(name === 'back' ? { incline: d } : { seat: d })[name])), long = len(sub(all[0].foot, all[0].top));
    for (const p of all) { assert.ok(Math.abs(len(sub(p.foot, p.top)) - long) < 1e-3, `${name} prop changes length`); assert.ok(p.foot[0] > -0.3 && p.foot[0] < 0.84 && p.top[1] > p.foot[1] + 0.04, `${name} prop off the frame`); }
    const x = rungs(name).map((r) => r[0]).sort((a, b) => a - b); for (let i = 1; i < x.length; i++) assert.ok(x[i] - x[i - 1] > 0.012, `${name} rungs ${x[i] - x[i - 1]} m apart: no room for a pin`);
  }
});
test('the bench keeps to the published size', () => { assert.ok(Math.abs(BENCH.back + BENCH.seat + BENCH.gap - BENCH.long) < 0.02); assert.ok(BENCH.top > 0.42 && BENCH.top < 0.44); });
test('a dumbbell grows with its weight, and the head clears the hand', () => {
  let was = { r: 0, half: 0 }; for (const lb of [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]) { const s = bellSize(lb); assert.ok(s.r > was.r && s.half >= was.half, `${lb} lb`); assert.ok(s.half - HANDLE.clear > 0.04 && s.r > HANDLE.r * 2); was = s; }
  assert.ok(Math.abs(bellSize(25).half * 2 - 13 * 0.0254) < 1e-6);
});
test('the dialed kind is bulkier at the same weight, and takes one more plate as it gets heavier', () => {
  assert.deepEqual([5, 15, 25, 52.5].map(platesFor), [1, 2, 3, 7]); const wide = (lb) => HANDLE.clear + platesFor(lb) * PLATES.each;
  assert.ok(PLATES.wide / 2 > bellSize(25).r * 1.4); assert.ok(Math.abs(wide(52.5) * 2 - 0.43) < 0.005, 'its published length');
});
test('every look has all its parts, on a dark base, and none changes the green', () => {
  assert.ok(LOOKS[LOOK]); const light = (c) => Math.max(c >> 16, (c >> 8) & 255, c & 255);
  for (const [n, l] of Object.entries(LOOKS)) { for (const k of ['back', 'floor', 'key', 'rims', 'sky', 'room', 'gear']) assert.ok(l[k], `${n} ${k}`); assert.ok(light(l.back.edge) < 0x30 && light(l.back.mid) < 0x70, `${n} is not dark`); assert.ok(!l.body?.work && !l.body?.red); }
});
test('no maker is named in the gym', () => { for (const f of ['gear', 'looks', 'light', 'shapes', 'bench']) assert.doesNotMatch(readFileSync(new URL(`../../src/lifter3d/${f}.js`, import.meta.url), 'utf8'), /nighthawk|bowflex|rogue|repfitness|selecttech/i); });
test('the film tool draws a frame that comes back only once', () => {
  const f = frames(0, 2, 30, 0.5); assert.equal(f.n, 60); assert.equal(f.draw.length, 15); assert.equal(f.uses[20], 5); assert.equal(frames(0, 2, 30).draw.length, 60);
  assert.deepEqual(options(['a.mp4', '--draft', 'p', '--loop', '4.3']), { rest: ['a.mp4', 'p'], flags: { draft: true, loop: 4.3 } });
});

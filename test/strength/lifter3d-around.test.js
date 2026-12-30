/** Looking at him from any side: a word and a hand do the same thing, the place holds until "back", and what is drawn beside him answers one question at a time and is never on his arm. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeAround, placeOf, short, closeTo, PACE } from '../../src/lifter3d/around.js';
import { makeHand } from '../../src/lifter3d/drawn.js';
import { SPOTS, facingOf } from '../../src/lifter3d/spots.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { readBody } from '../../tools/lifter3d/body.mjs';

const HOME = { round: 38, up: 5 }, FRONT = 90, run = (a, ms, by = 16) => { let v = null; for (let t = 0; t < ms; t += by) v = a.at('x', by); return v; };

test('"side" goes round to his side and stays there, "back" gives the camera its own place again', () => {
  const a = makeAround(); assert.equal(a.at('x', 16), null, 'nobody asked: the camera is its own');
  assert.equal(a.turn('x', 'side', HOME, FRONT), 'side'); const v = run(a, 1000 * PACE.go + 100);
  assert.ok(Math.abs(short(v.round, 0)) < 0.1 && v.up === 3 && v.go === 1, JSON.stringify(v)); assert.equal(a.now('x'), 'side');
  assert.ok(run(a, 60000).go === 1, 'a minute later it is still there'); assert.equal(a.at('y', 16), null, 'and another lift never heard of it');
  assert.equal(a.turn('x', 'home', HOME, FRONT), null); assert.equal(run(a, 1000 * PACE.go + 100), null); assert.equal(a.now('x'), null);
});
test('the camera never jumps: not when it is asked twice, nor halfway there', () => {
  const a = makeAround(); let was = null; const step = (n) => { for (let i = 0; i < n; i++) { const v = a.at('x', 16); if (was && v) assert.ok(Math.abs(short(was.round, v.round)) < 9 && Math.abs(v.near - was.near) < 0.1 && Math.abs(v.go - was.go) < 0.05, JSON.stringify([was, v])); was = v; } };
  a.turn('x', 'side', HOME, FRONT); step(20); a.turn('x', 'behind', HOME, FRONT); step(20); a.turn('x', 'closer', HOME, FRONT); step(100); a.turn('x', 'front', HOME, FRONT); step(100); assert.equal(was.near, 1, 'closer stays closer from another side');
});
test('his side is the one the lift already leans to, square to him; front looks him in the face', async () => {
  const lifts = await loadLifts(), body = await readBody();
  const at = (id, name) => { const s = perform(lifts[id], body).by(0), v = placeOf(name, SPOTS[id].main, facingOf(s).front); return Math.round(((v.round % 360) + 360) % 360); }, close = (a, b) => Math.abs(short(a, b)) <= 6;
  assert.ok(close(at('split-squat', 'side'), 0) && close(at('split-squat', 'front'), 90)); assert.ok(close(at('row', 'side'), 0) && close(at('row', 'front'), 270), 'he rows facing the other way: his working arm is still the near one');
});
test('a hand turns him as it moves, never under the floor nor over the top, and as far as it went', () => {
  const a = makeAround(); a.drag('x', [0.5, 0], HOME); const v = run(a, 800); assert.ok(v.round > HOME.round + 70 && v.go === 1); for (let i = 0; i < 9; i++) a.drag('x', [0, 1], HOME); assert.ok(run(a, 800).up <= 84); for (let i = 0; i < 9; i++) a.drag('x', [0, -1], HOME); assert.ok(run(a, 800).up >= 2); assert.equal(a.now('x'), 'hand');
});
test('closer and away undo each other, and away from the first place gives the camera back', () => {
  const a = makeAround(); a.turn('x', 'closer', HOME, FRONT); assert.equal(run(a, 1200).near, 1); a.turn('x', 'closer', HOME, FRONT); a.turn('x', 'closer', HOME, FRONT); assert.equal(run(a, 1200).near, 2); a.turn('x', 'away', HOME, FRONT); a.turn('x', 'away', HOME, FRONT); run(a, 1200); assert.equal(a.now('x'), null);
});

const splitSquat = async () => { const lifts = await loadLifts(), body = await readBody(), show = perform(lifts['split-squat'], body); return { o: { at: (name, k) => { const [side, joint] = name.split('.'), j = show.by(k).joints; return joint ? j[side][joint] : j[side]; } } }; };
test('with less motion he is shown from one side and then the other, and each side has its own mark at once', async () => {
  const { o } = await splitSquat(), hand = makeHand('split-squat', o), still = (front) => hand.at({ k: 1, back: false, by: 1000, front }), said = []; for (const front of [false, false, true, true, false, false]) said.push(still(front).say?.text);
  assert.deepEqual(said.map((x) => x === 'feet under hips'), [false, false, true, true, false, false]);
});
test('closer shows what the lift is about', () => {
  const j = (y) => ({ shoulder: [0, 1.4, 0], elbow: [0, 1.1, 0], hip: [0, 0.9, 0], knee: [0, 0.5, 0], ankle: [y, 0.1, 0] }), s = { joints: { hips: [0, 0.9, 0], L: j(0), R: j(1) }, grip: { L: { at: [0, 0.8, 0] }, R: { at: [0, 0.8, 0] } } };
  assert.ok(Math.max(...closeTo('split-squat', [s]).map((p) => p[1])) < 0.7); assert.ok(Math.min(...closeTo('row', [s], 'R').map((p) => p[1])) > 0.6);
});
test('while he learns a lift the camera stands where its technique sheet says it is judged, unless it does already', async () => {
  const { OPENS, PLAIN } = await import('../../src/lifter3d/spots.js'), { SHEETS } = await import('../../src/strength/technique-sheets/index.js'), lifts = await loadLifts(), body = await readBody();
  for (const id of Object.keys(lifts)) {
    const main = (SPOTS[id] ?? PLAIN).main, view = SHEETS[id]?.views?.main?.view; if (!['side', 'front'].includes(view)) { assert.equal(OPENS[id], undefined, id); continue; }
    const off = Math.abs(short(main.round, placeOf(view, main, facingOf(perform(lifts[id], body).by(0)).front).round));
    if (['db-bench', 'incline-press', 'rear-delt-fly', 'bodyweight-squat'].includes(id)) assert.equal(OPENS[id], undefined, `${id}: from where he sees it best, his own rule`); else assert.equal(OPENS[id], off > 25 ? view : undefined, `${id}: ${off.toFixed(0)} degrees off its ${view}`);
  }
});
test('from square beside him the picture can be read as a ruler: what is level in the room is level in the picture, within a centimetre', async () => {
  const { lensAt, LENS } = await import('../../src/lifter3d/around.js'), { camera } = await import('../../src/lifter3d/swing.js');
  assert.equal(Math.round(lensAt(0, 3, 90)), LENS.side); assert.equal(Math.round(lensAt(180, 3, 90)), LENS.side); assert.equal(Math.round(lensAt(38, 5, 90)), LENS.usual); assert.equal(Math.round(lensAt(90, 8, 90)), LENS.usual); assert.equal(Math.round(lensAt(0, 78, 90)), LENS.usual);
  const off = (fov) => { const c = camera({ at: [0.45, 0.6, 0], round: 0, up: 3, tall: 1.6, fov }), across = (p) => (p[0] - 0.45) * (c.from[2] / (c.from[2] - p[2])); return Math.abs(across([0.76, 0.3, 0.4]) - across([0.76, 0.45, -0.02])); }; // the weight's own plane, and his other hand's
  assert.ok(off(LENS.side) < 0.0125, `${off(LENS.side)}`); assert.ok(off(LENS.usual) > 0.035, 'and the usual lens moves the one past the other');
});
test('"elbow level with your back" is true: at the top the point of the elbow of a man who holds his chest still is as high as his back beside it, within a centimeter', async () => {
  const { skinOf } = await import('../../src/lifter3d/lifts/skin.js'), lifts = await loadLifts(), body = await readBody(), show = perform(lifts.row, body), top = show.by(1), { elbow, shoulder } = top.joints.R;
  const beside = (l) => l.filter((p) => p[0] > elbow[0] - 0.03 && p[0] < elbow[0] - 0.01), high = (l) => Math.max(...l.map((p) => p[1])), tip = high(beside(skinOf(body, /arm|elbow|cap/, { every: 1 }).at(top)).filter((p) => p[2] > 0.3)), back = high(beside(skinOf(body, /spine|pelvis/, { every: 1 }).at(top)));
  assert.ok(Math.abs(tip - back) < 0.01, `${tip - back}`); const chest = (k) => show.by(k).joints; assert.ok(Math.abs(chest(1).neck[1] - chest(0).neck[1]) < 0.015 && Math.abs(chest(1).hips[1] - chest(0).hips[1]) < 0.005, 'the body stays where it is'); assert.ok(Math.abs(shoulder[1] - elbow[1]) < 0.03, 'the upper arm is level with the floor');
});
test('on the way round to his front the picture never jumps: what is drawn there needs other room, and it comes bit by bit', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL('../../src/lifter3d/live.js', import.meta.url), 'utf8');
  assert.match(src, /between\(from\(false\), from\(true\), toFront\)/); assert.doesNotMatch(src, /keptOf\(id, l, isFront/);
});

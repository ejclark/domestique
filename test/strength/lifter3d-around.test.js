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

test('the weight draws its own path: broad on the pull, thin on the way down, all of it there by the second rep, and never on his arm', async () => {
  const lifts = await loadLifts(), body = await readBody(), show = perform(lifts.row, body), hand = makeHand('row', { pen: (k) => show.by(k).grip.R.at, good: (k) => show.by(k) });
  const rep = (from, to, back) => { let v; for (let i = 0; i <= 30; i++) v = hand.at({ k: from + ((to - from) * i) / 30, back, by: 33 }); return v.strokes; }, long = (s) => s.pts.slice(1).reduce((a, p, i) => a + Math.hypot(...p.map((v, j) => v - s.pts[i][j])), 0), most = (s) => Math.max(...Array.from({ length: 21 }, (_, i) => s.wide(i / 20)));
  const pull = rep(0, 1, false); assert.ok(Math.abs(long(pull[0]) - 0.45) < 0.06, 'as long as the way of the weight'); const down = rep(1, 0, true), thin = down.at(-1); assert.ok(most(pull[0]) > 2 * most(thin) && Math.abs(long(thin) - long(pull[0])) < 0.05);
  const again = rep(0, 0.3, false); assert.ok(Math.abs(long(again[0]) - 0.45) < 0.06, 'the whole way is there while he is at the start of the next one'); assert.ok(again[0].ink(0.1) > again[0].ink(0.9), 'and the part he has just pulled is the fresh one');
  for (const s of again) for (const p of s.pts) for (const k of [0, 0.5, 1]) { const { elbow, wrist } = show.by(k).joints.R; assert.ok(p[2] < Math.min(elbow[2], wrist[2]) - 0.06, 'it stands behind the arm, on the far side of it'); }
});
test('the split squat: the length of the step while he stands, then the room under the knee, one at a time', async () => {
  const lifts = await loadLifts(), body = await readBody(), show = perform(lifts['split-squat'], body), hand = makeHand('split-squat', { pen: () => [0, 0, 0], good: (k) => show.by(k) });
  let v; for (let i = 0; i < 60; i++) v = hand.at({ k: 0, back: false, by: 33 }); assert.match(v.say.text, /leg/); const [a, b] = [v.strokes[0].pts[0], v.strokes[0].pts.at(-1)], { hip, ankle } = show.by(0).joints.L, leg = show.by(0).joints.hips[1]; assert.ok(Math.abs(Math.abs(a[0] - b[0]) / leg - 1) < 0.15, `the step is about a leg: ${Math.abs(a[0] - b[0]).toFixed(2)} of ${leg.toFixed(2)}, ${hip[1] - ankle[1]}`);
  for (const [k, back] of [[0.5, false], [1, false], [0.5, true], [0, true], [0.2, false], [1, false], [1, false], [1, false], [1, false]]) v = hand.at({ k, back, by: 60 }); assert.match(v.say.text, /knee/); for (const s of v.strokes) for (const p of s.pts) assert.ok(p[1] < show.by(1).joints.R.knee[1] - 0.05, 'under the knee, not on it');
  for (let i = 0; i < 40; i++) v = hand.at({ k: 0.2, back: true, by: 33, on: false }); assert.deepEqual(v, { strokes: [], say: null }, 'wiped');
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
test('the pace line (a try, off by itself): broad where the weight goes slowly, thin where it goes fast, one swell at each end and as much chalk as before', async () => {
  const { widths } = await import('../../src/lifter3d/drawn.js'), w = widths((k) => 0.05 + 0.6 * Math.sin(Math.PI * k)), turns = w.filter((x, i) => i && i < 40 && Math.sign(w[i + 1] - x) * Math.sign(x - w[i - 1]) < 0).length;
  assert.ok(w[0] > 1.8 * w[20] && w[40] > 1.8 * w[20]); assert.equal(turns, 1); assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) / 41 - 0.03) < 1e-9);
});
test('from square beside him the picture can be read as a ruler: what is level in the room is level in the picture, within a centimetre', async () => {
  const { lensAt, LENS } = await import('../../src/lifter3d/around.js'), { camera } = await import('../../src/lifter3d/swing.js');
  assert.equal(Math.round(lensAt(0, 3, 90)), LENS.side); assert.equal(Math.round(lensAt(180, 3, 90)), LENS.side); assert.equal(Math.round(lensAt(38, 5, 90)), LENS.usual); assert.equal(Math.round(lensAt(90, 8, 90)), LENS.usual); assert.equal(Math.round(lensAt(0, 78, 90)), LENS.usual);
  const off = (fov) => { const c = camera({ at: [0.45, 0.6, 0], round: 0, up: 3, tall: 1.6, fov }), across = (p) => (p[0] - 0.45) * (c.from[2] / (c.from[2] - p[2])); return Math.abs(across([0.76, 0.3, 0.4]) - across([0.76, 0.45, -0.02])); }; // the weight's own plane, and his other hand's
  assert.ok(off(LENS.side) < 0.0125, `${off(LENS.side)}`); assert.ok(off(LENS.usual) > 0.035, 'and the usual lens moves the one past the other');
});
test('two ticks on a row: one where the weight starts, one where it stops, each only while the weight is there', () => {
  const hand = makeHand('row', { pen: (k) => [0.5 - 0.26 * k, 0.3 + 0.33 * k, 0.4], front: (k) => [0.71 - 0.26 * k, 0.3 + 0.33 * k, 0.4], good: () => null }), upright = (l) => l.filter((s) => s.pts.length > 4 && s.pts.every((p) => Math.abs(p[0] - s.pts[0][0]) < 1e-9)).map((s) => s.pts[0][0].toFixed(3));
  let v; for (let i = 0; i < 20; i++) v = hand.at({ k: 0, back: false, by: 30 }); assert.deepEqual(upright(v.strokes), ['0.722']); for (let i = 0; i < 20; i++) v = hand.at({ k: 0.5, back: false, by: 30 }); assert.deepEqual(upright(v.strokes), []); for (let i = 0; i < 20; i++) v = hand.at({ k: 1, back: false, by: 30 }); assert.deepEqual(upright(v.strokes), ['0.462']);
});

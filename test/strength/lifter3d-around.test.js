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
  const lifts = await loadLifts(), body = await readBody(), show = perform(lifts.row, body), hand = makeHand('row', { speed: () => 1, at: (name, k) => show.by(k).grip.R.at, good: (k) => show.by(k) });
  const rep = (from, to, back) => { let v; for (let i = 0; i <= 30; i++) v = hand.at({ k: from + ((to - from) * i) / 30, back, by: 33 }); return v.strokes.filter((s) => s.pts.length > 20); }, long = (s) => s.pts.slice(1).reduce((a, p, i) => a + Math.hypot(...p.map((v, j) => v - s.pts[i][j])), 0), most = (s) => Math.max(...Array.from({ length: 21 }, (_, i) => s.wide(i / 20)));
  const pull = rep(0, 1, false); assert.ok(Math.abs(long(pull[0]) - 0.45) < 0.06, 'as long as the way of the weight'); const down = rep(1, 0, true), thin = down.at(-1); assert.ok(most(pull[0]) > 2 * most(thin) && Math.abs(long(thin) - long(pull[0])) < 0.05);
  const again = rep(0, 0.3, false); assert.ok(Math.abs(long(again[0]) - 0.45) < 0.06, 'the whole way is there while he is at the start of the next one'); assert.ok(again[0].ink(0.1) > again[0].ink(0.9), 'and the part he has just pulled is the fresh one');
  for (const s of again) for (const p of s.pts) for (const k of [0, 0.5, 1]) { const { elbow, wrist } = show.by(k).joints.R; assert.ok(p[2] < Math.min(elbow[2], wrist[2]) - 0.06, 'it stands behind the arm, on the far side of it'); }
});
const splitSquat = async () => { const lifts = await loadLifts(), body = await readBody(), show = perform(lifts['split-squat'], body); return { show, o: { at: (name, k) => { const [side, joint] = name.split('.'), j = show.by(k).joints; return joint ? j[side][joint] : j[side]; }, good: (k) => show.by(k) } }; };
const reps = (hand, steps, by = 60, more = {}) => { let v; for (const [k, back] of steps) for (let i = 0; i < 8; i++) v = hand.at({ k, back, by, ...more }); return v; };
test('the split squat: the hip draws its own way down, no straighter than it is, and one mark at a time: then the room under the knee', async () => {
  const { show, o } = await splitSquat(), hand = makeHand('split-squat', o), v = reps(hand, [[0, false], [0.5, false], [1, false]]), way = v.strokes[0].pts;
  for (const k of [0, 0.5, 1]) { const { hip } = show.by(k).joints.R, p = way[Math.round(k * (way.length - 1))]; assert.ok(Math.abs(p[0] - hip[0]) < 0.004 && Math.abs(p[1] - hip[1]) < 0.004, 'where the hip really is'); } assert.ok(v.strokes.every((x) => x.over), 'nothing hides it, and it is where the hip is: it holds from every side'); assert.ok(way.every((p) => Math.abs(p[2] - show.by(0).joints.R.hip[2]) < 0.01));
  const w = reps(hand, [[0.5, true], [0, true], [0.2, false], [1, false]]); assert.match(w.say.text, /knee just off/); for (const s of w.strokes) for (const p of s.pts) assert.ok(p[1] < show.by(1).joints.R.knee[1] - 0.05, 'under the knee, not on it'); assert.equal(w.strokes.length, 2, 'the way of the hip is wiped');
  assert.deepEqual(reps(hand, [[0.2, true], [0.2, true]], 60, { on: false }), { strokes: [], say: null }, 'wiped');
});
test('"knee under hip" is only said while it is so: a plumb line, never a bent one, or none', () => {
  const at = (knee) => (name, k) => (name === 'R.hip' ? [0.33 - 0.03 * k, 0.87 - 0.35 * k, -0.1] : [knee, 0.1, -0.11]), low = (knee) => reps(makeHand('split-squat', { at: at(knee), good: () => ({ joints: { crown: [0, 1.7, 0], hips: [0.3, 1, 0], L: { ankle: [0, 0.07, 0.1] }, R: { ankle: [0.8, 0.15, -0.1] } }, feet: { L: [0, -0.7071, 0, 0.7071], R: [0, -0.7071, 0, 0.7071] } }) }), [[0, false], [1, false]]);
  const yes = low(0.33), no = low(0.373); assert.equal(yes.say.text, 'knee under hip'); const drop = yes.strokes.at(-1).pts; assert.ok(drop.every((p) => Math.abs(p[0] - 0.3) < 1e-9)); assert.ok(Math.abs(drop.at(-1)[1] - 0.1) < 0.01); assert.equal(no.say, null);
});
test('from the front the split squat drops the width of the hips straight down, and each foot stands on its own line', async () => {
  const { show, o } = await splitSquat(), hand = makeHand('split-squat', o), v = reps(hand, [[0, false], [0, false], [0, false], [0, false]], 60, { front: true }), lines = v.strokes.filter((x) => x.pts.length === 31); assert.equal(lines.length, 2); assert.equal(v.say.text, 'feet under hips'); assert.ok(v.strokes.every((x) => x.over));
  for (const [i, side] of ['L', 'R'].entries()) for (const k of [0, 1]) { const { hip, ankle, knee } = show.by(k).joints[side], { pts } = lines[i]; assert.ok(pts.every((p) => Math.abs(p[2] - hip[2]) < 0.006) && pts.at(-1)[1] < 0.01); assert.ok(Math.abs(ankle[2] - hip[2]) < 0.01 && Math.abs(knee[2] - hip[2]) < 0.025, `${side}: the foot ${ankle[2] - hip[2]} and the knee ${knee[2] - hip[2]} off the line`); }
  const down = reps(hand, [[0.5, false], [1, false]], 60, { front: true }); assert.ok(Math.abs(down.strokes.find((x) => x.pts.length === 31).pts[0][1] - show.by(1).joints.L.hip[1]) < 0.01, 'they go down with him');
  const turned = reps(hand, [[1, false], [0.5, true]]); assert.equal(turned.strokes.filter((x) => x.pts.length === 31).length, 2, 'turned to the side, they stay on to the end of the rep'); assert.ok(!(turned.say?.show > 0), 'the words come once');
  const next = reps(hand, [[0, true], [0.1, false], [1, false]]); assert.equal(next.strokes.filter((x) => x.pts.length === 31).length, 0, 'then the side has its own mark');
});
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
test('the pace line of the row, which he keeps (Eric, Dec 27): broad where the weight goes slowly, thin where it goes fast, one swell at each end and as much chalk as before', async () => {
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
  let asked = 0; const hand = makeHand('row', { speed: () => 1, at: (name, k) => { asked += 1; if (name === 'L.wrist') return [2, 1, 0]; return [(name === 'front' ? 0.71 : 0.5) - 0.26 * k, 0.3 + 0.33 * k, 0.4]; }, good: () => null }), upright = (l) => l.filter((s) => s.pts.length > 4 && s.pts.every((p) => Math.abs(p[0] - s.pts[0][0]) < 1e-9)).map((s) => s.pts[0][0].toFixed(3));
  const once = asked; let v; for (let i = 0; i < 20; i++) v = hand.at({ k: 0, back: false, by: 30 }); assert.deepEqual(upright(v.strokes), ['0.722']); for (let i = 0; i < 20; i++) v = hand.at({ k: 0.5, back: false, by: 30 }); assert.deepEqual(upright(v.strokes), []); for (let i = 0; i < 20; i++) v = hand.at({ k: 1, back: false, by: 30 }); assert.deepEqual(upright(v.strokes), ['0.462']);
  assert.equal(asked, once, 'a place in the room is worked out before he is drawn, never while: working one out carries the weights there, and he would lift an empty hand');
});
test('the row starts with the front of the weight under the hand on the bench: the mark refers to him, not to a bench, and shows no line to a hand it is not under', async () => {
  const lifts = await loadLifts(), body = await readBody(), show = perform(lifts.row, body), wrist = show.by(0).joints.L.wrist, half = 0.21, front = show.by(0).grip.R.at[0] + half, tip = wrist[0] + 0.21;
  assert.ok(front > wrist[0] + 0.1 && front < tip, `between the palm and the fingertips: ${front.toFixed(3)} of ${wrist[0].toFixed(3)} to ${tip.toFixed(3)}`);
  const start = (hand) => { const v = reps(makeHand('row', { speed: () => 1, good: () => null, at: (name, k) => (name === 'L.wrist' ? hand : name === 'front' ? [front - 0.26 * k, 0.3 + 0.33 * k, 0.4] : [0.54 - 0.26 * k, 0.3 + 0.33 * k, 0.4]) }), [[0, false], [0, false]]), t = v.strokes.at(-1).pts; return [t[0][1], t.at(-1)[1]]; };
  const [low, high] = start(wrist); assert.ok(low < 0.22 && high > 0.42 && high < 0.435, `from the weight up to under the fingers: ${low} ${high}`); assert.ok(start([wrist[0] + 0.3, wrist[1], 0])[1] < 0.39, 'a hand further on gets no line');
});
test('the row shows where the elbow stops: a level line at the height of the back, touched by the elbow of a man who holds his chest still, only at the top of the first two reps', async () => {
  const { skinOf } = await import('../../src/lifter3d/lifts/skin.js'), lifts = await loadLifts(), body = await readBody(), show = perform(lifts.row, body), at = (name, k) => { const s = show.by(k), [side, joint] = name.split('.'); return joint ? s.joints[side][joint] : [s.grip.R.at[0] + (name === 'front' ? 0.21 : 0), s.grip.R.at[1], s.grip.R.at[2]]; };
  const hand = makeHand('row', { at, good: (k) => show.by(k), speed: () => 1 }), flat = (v) => v.strokes.filter((x) => x.pts.length === 11 && x.pts.every((p) => Math.abs(p[1] - x.pts[0][1]) < 1e-9)), v = reps(hand, [[0, false], [1, false]]), [line] = flat(v); assert.equal(flat(v).length, 1);
  const top = show.by(1), y = line.pts[0][1], elbow = top.joints.R.elbow, high = (l) => Math.max(...l.map((p) => p[1]));
  const beside = (l) => l.filter((p) => p[0] > elbow[0] - 0.03 && p[0] < elbow[0] - 0.01), tip = high(beside(skinOf(body, /arm|elbow|cap/, { every: 1 }).at(top)).filter((p) => p[2] > 0.3)), back = high(beside(skinOf(body, /spine|pelvis/, { every: 1 }).at(top)));
  assert.ok(Math.abs(y - 0.01 - tip) < 0.01, `the point of the elbow comes up to its lower edge: ${y - 0.01 - tip}`); assert.ok(Math.abs(tip - back) < 0.01, `and is as high as the back beside it: ${tip - back}`); assert.ok(Math.abs(line.pts.at(-1)[0] - elbow[0]) < 0.02, 'it ends at the elbow');
  const chest = (k) => show.by(k).joints; assert.ok(Math.abs(chest(1).neck[1] - chest(0).neck[1]) < 0.015 && Math.abs(chest(1).hips[1] - chest(0).hips[1]) < 0.005, 'the body stays where it is'); assert.ok(Math.abs(top.joints.R.shoulder[1] - elbow[1]) < 0.03, 'the upper arm is level with the floor');
  assert.equal(flat(reps(hand, [[0.5, true]])).length, 0); assert.equal(flat(reps(hand, [[0, true], [0.1, false], [1, false]])).length, 1); assert.equal(flat(reps(hand, [[0, true], [0.1, false], [1, false]])).length, 0, 'gone from the third rep');
});

test('from the front the row has a line his elbow stays inside of: straight, beside him, and it is said only while the elbow is up by it', async () => {
  const { makeHand: hand, MARKS: marks } = await import('../../src/lifter3d/drawn.js'), { clear } = marks.row.front[0].fence;
  const elbow = (k) => [0.49 - 0.25 * k, 0.67 + 0.34 * k, 0.394 + 0.053 * k], pen = hand('row', { at: (name, k) => (name === 'R.elbow' ? elbow(k) : [0.3, 0.4 + k * 0.3, 0.4]), good: () => ({}), speed: () => 1 });
  let d = null; const said = [];
  for (let i = 0; i <= 90; i++) { const k = i / 90; d = pen.at({ k, back: false, by: 1000 / 60, front: true }); said.push([k, d.say?.show ?? 0]); }
  const [{ pts }] = d.strokes; assert.equal(d.strokes.length, 1); assert.ok(pts.every((p) => Math.abs(p[2] - (0.447 + clear)) < 1e-9 && p[0] === pts[0][0]), 'plumb');
  assert.ok(pts[0][1] > elbow(1)[1] && pts.at(-1)[1] < elbow(0)[1], 'over and under where the elbow goes'); assert.ok(Array.from({ length: 11 }, (_, i) => elbow(i / 10)[2]).every((z) => z + 0.05 < pts[0][2]), 'the arm itself stays inside');
  assert.ok(said.filter(([k]) => k < 0.5).every(([, s]) => !s) && said.at(-1)[1] > 0.9); assert.match(d.say.text, /elbow close/);
});
test('on the way round to his front the picture never jumps: what is drawn there needs other room, and it comes bit by bit', async () => {
  const src = await (await import('node:fs/promises')).readFile(new URL('../../src/lifter3d/live.js', import.meta.url), 'utf8');
  assert.match(src, /between\(from\(false\), from\(true\), toFront\)/); assert.doesNotMatch(src, /keptOf\(id, l, isFront/);
});

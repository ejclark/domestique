/** The lesson in the rest: the camera goes round to the technique, he shows right, wrong, right, and the clean reps begin in the set's own view (Eric, Dec 25). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOURS, tourOf, PACE } from '../../src/lifter3d/tour.js';
import { placeWord, wordAt } from '../../src/lifter3d/tour-marks.js';
import { camera, between } from '../../src/lifter3d/swing.js';
import { film3d, OVER_SEC } from '../../src/strength/lesson3d.js';
import { REPS_AFTER_SEC, filmFor } from '../../src/strength/film.js';
import { MOVED } from '../../src/strength/in3d.js';
import { EXERCISES } from '../../src/strength/library.js';
import { SPOTS } from '../../src/lifter3d/spots.js';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { sub, dot, unit, cross, len } from '../../src/lifter3d/maths.js';

/** The lifts with a lesson. The others rest in the set's own view, and a test below holds that. */
const TAUGHT = Object.keys(TOURS);
const dt = 1 / 30, walk = (t) => Array.from({ length: Math.ceil(t.sec / dt) + 1 }, (_, i) => t.at(Math.min(i * dt, t.sec)));

test('a lesson has two short steps at most, one with a right and a wrong side, all of it in under 25 seconds', () => {
  for (const id of TAUGHT) {
    const t = tourOf(id); assert.ok(t, id); assert.ok(t.steps.length <= 2 && t.sec < 25, `${id} ${t.sec}`);
    for (const s of TOURS[id].stops) { assert.ok(s.step.split(' ').length <= 5, s.step); assert.equal(Boolean(s.wrong), Boolean(s.cross)); }
    assert.equal(TOURS[id].stops.filter((s) => s.wrong).length, 1, id);
  }
});
test('every lift with a lesson is there in 3D; a lift without one rests on the flat film\'s clock, still in 3D, in a view of its own', () => {
  for (const id of TAUGHT) assert.ok(MOVED.includes(id), id);
  const plain = MOVED.filter((id) => EXERCISES[id] && !TAUGHT.includes(id)); assert.ok(plain.length > 40);
  for (const id of plain) { assert.equal(film3d(id, { level: 0, room: 120, from: 'row' }, (ex, o) => tourOf(ex, o)), null, id); assert.ok(SPOTS[id]?.main, `${id} has no view of its own`); const f = filmFor(id, { level: 0, room: 120, from: 'row' }); assert.ok(Number.isFinite(f.at(4)) && f.sec > 0, id); }
});
test('it begins at the lesson\'s first view and ends at the start of a rep in the set\'s own view, in one motion', () => {
  for (const id of TAUGHT) for (const o of [{}, { one: true }]) {
    const t = tourOf(id, o), all = walk(t), end = all.at(-1); assert.equal(all[0].from, 'home'); assert.equal(all[0].k, 0); assert.ok(end.k < 1e-6 && end.to === 'set' && end.go > 0.99, id);
    for (let i = 1; i < all.length; i++) {
      assert.ok(Math.abs(all[i].k - all[i - 1].k) < 0.03, `${id} jumps at ${i * dt}`); assert.ok(Math.abs(all[i].drift - all[i - 1].drift) < 0.08, `${id} snaps into the mistake at ${i * dt}`);
      const [a, b] = [all[i - 1], all[i]], moves = (m) => m.from !== m.to && m.go > 0 && m.go < 1; if (moves(a) && moves(b)) assert.equal(a.k, b.k, `${id} moves while the camera does`);
      const place = (m) => (m.go >= 0.5 ? m.to : m.from), view = (p) => (typeof p === 'number' ? TOURS[id].stops[p].view : p); if (!moves(a) && !moves(b) && a.to !== b.from && b.from === b.to) assert.deepEqual(view(place(a)), view(place(b)), `${id} cuts at ${i * dt}`);
    }
  }
});
test('right is long enough to see, then wrong, then right again; a line is up only where the camera waits', () => {
  for (const id of TAUGHT) {
    const all = walk(tourOf(id)), i = TOURS[id].stops.findIndex((s) => s.wrong), at = all.filter((m) => m.stop === i), turns = at.map((m) => (m.drift > 0.9 ? 'wrong' : m.drift < 0.1 ? 'right' : '')).filter(Boolean).filter((x, k, l) => x !== l[k - 1]);
    assert.deepEqual(turns, ['right', 'wrong', 'right'], id); assert.ok(at.filter((m) => m.drift > 0.9).length * dt > 1.5, id);
    for (const m of all) { if (m.show > 0) assert.ok(m.from === m.to && m.stop === m.to); if (m.stop !== i) assert.equal(m.drift, 0); }
  }
  assert.equal(wordAt(0.5), 0); assert.equal(wordAt(0), 1); assert.equal(wordAt(1), 1);
});
test('a rest too short for all of it shows the step that matters most, and a shorter one none; sent away, it goes home at once', () => {
  const whole = tourOf('db-bench'), one = tourOf('db-bench', { room: whole.sec - 1 }); assert.deepEqual(one.steps, ['Elbows halfway out']); assert.ok(one.sec < whole.sec); assert.equal(tourOf('db-bench', { room: 5 }), null); assert.equal(tourOf('ohp'), null);
  for (const t of [0.2, 2, 4.5, 7, 9, 12, 14, 17, 20]) { const c = whole.without(t), end = c.at(c.sec); assert.ok(c.sec <= t + PACE.slow * 2 + PACE.go * 2 + 1, `${t}: ${c.sec}`); assert.ok(end.k < 1e-6 && end.to === 'set'); const [a, b] = [whole.at(t), c.at(t)]; assert.equal(a.k, b.k); assert.equal(a.go, b.go); }
});
test('the film the rest screen asks: steps by name, the lift just done first, and none once the lift is known or the teaching is off', () => {
  const ask = (ex, o) => tourOf(ex, o), f = film3d('db-bench', { level: 1, room: 90, from: 'row' }, ask); assert.ok(f.over(0) && !f.over(OVER_SEC + 0.1)); assert.equal(f.step(1), -1); assert.equal(f.steps[f.step(OVER_SEC + 6)], 'Elbows halfway out');
  assert.deepEqual(f.solid(f.sec + 1), { sec: 1 }); assert.equal(f.solid(4).look.from, 'home'); assert.match(f.svg(6), /^<svg/); assert.ok(f.sec + REPS_AFTER_SEC <= 90); assert.ok(f.rep > 2);
  assert.equal(film3d('db-bench', { level: 3 }, ask), null); assert.equal(film3d('db-bench', { hidden: true }, ask), null); assert.equal(film3d('db-bench', { level: 2, same: true }, ask), null); assert.equal(film3d('db-bench', { level: 1, same: true }, ask).steps.length, 1);
  assert.equal(film3d('db-bench', {}), null, 'no 3D on this page: the flat film');
});
const body = await readBody();
test('a lying lifter\'s head never ends up lower in the picture than his hips, wherever the camera is on its way', async () => {
  for (const id of ['db-bench', 'incline-press']) {
    const lift = (await loadLifts([id]))[id], show = perform(lift, body), view = (p) => (typeof p === 'number' ? TOURS[id].stops[p].view : p === 'home' ? TOURS[id].home : SPOTS[id].main), seat = (p) => ({ at: [0, 0.7, 0], tall: 2, ...view(p) });
    for (const m of walk(tourOf(id))) {
      const { from, to } = camera(between(seat(m.from), seat(m.to), m.go)), ahead = unit(sub(to, from)), side = unit(cross(ahead, [0, 1, 0])), up = cross(side, ahead), j = show.by(m.k).joints, high = (p) => dot(sub(p, from), up);
      assert.ok(high(j.head) > high(j.hips) - 0.09, `${id}: his head hangs at ${JSON.stringify(m)}`); // from the side a flat bench is level: the thickness of his seat
    }
  }
});
test('every line to hold is on him: worked out from his own joints, with somewhere for its word', async () => {
  for (const id of TAUGHT) { const lift = (await loadLifts([id]))[id], show = perform(lift, body); for (const s of TOURS[id].stops) { const good = show.by(s.at), m = s.mark(good, good); assert.ok((m.holds ?? m.bright).length && m.label, `${id} ${s.step}`); for (const [a, b] of m.holds ?? m.bright) { assert.ok(len(sub(a, b)) > 0.2); for (const v of [...a, ...b]) assert.ok(Number.isFinite(v)); } if (s.cross) assert.ok(s.cross(good).flat().every(Number.isFinite)); } }
});
test('a word keeps off him, off the edge, and off the column of words on a wide screen', () => {
  const him = [[400, 100], [800, 100], [400, 600], [800, 600]]; for (const at of [[800, 300], [400, 200], [600, 100]]) { const [l, t] = placeWord(at, [150, 50], [1280, 720], him, 26); assert.ok(l >= 256 && l + 150 <= 1280 && t >= 0 && t + 50 <= 720); assert.ok(l >= 800 || l + 150 <= 400 || t >= 600 || t + 50 <= 100); }
  const [l, t] = placeWord([300, 300], [150, 40], [380, 414], [[40, 60], [340, 60], [40, 330], [340, 330]], 14); assert.ok(l >= 0 && l + 150 <= 380 && (t + 40 <= 60 || t >= 330));
});

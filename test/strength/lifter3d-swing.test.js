/** The camera swing: one unbroken path, level, and he only moves while the camera is home. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { swingClock, swingAt, camera, seatOf, between, PACE } from '../../src/lifter3d/swing.js';
import { SPOTS } from '../../src/lifter3d/spots.js';
import { sub, len } from '../../src/lifter3d/maths.js';

const rep = 4.3, spots = [{ when: 0, line: 'one', seat: { at: [0, 1.2, 0], round: 60, up: 12, tall: 0.6 } }, { when: 2.2, line: 'two', seat: { at: () => [0, 0.5, 0], round: 90, up: 6, tall: 1.1 } }], home = { at: [0, 0.9, 0], round: 10, up: 5, tall: 2 };
const c = swingClock({ rep, spots, before: 1, after: 1 }), dt = 1 / 60, all = Array.from({ length: Math.floor(c.length / dt) }, (_, i) => { const m = c.at(i * dt); return { ...m, cam: swingAt(m, home, spots, {}) }; });

test('whole reps before and after, each spot once and long enough to read, all done in the length it says', () => {
  assert.ok(Math.abs(c.at(c.length).rep / rep - Math.round(c.at(c.length).rep / rep)) < 1e-6); assert.ok(c.beats[0].until >= rep);
  for (const i of [0, 1]) assert.ok(all.filter((f) => f.spot === i && f.go === 1).length * dt >= 2.5, `spot ${i} is up too short`);
  for (const f of all) if (f.show > 0.05) assert.ok(f.line);
});
test('he never moves while the camera is away from home', () => { for (let i = 1; i < all.length; i++) if (all[i].go > 0 && all[i - 1].go > 0) assert.equal(all[i].rep, all[i - 1].rep); });
test('no cut and no jerk: the camera and the lift both move without a step', () => {
  for (let i = 2; i < all.length; i++) {
    const [a, b, d] = [all[i - 2], all[i - 1], all[i]], v0 = sub(b.cam.from, a.cam.from), v1 = sub(d.cam.from, b.cam.from);
    assert.ok(len(v1) < 0.12, `a jump of ${len(v1)} m at ${i * dt}`); assert.ok(len(sub(v1, v0)) < 0.012, `a jerk at ${i * dt}`);
    assert.ok(Math.abs(d.rep - 2 * b.rep + a.rep) < 0.005, `he jerks at ${i * dt}`); assert.ok(d.rep >= b.rep);
  }
});
test('it goes round him, not through him', () => { for (const f of all) assert.ok(Math.hypot(f.cam.from[0], f.cam.from[2]) > 0.9 && f.cam.from[1] > 0.1); });
test('a camera and its seat say the same thing, and the short way round is taken', () => {
  const s = { at: [0.2, 0.7, 0.1], round: 35, up: 9, tall: 1.4, fov: 30 }, t = seatOf(camera(s)); for (const k of ['round', 'up', 'tall']) assert.ok(Math.abs(s[k] - t[k]) < 1e-9);
  assert.ok(Math.abs(between({ ...s, round: 170 }, { ...s, round: -170 }, 0.5).round - 180) < 6);
});
test('every lift has one or two spots, each a short line that says one thing', () => {
  for (const [id, l] of Object.entries(SPOTS)) { assert.ok(l.spots.length >= 1 && l.spots.length <= 2, id); assert.ok(Math.abs(l.main.round) <= 45, `${id}: the main view must keep up as up`); for (const s of l.spots) { assert.ok(s.line.split(' ').length <= 9, s.line); assert.ok(['top', 'bottom'].includes(s.when)); assert.ok(s.seat.up <= 20, 'never from above'); } }
  assert.ok(PACE.hold >= 2.5);
});

/** The camera swing: one unbroken path, level, and he only moves while the camera is home. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { swingClock, swingAt, camera, seatOf, between, PACE } from '../../src/lifter3d/swing.ts';
import { SPOTS } from '../../src/lifter3d/spots.ts';
import { readBody } from '../../tools/lifter3d/body.mts';
import { loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { whereIs } from '../../src/lifter3d/lifts/where.ts';
import { sub, len, dot, unit, turn } from '../../src/lifter3d/maths.ts';

const rep = 4.3, spots = [{ when: 0, say: [{ line: 'one' }], seat: { at: [0, 1.2, 0], round: 60, up: 12, tall: 0.8 } }, { when: 2.2, say: [{ line: 'two' }, { line: 'three' }], seat: () => ({ at: [0, 0.6, 0], round: 80, up: 6, tall: 1.4 }) }], home = { at: [0, 0.9, 0], round: 10, up: 5, tall: 2 };
const c = swingClock({ rep, spots, before: 1, after: 1 }), dt = 1 / 60, all = Array.from({ length: Math.floor(c.length / dt) }, (_, i) => { const m = c.at(i * dt); return { ...m, cam: swingAt(m, home, spots, {}) }; });

test('whole reps before and after, each spot once and long enough to read, all done in the length it says', () => {
  assert.ok(Math.abs(c.at(c.length).rep / rep - Math.round(c.at(c.length).rep / rep)) < 1e-6); assert.ok(c.beats[0].until >= rep);
  for (const i of [0, 1]) assert.ok(all.filter((f) => f.spot === i && f.go === 1).length * dt >= 2.5, `spot ${i} is up too short`);
  for (const f of all) if (f.show > 0.05) assert.ok(f.line); assert.deepEqual([...new Set(all.map((f) => f.line).filter(Boolean))], ['one', 'two', 'three']);
  for (const w of ['one', 'two', 'three']) assert.ok(all.filter((f) => f.line === w && f.show > 0.95).length * dt >= 1, `${w} is gone before it is read`);
});
test('he never moves while the camera is away from home', () => { for (let i = 1; i < all.length; i++) if (all[i].go > 0 && all[i - 1].go > 0) assert.equal(all[i].rep, all[i - 1].rep); });
test('no cut and no jerk: the camera and the lift both move without a step', () => {
  for (let i = 2; i < all.length; i++) {
    const [a, b, d] = [all[i - 2], all[i - 1], all[i]], v0 = sub(b.cam.from, a.cam.from), v1 = sub(d.cam.from, b.cam.from);
    assert.ok(len(v1) < 0.12, `a jump of ${len(v1)} m at ${i * dt}`); assert.ok(len(sub(v1, v0)) < 0.012, `a jerk at ${i * dt}`);
    assert.ok(Math.abs(d.rep - 2 * b.rep + a.rep) < 0.005, `he jerks at ${i * dt}`); assert.ok(d.rep >= b.rep);
  }
});
test('green says one thing at a time: the light in his muscles is out while a line or an angle is up, and on the rest of the time', () => {
  const mark = () => null, marked = swingClock({ rep, spots: [{ when: 2.2, say: [{ line: 'two', mark }, { line: 'three', mark }] }], before: 1, after: 1, holds: () => [{ from: 0.8, to: 2 }] }), m = Array.from({ length: Math.floor(marked.length / dt) }, (_, i) => marked.at(i * dt));
  for (const f of m) if (f.show > 0 || f.stay > 0) assert.ok(f.light < 0.05, `both at once: ${f.light} beside ${f.line ?? 'a hold'}`);
  for (let i = 1; i < m.length; i++) assert.ok(Math.abs(m[i].light - m[i - 1].light) < 0.06, 'the light blinks');
  assert.ok(m.filter((f) => f.light === 1).length > m.length * 0.4); assert.ok(all.every((f) => f.light === 1), 'words alone leave the light on');
});
test('it goes round him, not through him', () => { for (const f of all) assert.ok(Math.hypot(f.cam.from[0], f.cam.from[2]) > 0.9 && f.cam.from[1] > 0.1); });
test('a camera and its seat say the same thing, and the short way round is taken', () => {
  const s = { at: [0.2, 0.7, 0.1], round: 35, up: 9, tall: 1.4, fov: 30 }, t = seatOf(camera(s)); for (const k of ['round', 'up', 'tall']) assert.ok(Math.abs(s[k] - t[k]) < 1e-9);
  assert.ok(Math.abs(between({ ...s, round: 170 }, { ...s, round: -170 }, 0.5).round - 180) < 6);
});
const body = await readBody();
test('every lift has one or two spots, one short line for one thing, the main view keeps up as up, and no picture cuts through his face', async () => {
  for (const [id, l] of Object.entries(SPOTS)) {
    assert.ok(l.spots.length <= 2, id); assert.ok(l.main.up <= 25 || ['db-bench', 'incline-press', 'reverse-crunch', 'dead-bug'].includes(id), `${id}: the main view must keep up as up`); /* on his back: from high above, where the whole chest or stomach shows (Eric's rule for a set, Dec 25) */
    const lift = id === 'db-bench' ? null : (await loadLifts([id]).catch(() => ({})))[id]; if (!lift) continue; /* not written yet, or known to be broken: lifter3d-lifts.test.ts keeps that list */ const show = perform(lift, body);
    for (const p of l.spots) {
      const s = show.by(p.when === 'start' ? 0 : 1), seat = p.seat(s), top = s.joints.crown[1] + 0.03; assert.ok(['start', 'far'].includes(p.when));
      const edge = seat.at[1] + seat.tall / 2; if (seat.up < 30) assert.ok(edge > top || edge < s.joints.neck[1] + 0.03, `${id}: the picture cuts through his face`);
      for (const w of p.say) { assert.ok(w.line.split(' ').length <= 6 && w.line.length <= 30, w.line); const g = Object.fromEntries((lift.gear ?? []).map((x) => [x.kind, whereIs(x, s, 1)])), m: { lines?: number[][][], arrows?: number[][][], holds?: number[][][], label?: unknown } = w.mark(s, g); for (const v of [...(m.lines ?? []), ...(m.arrows ?? []), ...(m.holds ?? [])].flat(2)) assert.ok(Number.isFinite(v)); }
    }
  }
  assert.ok(PACE.hold >= 2.5);
});
test('Q: "Where should I feel this?" a row is seen from where his working back shows, not only its edge', async () => {
  const ids = ['row', 'ez-row', 'band-row'], lifts = await loadLifts(ids);
  for (const id of ids) {
    const s = perform(lifts[id], body).by(1), c = camera({ at: [0, 0.8, 0], tall: 2, ...SPOTS[id].main }), faces = dot(turn(s.bones[body.rig.at.spine01].q, [0, 0, -1]), unit(sub(c.from, c.to)));
    assert.ok(faces > 0.4, `${id}: his back is turned ${faces.toFixed(2)} to the camera`);
  }
});

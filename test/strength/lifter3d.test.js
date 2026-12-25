/**
 * The 3D lifter's joints, measured in the solved body against the bench sheet
 * (lift-technique), plus what makes it a body: bones that keep their length,
 * hands and feet that stay where they are put, joints that stop where people's do.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { at, read, body } from '../../tools/lifter3d/measure.mjs';
import { repClock, workAt } from '../../src/lifter3d/rep.js';
import { onBench, settle, undersides, SEAT, lying, rolling } from '../../src/lifter3d/poses.js';
import { BENCH, notched, pads, BACK_NOTCHES, SEAT_NOTCHES } from '../../src/lifter3d/bench.js';
import { LIMITS } from '../../src/lifter3d/rig.js';
import { sub, len, turn } from '../../src/lifter3d/maths.js';
import * as lessons from '../../src/lifter3d/lessons.js';

const STEPS = Array.from({ length: 21 }, (_, i) => i / 20), low = undersides(body);
const bench = (u, x, more) => settle(body.rig, onBench(u, x, more), (s) => low(s) - BENCH.top).solved;

test('bottom of the press: elbows about 60 degrees from the ribs, weight beside the mid-chest, elbow a little under the shoulder', () => {
  const b = read(1);
  assert.ok(b.elbowsOpen > 57 && b.elbowsOpen < 63, `open ${b.elbowsOpen}`);
  assert.ok(b.elbowBelow > 2 && b.elbowBelow < 11, `under the shoulder by ${b.elbowBelow} cm`);
  const drift = read(0).hand[0] - b.hand[0];
  assert.ok(drift > 11 && drift < 16, `the hand slides ${drift} cm toward the head on the way up`);
});

test('the whole rep: forearm upright seen from the side, handle over the shoulders at the top, soft lockout', () => {
  for (const k of STEPS) assert.ok(read(k).foreTiltSide < 10, `forearm off upright at ${k}`);
  const t = read(0), j = at(0).joints.L;
  assert.ok(Math.abs(j.wrist[0] - j.shoulder[0]) < 0.02, 'hands over the shoulder joints');
  assert.ok(t.bend > 3 && t.bend < 16, `elbows not slammed straight: ${t.bend}`);
});

test('bones keep their length, hands and feet reach their marks, feet and hips stay put', () => {
  const first = read(0);
  for (const k of STEPS) {
    const r = read(k);
    assert.ok(Math.abs(r.upper - first.upper) < 0.01 && Math.abs(r.forearm - first.forearm) < 0.01, `a bone changed length at ${k}`);
    assert.ok(r.miss < 0.002, `a hand or foot missed its mark by ${r.miss} at ${k}`);
    assert.ok(len(sub(r.ankle, first.ankle)) < 1e-6, 'a foot slid');
    assert.ok(len(sub(r.hip, first.hip)) < 0.005, 'the hips moved');
  }
});

test('no joint goes past where a person’s does: pressing, and every step of sitting down to lying, near and far', () => {
  const all = [...STEPS.map((k) => at(k)), ...STEPS.flatMap((u) => [SEAT.x, SEAT.x + SEAT.tooFar].map((x) => bench(u, x)))];
  for (const s of all) for (const d of ['L', 'R']) {
    const o = s.off[d];
    assert.ok(o.elbowBend <= LIMITS.elbow[1] + 0.5 && o.kneeBend <= LIMITS.knee[1] + 0.5, `elbow ${o.elbowBend}, knee ${o.kneeBend}`);
    assert.ok(o.wristBend < 95, `wrist ${o.wristBend}`);
    assert.ok(o.ankle < 0.004, `a foot missed the floor by ${o.ankle}`);
  }
});

test('he touches the pad, never sinks through it or floats', () => {
  for (const u of STEPS) for (const x of [SEAT.x, SEAT.x + SEAT.tooFar]) { const gap = low(bench(u, x)) - BENCH.top; assert.ok(gap < 0.001 && gap > -0.016, `${gap} m at ${u}`); }
});

test('where to sit: near the foot end the whole head is on the pad, too far up it hangs off, one leg each side of the bench', () => {
  const end = pads().back.from[0] + BENCH.back, right = bench(1, SEAT.x), wrong = bench(1, SEAT.x + SEAT.tooFar);
  assert.ok(right.joints.crown[0] < end, 'head on');
  assert.ok(wrong.joints.head[0] > end - 0.03, 'head off');
  for (const s of [bench(0, SEAT.x + SEAT.tooFar), wrong]) assert.ok(s.joints.L.knee[2] > BENCH.wide / 2 && s.joints.R.knee[2] < -BENCH.wide / 2, 'a knee on each side');
  assert.ok(Math.abs(bench(0, SEAT.x).joints.hips[0] - right.joints.hips[0]) < 1e-9, 'lying back does not move the hips');
});

test('lying back rolls down: the hips turn first, then the ribs, the head last, with no step', () => {
  const half = rolling(0.4); assert.ok(half.pelvis > half.chest && half.chest > half.head);
  let was = rolling(0); for (let u = 0.01; u <= 1.0001; u += 0.01) { const r = rolling(u); for (const k of ['pelvis', 'chest', 'head']) assert.ok(r[k] >= was[k] - 1e-9 && r[k] - was[k] < 4, `${k} jumps at ${u}`); was = r; }
});

test('the rep clock moves a weight: slower down than up, a slow start to the push, no jump anywhere', () => {
  const c = repClock(), dt = 0.01, v = [];
  for (let t = 0; t < c.total; t += dt) v.push((c.at(t + dt) - c.at(t)) / dt);
  const down = Math.max(...v), up = -Math.min(...v); assert.ok(up > down * 1.2, `up ${up}, down ${down}`);
  for (let i = 1; i < v.length; i++) assert.ok(Math.abs(v[i] - v[i - 1]) < 0.06, `a jerk at ${i * dt}s`);
  const at0 = c.beat.down + c.beat.turn, early = c.at(at0) - c.at(at0 + c.beat.up * 0.2); assert.ok(early < 0.12, `the first fifth of the push covers ${early}`);
});

test('the green follows the load: builds on the way down, highest just off the bottom, low at the top, no jump', () => {
  const c = repClock(), most = read(1).reach, w = []; for (let t = 0; t < c.total; t += 0.05) w.push(workAt(read(c.at(t)).reach, most, c.pushing(t)));
  const peak = w.indexOf(Math.max(...w)) * 0.05; assert.ok(peak > c.beat.down - 0.1 && peak < c.beat.down + 0.6, `peaks at ${peak}s`);
  assert.ok(w[0] < 0.2 && w[Math.round(c.beat.down / 0.05 / 2)] > 0.35);
  for (let i = 1; i < w.length; i++) assert.ok(Math.abs(w[i] - w[i - 1]) < 0.09, `jumps at ${i * 0.05}`);
});

test('the bench only sits in its notches, back and seat apart', () => {
  assert.deepEqual(notched({ incline: 30, seat: 10 }), { back: 30, seat: 10 });
  assert.deepEqual(notched({ incline: 33, seat: -12 }), { back: 30, seat: -15 });
  for (const b of BACK_NOTCHES) for (const s of SEAT_NOTCHES) { const p = pads({ incline: b, seat: s }); assert.ok(p.back.along[1] >= 0 && Math.sign(p.seat.along[1]) === Math.sign(s)); }
});

test('a closed hand goes round the handle, never through it', () => {
  const s = at(1), rig = body.rig;
  for (const d of ['L', 'R']) for (let n = 2; n <= 5; n++) for (let k = 2; k <= 3; k++) { // the middle and end joints
    const p = s.bones[rig.at[`finger${n}-${k}.${d}`]].p, g = s.grip[d], v = sub(p, g.at), off = Math.sqrt(Math.max(len(v) ** 2 - (v[0] * g.axis[0] + v[1] * g.axis[1] + v[2] * g.axis[2]) ** 2, 0));
    assert.ok(off > 0.0145, `finger ${n}-${k} is inside the handle: ${off}`); assert.ok(off < 0.05, `finger ${n}-${k} is off the handle: ${off}`);
  }
  // palms face the feet
  for (const d of ['L', 'R']) assert.ok(turn(s.grip[d].q, rig[d].hand.palm)[0] < -0.8);
});

test('the lessons stop on the mistake, end on right, and show red only on the mistake', () => {
  for (const [name, L] of Object.entries({ seat: lessons.seat, elbows: lessons.elbows })) {
    const mid = (b) => L.at((b[0] + b[1]) / 2);
    assert.equal(mid(L.beats.wrong).say.ok, false, name); assert.ok(mid(L.beats.wrong).say.show > 0.9);
    assert.equal(mid(L.beats.right).say.ok, true); assert.ok(L.beats.right[0] > L.beats.wrong[1]);
    assert.ok(!(mid(L.beats.right).sore?.show > 0), 'no red once it is right');
  }
  const wrong = lessons.elbows.at(3.5), s = settle(body.rig, wrong.pose, (q) => low(q) - BENCH.top).solved;
  assert.ok(wrong.sore.show > 0.9 && s.joints.L.elbow[0] > s.joints.L.shoulder[0] - 0.05, 'elbows straight out from the shoulders');
  void lying;
});

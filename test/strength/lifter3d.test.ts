/**
 * The 3D lifter's joints, measured in the solved body against the bench sheet
 * (lift-technique), plus what makes it a body: bones that keep their length,
 * hands and feet that stay where they are put, joints that stop where people's do.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { at, read, body } from '../../tools/lifter3d/measure.mts';
import { repClock, workAt } from '../../src/lifter3d/rep.ts';
import { onBench, settle, undersides, SEAT, lying, rolling } from '../../src/lifter3d/poses.ts';
import { BENCH, notched, pads, BACK_NOTCHES, SEAT_NOTCHES } from '../../src/lifter3d/bench.ts';
import { LIMITS } from '../../src/lifter3d/rig.ts';
import { sub, len, turn } from '../../src/lifter3d/maths.ts';
import * as lessons from '../../tools/lifter3d/lessons.ts';
import { makeBody } from '../../src/lifter3d/lifter.ts';
import { statSync } from 'node:fs';
import { GROUPS, HIDDEN, NAMES, PARTS, SHEET, paintParts, parts } from '../../src/lifter3d/muscles.ts';
import { STROKES } from '../../tools/lifter3d/muscle.mts';
import { AREAS } from '../../src/strength/areas.ts';

const STEPS = Array.from({ length: 21 }, (_, i) => i / 20), low = undersides(body);
const bench = (u, x, more?) => settle(body.rig, onBench(u, x, more), (s) => low(s) - BENCH.top).solved;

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
  // at the top his hands are 6 cm outside his shoulders, so the weights do not touch: a little pull is left there
  const c = repClock(), most = read(1).reach, w = []; for (let t = 0; t < c.total; t += 0.05) w.push(workAt(read(c.at(t)).reach, most, c.pushing(t)));
  const peak = w.indexOf(Math.max(...w)) * 0.05; assert.ok(peak > c.beat.down - 0.1 && peak < c.beat.down + 0.6, `peaks at ${peak}s`);
  assert.ok(w[0] < 0.3 && w[Math.round(c.beat.down / 0.05 / 2)] > 0.35);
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
    const mid = (b): { say: { ok: boolean, show: number }, sore?: { show: number } } => L.at((b[0] + b[1]) / 2);
    assert.equal(mid(L.beats.wrong).say.ok, false, name); assert.ok(mid(L.beats.wrong).say.show > 0.9);
    assert.equal(mid(L.beats.right).say.ok, true); assert.ok(L.beats.right[0] > L.beats.wrong[1]);
    assert.ok(!(mid(L.beats.right).sore?.show > 0), 'no red once it is right');
  }
  const wrong = lessons.elbows.at(3.5), s = settle(body.rig, wrong.pose, (q) => low(q) - BENCH.top).solved;
  assert.ok(wrong.sore.show > 0.9 && s.joints.L.elbow[0] > s.joints.L.shoulder[0] - 0.05, 'elbows straight out from the shoulders');
  void lying;
});

// ---- what he wears and how he holds on, checked on the skin and cloth themselves ----
const names = body.info.bones.map((b) => b.name), heads = body.info.bones.map((b) => b.head), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Where a point of the body is in a pose. */
const put = (s, i) => { const o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = body.how[i * 4 + k] / 255; if (!w) continue; const b = body.who[i * 4 + k], v = turn(s.bones[b].q, sub([body.pos[i * 3], body.pos[i * 3 + 1], body.pos[i * 3 + 2]], heads[b])); for (let a = 0; a < 3; a++) o[a] += (s.bones[b].p[a] + v[a]) * w; } return o; };
const partTris = (name) => { let from = 0; for (const [n, c] of Object.entries<number>(body.info.parts)) { if (n === name) return Array.from({ length: c / 3 }, (_, t) => [0, 1, 2].map((k) => body.index[from + t * 3 + k])); from += c; } return []; };
const skinIds = [...new Set(partTris('skin').flat())], pointsOf = (bone) => { const b = names.indexOf(bone); return skinIds.filter((i) => { let w = 0; for (let k = 0; k < 4; k++) if (body.who[i * 4 + k] === b) w = body.how[i * 4 + k]; return w > 127; }); };

test('count the fingers: four apart on the handle and a thumb under them, both hands, all through the rep', () => {
  const parts = Object.fromEntries(['L', 'R'].map((d) => [d, [1, 2, 3, 4, 5].map((n) => [2, 3].map((k) => pointsOf(`finger${n}-${k}.${d}`)))])), palm = Object.fromEntries(['L', 'R'].map((d) => [d, pointsOf(`wrist.${d}`)]));
  for (const k of [0, 0.25, 0.5, 0.75, 1]) for (const d of ['L', 'R']) {
    const s = at(k), g = s.grip[d], on = (p) => { const v = sub(p, g.at), along = dot(v, g.axis); return { along, off: Math.sqrt(Math.max(dot(v, v) - along * along, 0)) }; }, inPalm = palm[d].map((i) => put(s, i));
    const mids = parts[d].map((list, n) => {
      const all = list.flat().map((i) => on(put(s, i))), near = Math.min(...all.map((p) => p.off));
      assert.ok(near > 0.0105, `finger ${n + 1} ${d} goes ${((0.0145 - near) * 1000).toFixed(1)} mm into the handle`); assert.ok(near < 0.0175, `finger ${n + 1} ${d} stands off the handle: ${near}`);
      const tip = list[1].map((i) => put(s, i)); for (const p of tip) for (const q of inPalm) assert.ok(len(sub(p, q)) > 0.002, `finger ${n + 1} ${d} touches the palm`);
      const a = all.map((p) => p.along).sort((x, y) => x - y); assert.ok(a.at(-1) < 0.068 && a[0] > -0.068, `finger ${n + 1} ${d} is past the end of the handle`); return a[a.length >> 1];
    });
    for (let n = 1; n < 4; n++) assert.ok(mids[n + 1] - mids[n] > 0.017 && mids[n + 1] - mids[n] < 0.034, `${d}: finger ${n + 1} and ${n + 2} are ${((mids[n + 1] - mids[n]) * 1000).toFixed(0)} mm apart`);
    const low = (list) => Math.min(...list.map((i) => dot(sub(put(s, i), g.at), turn(g.q, body.rig[d].hand.point)))), top = Math.max(...parts[d][0][1].map((i) => dot(sub(put(s, i), g.at), turn(g.q, body.rig[d].hand.point))));
    for (let n = 1; n < 5; n++) assert.ok(low(parts[d][n][1]) > top - 0.012, `the thumb covers fingertip ${n + 1} ${d}`);
  }
});

test('the shorts and socks are his own skin, so no bend can lift them off or let skin through', () => {
  assert.deepEqual(Object.keys(body.info.parts), ['skin', 'band'], 'no cloth and no cap of its own: the band is there for whoever wants it');
  const { waist, hem, sock } = body.info.wear, knee = body.info.bones.find((b) => b.name === 'lowerleg01.L').head[1], ankle = body.info.bones.find((b) => b.name === 'foot.L').head[1];
  assert.ok(waist > hem.at[1] + 0.25 && hem.at[1] > knee + 0.08, 'from the waist to mid-thigh'); assert.ok(sock > ankle && sock < knee - 0.2);
});

test('nothing of the belly shows below the waistband: no muscle line and no light', () => {
  const { waist, slope } = body.info.wear, low = (z) => waist - slope * (z - 0.02), belly = STROKES.filter((s) => s.on === 'front' && s.line.some((p) => p[1] < 1.2));
  assert.ok(belly.length > 5); for (const s of belly) for (const p of s.line) assert.ok(p[1] > low(0.1), `a line runs down to ${p[1]}`);
  for (const h of [...PARTS['abs-upper'].front, ...PARTS['abs-lower'].front, ...PARTS.obliques.front]) for (const [, y] of h.edge) assert.ok(y > low(0.1), `the core's light runs down to ${y}`);
});

test('he is plain between the legs: the front of the shorts has no bump', () => {
  const root = body.info.bones.find((b) => b.name === 'root').head, front = (y) => Math.max(...skinIds.filter((i) => Math.abs(body.pos[i * 3]) < 0.03 && Math.abs(body.pos[i * 3 + 1] - y) < 0.012).map((i) => body.pos[i * 3 + 2]));
  let was = front(root[1] + 0.06); for (let d = 0.04; d > -0.06; d -= 0.02) { const z = front(root[1] + d); assert.ok(z < was + 0.004, `stands out ${((z - was) * 1000).toFixed(1)} mm at ${d.toFixed(2)}`); was = z; }
});

/** One head of a muscle: its outline, and the point it pulls on or the line its fibres run along. */
type Head = { edge: number[][], root?: number[], run?: number[][] };
test('every muscle the app names can light up, each as whole heads on the left half of the body', () => {
  for (const name of Object.values(AREAS).flatMap((a) => a.muscles)) assert.ok(Object.keys(parts(name)).length, name);
  for (const [name, p] of Object.entries<{ front?: Head[], back?: Head[] }>(PARTS)) { const heads = [...(p.front ?? []), ...(p.back ?? [])]; assert.ok(heads.length, name); for (const h of heads) { assert.ok(h.root || h.run, name); for (const [x, y] of h.edge) assert.ok(x >= 0 && x < SHEET.wide && y > 0 && y < SHEET.high, `${name} ${x},${y}`); } }
  for (const g of Object.values(GROUPS)) for (const p of Object.keys(g)) assert.ok(PARTS[p], p);
  assert.deepEqual(parts('quad-deep'), {}); assert.throws(() => parts('elbow')); assert.equal(HIDDEN.filter((h) => PARTS[h]).length, 0);
});

test('two flat shoes: soles on the floor, the same length and angle on each side', () => {
  const made = makeBody(body), s = at(1); made.pose(s); const found = [];
  made.group.updateMatrixWorld(true); for (const g of made.group.children.filter((c) => !c.isMesh)) { const P = []; g.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const e = m.matrixWorld.elements, [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)]; P.push([0, 1, 2].map((k) => e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k])); } }); found.push(P); }
  assert.equal(found.length, 2);
  const [a, b] = found.map((P) => { const lo = [0, 1, 2].map((k) => Math.min(...P.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...P.map((p) => p[k]))), flat = P.filter((p) => p[1] < lo[1] + 0.0004).map((p) => p[0]); return { lo, hi, long: hi[0] - lo[0], flat: Math.max(...flat) - Math.min(...flat) }; });
  for (const f of [a, b]) { assert.ok(Math.abs(f.lo[1]) < 0.0015, `the sole is ${(f.lo[1] * 1000).toFixed(1)} mm off the floor`); assert.ok(f.flat > 0.24, `only ${f.flat} m of the sole is down`); }
  assert.ok(Math.abs(a.long - b.long) < 0.001 && Math.abs(a.lo[0] - b.lo[0]) < 0.001, `${a.long} and ${b.long}`);
  assert.ok(statSync(new URL('../../src/lifter3d/body/body.bin', import.meta.url)).size < 330_000, 'the body stays a small file');
});

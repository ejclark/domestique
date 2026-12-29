/** Getting onto the bench for a press (src/lifter3d/way-in/lie-back.js): it ends in the lift's own first moment, nothing slides or jumps, and a person can do it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { skinOf } from '../../src/lifter3d/lifts/skin.js';
import { readJoints, overLimit } from '../../src/lifter3d/limits.js';
import { DIALED } from '../../src/lifter3d/lifts/where.js';
import { BENCH } from '../../src/lifter3d/bench.js';
import { lieBack } from '../../src/lifter3d/way-in/lie-back.js';

const body = await readBody(), lift = (await loadLifts(['db-bench']))['db-bench'], way = lieBack(body, lift), off = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const SIDES = ['L', 'R'], step = (id) => way.steps.find((s) => s.id === id), RATE = 15, all = Array.from({ length: Math.floor(way.total * RATE) }, (_, i) => ({ sec: i / RATE, ...way.at(i / RATE) }));
const during = (...ids) => all.filter((m) => ids.includes(m.step)), lowest = (skin, m, keep = () => true) => Math.min(...skin.at(m.solved).filter(keep).map((p) => p[1]));

test('it ends lying as the press starts, arms long, and the rep before it is the press\'s own', () => {
  const rep = perform(lift, body, { brace: false }), end = way.at(way.total).solved.joints, start = rep.by(0).joints;
  for (const k of ['hips', 'neck', 'crown']) assert.ok(off(end[k], start[k]) < 0.001, k);
  for (const s of SIDES) for (const k of ['wrist', 'elbow', 'shoulder', 'knee', 'ankle']) assert.ok(off(end[s][k], start[s][k]) < 0.001, `${s} ${k}`);
  assert.equal(way.at(0).k, null); assert.equal(way.moment('ready', 0.5).k, 1); assert.equal(way.at(way.total).k, 0);
});
test('he does it in the order it is taught: sits, stands them on his thighs, the right knee and then the left, both feet down, then up', () => {
  assert.deepEqual(way.steps.map((s) => s.id), ['stand', 'sit', 'load', 'set', 'back', 'feet', 'ready', 'press', 'top']);
  const { solved: { joints: j }, bells } = way.moment('set', 0.5); for (const s of SIDES) { assert.ok(Math.abs(bells[s].axis[1]) > 0.95, 'on end'); assert.ok(bells[s].at[0] < j[s].hip[0] && bells[s].at[0] > j[s].knee[0], 'over the thigh'); }
  const first = (s) => during('back').find((m) => m.solved.joints[s].ankle[1] > 0.2).sec; assert.ok(first('R') + 0.5 < first('L'));
  const last = during('press', 'top', 'ready'); for (const m of last) for (const s of SIDES) assert.ok(off(m.solved.joints[s].ankle, last[0].solved.joints[s].ankle) < 0.001, 'feet planted for the press');
});
test('while he sits down and loads his thighs neither foot moves', () => {
  const at = way.at(0).solved.joints; for (const m of during('stand', 'sit', 'load', 'set')) for (const s of SIDES) assert.ok(off(m.solved.joints[s].ankle, at[s].ankle) < 0.002, `${s} at ${m.sec}`);
});
test('no joint goes further than a person\'s, no hand or foot misses, and nothing jumps', () => {
  for (const m of all) { assert.deepEqual(overLimit(readJoints(body.rig, m.solved)).map((r) => `${r.id}${r.side} ${r.reads.toFixed(0)} at ${m.sec}`), []); for (const s of SIDES) assert.ok(m.solved.off[s].ankle < 0.004 && m.solved.off[s].wrist < 0.004, `${s} at ${m.sec}`); }
  const h = 1 / 30; let a = way.at(0); for (let t = h; t < way.total; t += h) {
    const b = way.at(t), p = a.solved.joints, q = b.solved.joints; for (const k of ['hips', 'neck', 'crown']) assert.ok(off(p[k], q[k]) / h < 1.3, `${k} at ${t.toFixed(2)}: ${off(p[k], q[k]) / h}`);
    for (const s of SIDES) { for (const k of ['wrist', 'elbow', 'knee', 'ankle']) assert.ok(off(p[s][k], q[s][k]) / h < 1.3, `${s} ${k} at ${t.toFixed(2)}: ${off(p[s][k], q[s][k]) / h}`); assert.ok(off(a.bells[s].at, b.bells[s].at) / h < 1.1, `dumbbell ${s} at ${t.toFixed(2)}`); } a = b;
  }
});
test('the shoulders stay down: never nearer the head than they are in the press', () => {
  const low = ({ joints: j }, s) => { const v = j.neck.map((n, i) => n - j.hips[i]), l = Math.hypot(...v); return v.reduce((n, x, i) => n + (x / l) * (j.neck[i] - j[s].shoulder[i]), 0); };
  const own = low(perform(lift, body, { brace: false }).by(0), 'L'); for (const m of all) for (const s of SIDES) assert.ok(low(m.solved, s) > own - 0.004, `${s} at ${m.sec}: ${low(m.solved, s)} against ${own}`);
});
test('he rests on the pad and not in it, and the head comes down onto it', () => {
  const over = (p) => p[0] > -0.33 && p[0] < 0.93 && Math.abs(p[2]) < 0.14, back = skinOf(body, /spine|pelvis|root|shoulder|clavicle/, { every: 2 }), head = skinOf(body, /head|neck/, { every: 2 });
  for (const m of during('load', 'set', 'back', 'feet', 'ready', 'press')) { const d = lowest(back, m, over) - BENCH.top; assert.ok(d > -0.016 && d < 0.002, `${d} at ${m.sec}`); }
  for (const m of all) assert.ok(lowest(head, m, over) - BENCH.top > -0.01, `head at ${m.sec}`); assert.ok(lowest(head, way.moment('feet', 1), over) - BENCH.top < 0.03);
});
test('the biggest dumbbells never go through him, each other, the pad or the floor', () => {
  const skin = skinOf(body, /^(?!.*(finger|wrist|hand|metacarpal|lowerarm))/, { every: 4 }), SOFT = 0.014; // a thigh gives a little under a plate
  for (const m of all) {
    assert.ok(off(m.bells.L.at, m.bells.R.at) > 0.206, `each other at ${m.sec}`); const pts = skin.at(m.solved);
    for (const s of SIDES) { const { at, axis } = m.bells[s];
      for (const [r, , to] of DIALED) assert.ok(at[1] - to * Math.abs(axis[1]) - r * Math.sqrt(1 - axis[1] ** 2) > 0, `floor at ${m.sec}`);
      for (const p of pts) { const v = p.map((x, i) => x - at[i]), a = Math.abs(v.reduce((n, x, i) => n + x * axis[i], 0)), round = Math.hypot(...v.map((x, i) => x - axis[i] * v.reduce((n, y, k) => n + y * axis[k], 0))); for (const [r, from, to] of DIALED) if (a > from && a < to) assert.ok(r - round < SOFT || DIALED.at(-1)[2] - a < SOFT, `${s} at ${m.sec} by ${(100 * (r - round)).toFixed(1)} cm`); }
      for (const [r, from, to] of DIALED) for (const e of [from, to, -from, -to]) for (let i = 0; i < 12; i++) { const c = at.map((x, k) => x + axis[k] * e), u = [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)], n = Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], d = n.reduce((q, x, k) => q + x * axis[k], 0), t = n.map((x, k) => x - d * axis[k]), l = Math.hypot(...t), T = t.map((x) => x / l), B = [axis[1] * T[2] - axis[2] * T[1], axis[2] * T[0] - axis[0] * T[2], axis[0] * T[1] - axis[1] * T[0]], q = c.map((x, k) => x + r * (u[0] * T[k] + u[1] * B[k]));
        assert.ok(!(q[1] < BENCH.top && q[1] > BENCH.top - BENCH.thick && Math.abs(q[2]) < BENCH.wide / 2 - 0.002 && q[0] > -BENCH.seat && q[0] < BENCH.back), `pad, ${s} at ${m.sec}`); }
    }
  }
});

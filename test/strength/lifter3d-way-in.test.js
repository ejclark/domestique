/** Getting into the split squat from one knee (src/lifter3d/way-in/): it ends in the lift's own stance, nothing slides, and a person can do it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { skinOf } from '../../src/lifter3d/lifts/skin.js';
import { readJoints, overLimit } from '../../tools/lifter3d/limits.js';
import { DIALED } from '../../src/lifter3d/lifts/where.js';
import { add, turn } from '../../src/lifter3d/maths.js';
import { kneelIn } from '../../src/lifter3d/way-in/split-squat.js';
import { lessonOf, partsOf } from '../../src/lifter3d/way-in/lesson.js';
import { moments } from '../../tools/lifter3d/way-in.mjs';

const body = await readBody(), lift = (await loadLifts(['split-squat']))['split-squat'], way = kneelIn(body, lift), off = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const from = (id) => way.steps.find((s) => s.id === id).from, all = Array.from({ length: Math.floor(way.total * 20) }, (_, i) => ({ sec: i / 20, ...way.at(i / 20) }));
const leanOf = ({ joints: { L } }) => (Math.atan2(L.ankle[0] - L.knee[0], L.knee[1] - L.ankle[1]) * 180) / Math.PI;

test('from the knee down to the last picture both feet stay where the lift has them', () => {
  const last = perform(lift, body, { brace: false }).by(1), own = last.joints, ball = (s) => add(s.joints.R.ankle, turn(s.feet.R, [-0.0053, -0.0715, 0.135])); // the back heel may rise over it
  for (const m of all) { assert.ok(off(m.solved.joints.L.ankle, own.L.ankle) < 0.001, `front foot at ${m.sec}`); if (m.sec > from('knelt')) assert.ok(off(ball(m.solved), ball(last)) < 0.004, `back foot at ${m.sec}`); }
  assert.ok(off(way.at(way.total).solved.joints.hips, own.hips) < 1e-6, 'it ends at the lift\'s own bottom');
});
test('on his knee: the knee is on the floor and under the hip, and the front shin leans as it does in the rep', () => {
  const knee = skinOf(body, /lowerleg|upperleg|knee/, { every: 1 }), low = Math.min(...knee.at(way.kneel).map((p) => p[1])), { R } = way.kneel.joints;
  assert.ok(low < 0 && low > -0.008, `${low}`); assert.ok(Math.abs(R.knee[0] - R.hip[0]) < 0.03, `${R.knee[0] - R.hip[0]}`); assert.ok(Math.abs(leanOf(way.kneel) - leanOf(way.at(way.total).solved)) < 1);
});
test('no joint goes further than a person\'s, no hand or foot misses, and nothing jumps', () => {
  for (const m of all) assert.deepEqual(overLimit(readJoints(body.rig, m.solved)).map((r) => `${r.id}${r.side} ${r.reads.toFixed(0)} at ${m.sec}`), []);
  for (const m of all) for (const s of ['L', 'R']) assert.ok(m.solved.off[s].ankle < 0.004 && m.solved.off[s].wrist < 0.004, `${s} at ${m.sec}`);
  const h = 1 / 60; for (let t = h; t < way.total; t += h) { const [a, b] = [way.at(t - h), way.at(t)]; for (const s of ['L', 'R']) { for (const n of ['wrist', 'knee', 'ankle', 'hip']) assert.ok(off(a.solved.joints[s][n], b.solved.joints[s][n]) / h < 1.8, `${s} ${n} at ${t}`); assert.ok(off(a.bells[s].at, b.bells[s].at) / h < 0.8, `dumbbell ${s} at ${t}`); } }
});
test('the dumbbells wait on the floor, then hang in his hands, and never go through the floor or his legs', () => {
  const skin = skinOf(body, /upperleg|lowerleg|foot|pelvis|knee/, { every: 5 });
  for (const m of all) for (const s of ['L', 'R']) {
    const { at, axis } = m.bells[s]; for (const [r, , to] of DIALED) assert.ok(at[1] - to * Math.abs(axis[1]) - r * Math.sqrt(1 - axis[1] ** 2) > -0.002, `floor at ${m.sec}`);
    if (m.sec >= from('take')) assert.ok(off(at, m.solved.grip[s].at) < 0.014, `in his hand at ${m.sec}`); else assert.deepEqual(at, way.rest[s].at);
    for (const p of skin.at(m.solved)) { const v = p.map((x, i) => x - at[i]), a = v.reduce((n, x, i) => n + x * axis[i], 0), round = Math.hypot(...v.map((x, i) => x - axis[i] * a)); assert.ok(Math.abs(a) > 0.21 || round > 0.103, `leg at ${m.sec}`); }
  }
});
test('the pictures asked for: a list, or every frame', () => { assert.deepEqual(moments({ at: '1,2.5', total: 9 }), [1, 2.5]); assert.deepEqual(moments({ fps: 2, total: 1.6 }), [0, 0.5, 1]); });
test('the weights are there from the first moment: an outline of light until he bends for them, iron in his hands, light again on the floor', () => {
  const parts = partsOf('split-squat'), lesson = Object.fromEntries(parts.map((p) => [p, lessonOf(way, p)])), solid = (p, t) => lesson[p].at(t).solid, end = (p) => solid(p, lesson[p].sec);
  assert.deepEqual([solid('kneel', 0), end('kneel'), solid('take', 0), end('take'), solid('stand', 0), end('freeze'), solid('put', 0), end('put'), solid('out', 0)], [0, 0, 0, 1, 1, 1, 1, 0, 0]);
  for (const p of parts) { const l = lesson[p]; for (let t = 0; t <= l.sec; t += 0.02) { const m = l.at(t), held = ['L', 'R'].some((s) => off(m.bells[s].at, way.rest[s].at) > 1e-6); if (held) assert.equal(m.solid, 1, `${p} at ${t.toFixed(2)}: never an outline in his hands`); assert.equal(l.at(t, { empty: true }).solid, 0); } }
  for (const [a, b] of [['kneel', 'take'], ['take', 'stand'], ['freeze', 'put'], ['put', 'out']]) { assert.equal(end(a), solid(b, 0), `${a} to ${b}`); for (const s of ['L', 'R']) assert.ok(off(lesson[a].at(lesson[a].sec).bells[s].at, lesson[b].at(0).bells[s].at) < 0.004, `${a} to ${b}: they stay where they are`); }
});
test('where they wait, neither the back knee nor a foot can come down on them', () => {
  const skin = skinOf(body, /lowerleg|foot|knee/, { every: 2 }), l = lessonOf(way, 'kneel'), clear = 0.103 + 0.02;
  for (let t = 0; t <= l.sec; t += 0.05) for (const p of skin.at(l.at(t).solved)) for (const s of ['L', 'R']) { const [x, y, z] = way.rest[s].at, far = Math.hypot(p[1] - y, p[2] - z); if (Math.abs(p[0] - x) < 0.21) assert.ok(far > clear, `${s} at ${t.toFixed(2)}: ${((far - 0.103) * 100).toFixed(1)} cm from its plates`); }
});

/** Getting onto the bench for a press (src/lifter3d/way-in/lie-back.ts): it ends in the lift's own first moment, nothing slides or jumps, and a person can do it. */
import { ELBOWS } from '../../src/lifter3d/drift.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mts';
import { loadLifts } from '../../src/lifter3d/lifts/index.ts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { skinOf } from '../../src/lifter3d/lifts/skin.ts';
import { readJoints, overLimit } from '../../tools/lifter3d/limits.ts';
import { add, turn } from '../../src/lifter3d/maths.ts';
import { lying, PRESS } from '../../src/lifter3d/poses.ts';
import { DIALED } from '../../src/lifter3d/lifts/where.ts';
import { BENCH } from '../../src/lifter3d/bench.ts';
import { lieBack, DOWN } from '../../src/lifter3d/way-in/lie-back.ts';
import { downSolid, downMs, putsDown } from '../../src/strength/put-down.ts';
import { roundsOf, withWay, WAITS, PACE } from '../../src/lifter3d/rounds.ts';
import { filmRounds, ENDS, FIRST } from '../../src/strength/rounds-film.ts';
import { cuts } from '../../src/lifter3d/live.ts';

const body = await readBody(), lift = (await loadLifts(['db-bench']))['db-bench'], way = lieBack(body, lift), off = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const SIDES = ['L', 'R'], step = (id) => way.steps.find((s) => s.id === id), RATE = 15, all = Array.from({ length: Math.floor(way.total * RATE) }, (_, i) => ({ sec: i / RATE, ...way.at(i / RATE) }));
const during = (...ids) => all.filter((m) => ids.includes(m.step)), lowest = (skin, m, keep: (...a: any[]) => any = () => true) => Math.min(...skin.at(m.solved).filter(keep).map((p) => p[1]));

test('it ends lying as the press starts, arms long, and the rep before it is the press\'s own', () => {
  const rep = perform(lift, body, { brace: false }), end = way.at(way.total).solved.joints, start = rep.by(0).joints;
  for (const k of ['hips', 'neck', 'crown']) assert.ok(off(end[k], start[k]) < 0.001, k);
  for (const s of SIDES) for (const k of ['wrist', 'elbow', 'shoulder', 'knee', 'ankle']) assert.ok(off(end[s][k], start[s][k]) < 0.001, `${s} ${k}`);
  assert.equal(way.at(0).k, null); assert.equal(way.moment('ready', 0.5).k, 1); assert.equal(way.at(way.total).k, 0);
});
test('he does it in the order it is taught: picks both up from the floor, sits, stands them on his thighs, the right knee and then the left, both feet down, then up', () => {
  assert.deepEqual(way.steps.map((s) => s.id), ['empty', 'reach', 'take', 'lift', 'stand', 'sit', 'load', 'set', 'back', 'feet', 'ready', 'press', 'top']);
  const { solved: { joints: j }, bells } = way.moment('set', 0.5); for (const s of SIDES) { assert.ok(Math.abs(bells[s].axis[1]) > 0.95, 'on end'); assert.ok(bells[s].at[0] < j[s].hip[0] && bells[s].at[0] > j[s].knee[0], 'over the thigh'); }
  const first = (s) => during('back').find((m) => m.solved.joints[s].ankle[1] > 0.2).sec; assert.ok(first('R') + 0.5 < first('L'));
  const last = during('press', 'top', 'ready'); for (const m of last) for (const s of SIDES) assert.ok(off(m.solved.joints[s].ankle, last[0].solved.joints[s].ankle) < 0.001, 'feet planted for the press');
});
test('while he sits down and loads his thighs neither foot moves', () => {
  const at = way.at(0).solved.joints; for (const m of during('empty', 'reach', 'take', 'lift', 'stand', 'sit', 'load', 'set')) for (const s of SIDES) assert.ok(off(m.solved.joints[s].ankle, at[s].ankle) < 0.002, `${s} at ${m.sec}`);
});
/** Q: "How do I get two dumbbells from the floor to over my chest?" They lie beside his feet; he folds down to them, and they come along only once his fingers are round them. */
test('the dumbbells lie on the floor until he has them: he folds down with a long arm and a back that stays nearly flat, over the seat and not on it', () => {
  for (const m of during('empty', 'reach')) for (const s of SIDES) assert.deepEqual([m.bells[s].at, m.bells[s].axis], [way.rest[s].at, way.rest[s].axis], `still there at ${m.sec}`);
  const { solved: low, bells } = way.moment('take', 1), j = low.joints, seat = skinOf(body, /pelvis|root|upperleg01/, { every: 2 }); for (const s of SIDES) { assert.ok(Math.abs(bells[s].at[1] - DIALED[0][0]) < 0.005, 'he takes it where it lies'); assert.ok(off(low.grip[s].at, bells[s].at) < 0.015, 'in his hand'); assert.ok(off(j[s].shoulder, j[s].wrist) > 0.94 * off(way.at(0).solved.joints[s].shoulder, way.at(0).solved.joints[s].wrist), 'a long arm'); }
  const on = (p) => p[0] > -BENCH.seat && Math.abs(p[2]) < BENCH.wide / 2; for (const m of during('reach', 'take', 'lift')) assert.ok(lowest(seat, m, on) > BENCH.top, `over the seat at ${m.sec}`);
  assert.ok(way.moment('lift', 0.6).bells.L.at[1] > 0.3); assert.equal(way.moment('lift', 0.6).bells.L.palm, undefined, 'from then on it is his hand that has it');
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
test('his shoes go round the pad, never into it, and never seem to stand on it', () => {
  const workout = lieBack(body, { id: 'db-bench', pose: (k) => lying(k, { ...PRESS, open: ELBOWS['db-bench'].good }) }), over = (w) => all.map((m) => ({ sec: m.sec, ...w.at(m.sec) })).filter((m) => ['back', 'feet'].includes(m.step)); // the running workout stands his feet a little nearer
  for (const m of [way, workout].flatMap(over)) for (const s of SIDES) for (const z of [-0.05, 0.02, 0.1, 0.18]) for (const x of [-0.04, 0.04]) {
    const [a, y, b] = add(m.solved.joints[s].ankle, turn(m.solved.feet[s], [x, -0.0715, z])); if (a < -BENCH.seat - 0.02 || Math.abs(b) > BENCH.wide / 2 + 0.005 || y < 0.15) continue; // low enough: under the seat, beside its foot
    assert.ok(y > BENCH.top + 0.08, `${s} shoe ${(100 * (y - BENCH.top)).toFixed(0)} cm over the pad at ${m.sec}`);
  }
});
test('the biggest dumbbells never go through him, each other, the pad or the floor', () => {
  const skin = skinOf(body, /^(?!.*(finger|wrist|hand|metacarpal|lowerarm))/, { every: 4 }), SOFT = 0.014; // a thigh gives a little under a plate
  for (const m of all) {
    assert.ok(off(m.bells.L.at, m.bells.R.at) > 0.206, `each other at ${m.sec}`); const pts = skin.at(m.solved);
    for (const s of SIDES) { const { at, axis } = m.bells[s];
      for (const [r, , to] of DIALED) assert.ok(at[1] - to * Math.abs(axis[1]) - r * Math.sqrt(1 - axis[1] ** 2) > 0, `floor at ${m.sec}`);
      for (const p of pts) { if (Math.abs(p[0] - at[0]) > 0.24 || Math.abs(p[1] - at[1]) > 0.24 || Math.abs(p[2] - at[2]) > 0.24) continue; const v = p.map((x, i) => x - at[i]), a = Math.abs(v.reduce((n, x, i) => n + x * axis[i], 0)), round = Math.hypot(...v.map((x, i) => x - axis[i] * v.reduce((n, y, k) => n + y * axis[k], 0))); for (const [r, from, to] of DIALED) if (a > from && a < to) assert.ok(r - round < SOFT || DIALED.at(-1)[2] - a < SOFT, `${s} at ${m.sec} by ${(100 * (r - round)).toFixed(1)} cm`); }
      for (const [r, from, to] of DIALED) for (const e of [from, to, -from, -to]) for (let i = 0; i < 12; i++) { const c = at.map((x, k) => x + axis[k] * e), u = [Math.cos(i * Math.PI / 6), Math.sin(i * Math.PI / 6)], n = Math.abs(axis[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], d = n.reduce((q, x, k) => q + x * axis[k], 0), t = n.map((x, k) => x - d * axis[k]), l = Math.hypot(...t), T = t.map((x) => x / l), B = [axis[1] * T[2] - axis[2] * T[1], axis[2] * T[0] - axis[0] * T[2], axis[0] * T[1] - axis[1] * T[0]], q = c.map((x, k) => x + r * (u[0] * T[k] + u[1] * B[k]));
        assert.ok(!(q[1] < BENCH.top && q[1] > BENCH.top - BENCH.thick && Math.abs(q[2]) < BENCH.wide / 2 - 0.002 && q[0] > -BENCH.seat && q[0] < BENCH.back), `pad, ${s} at ${m.sec}`); }
    }
  }
});

test('in the rest before the first press he gets onto the bench once, and then the slow rounds go as they always did', () => {
  const sec = way.total, plain = roundsOf('db-bench'), r = roundsOf('db-bench', { way: sec }), begins = WAITS + sec + PACE.swing;
  assert.equal(r.sec, plain.sec + begins); assert.deepEqual(r.steps, plain.steps);
  for (const t of [-20, 0, WAITS]) assert.equal(r.at(t).on, 0, 'he stands there and waits'); assert.ok(Math.abs(r.at(5).on - (5 - WAITS)) < 1e-9); assert.equal(r.at(5).step, -1);
  for (let t = 0; t < WAITS + sec; t += 0.5) assert.deepEqual(r.at(t).cam, ['on', 'on'], 'the camera stands still');
  assert.deepEqual(r.at(begins - 0.7).cam, ['on', plain.at(-0.5).cam[1]]); assert.equal(r.at(begins - 0.7).on, undefined); for (const t of [0.1, 9, 30]) { const [a, b] = [r.at(begins + t), plain.at(t)]; assert.deepEqual([a.step, a.cam, a.done], [b.step, b.cam, b.done]); for (const k of ['k', 'u', 'blades', 'share', 'go']) assert.ok(Math.abs(a[k] - b[k]) < 1e-6, k); }
  let was = r.at(0); for (let t = 0; t < r.sec + 3; t += 1 / 30) { const m = r.at(t); assert.ok(!cuts({ round: was }, { round: m }), `cut at ${t}`); was = m; }
});
test('a rest too short for all of it: one round after the way before two without it, and no way at all where only the steps fit', () => {
  const sec = way.total, whole = roundsOf('db-bench', { way: sec }).sec, one = roundsOf('db-bench', { way: sec, room: whole - 1 }); assert.equal(one.rounds, 1); assert.ok(one.gets);
  assert.equal(roundsOf('db-bench', { way: sec, room: 20 }).gets, undefined); assert.equal(roundsOf('db-bench', { way: sec, one: true }).gets, undefined, 'between two sets he is there already'); assert.equal(roundsOf('db-bench', { way: sec, room: 5 }), null);
});
test('a step tapped while he is still sitting: he goes and comes, he never leaps down', () => {
  const r = withWay(roundsOf('db-bench'), way.total), mid = { round: r.at(4) }; assert.ok(cuts(mid, { round: r.at(30) })); assert.ok(cuts(mid, {})); assert.ok(cuts({ round: r.at(30) }, mid)); assert.ok(!cuts(null, mid)); assert.ok(!cuts({}, {}));
});
test('the page asks for it before a lift\'s first set of the day, and only while the lift is still being taught', () => {
  const asked = [], ask = (ex, { getsOn, ...o }) => { asked.push(getsOn); return roundsOf(ex, { ...o, way: getsOn ? way.total : 0 }); };
  const f = filmRounds('db-bench', { room: 90, first: true }, ask); assert.ok(f.clock.gets); assert.equal(f.step(5), -1, 'no line of the list is lit while he gets on'); assert.equal(f.solid(5).round.on, 5 - WAITS); assert.equal(f.at(5), 0);
  assert.ok(Math.abs(f.tOf(ENDS) - f.sec) < 1e-9, 'it is over when the rest is'); assert.ok(f.part <= 90 - FIRST, 'and fits in a rest of a minute and a half');
  assert.equal(filmRounds('db-bench', { room: 90 }, ask).clock.gets, undefined); assert.equal(filmRounds('db-bench', { room: 90, same: true, first: true }, ask).clock.gets, undefined); assert.equal(filmRounds('db-bench', { level: 3, first: true }, ask), null);
  assert.deepEqual(asked, [true, false, false]);
});

/** Q: "Would be nice if you showed the weights to the chest and the knees up" while the coach says it. The way in, the other end first, once, and he stays sitting. */
test('after the last rep of a bench press the weights come to his chest, the knees come up under them and he sits up with them on his thighs, as a person can', async () => {
  const lifts = await loadLifts(['db-bench', 'close-press']), h = 1 / 30;
  for (const id of ['db-bench', 'close-press']) {
    const w = lieBack(body, lifts[id]), rep = perform(lifts[id], body, { brace: false }).by(0), last = DOWN[0] + DOWN[1]; assert.equal(downMs(id), last * 1000, 'the rest waits for it');
    for (const s of SIDES) assert.ok(off(w.down(0).solved.joints[s].wrist, rep.joints[s].wrist) < 0.001, 'it begins where the rep ends');
    assert.equal(w.down(DOWN[0]).k, 1); const sits = w.down(60), { joints: j } = sits.solved; assert.equal(sits.step, 'set'); assert.ok(j.neck[1] - j.hips[1] > 0.4, 'he sits up'); for (const s of SIDES) assert.ok(sits.bells[s].at[0] < j[s].hip[0] && sits.bells[s].at[0] > j[s].knee[0], 'on his thighs');
    const knees = w.down(DOWN[0] + DOWN[1] * 0.35).solved.joints; assert.ok(knees.L.knee[1] > knees.L.hip[1] + 0.1, 'the knees are up before he is');
    let a = w.down(0).solved; for (let t = h; t < last + 0.5; t += h) { const { solved: b } = w.down(t); assert.deepEqual(overLimit(readJoints(body.rig, b)), [], `${id} at ${t.toFixed(1)}`); for (const s of SIDES) for (const k of ['wrist', 'elbow', 'knee', 'ankle']) assert.ok(off(a.joints[s][k], b.joints[s][k]) / h < 1.6, `${id} ${s} ${k} at ${t.toFixed(2)}`); a = b; }
  }
  assert.equal(downSolid('db-bench', 2).down, 2); assert.equal(downSolid('incline-press', 2).down, undefined, 'on a tilted bench he can\'t yet'); assert.ok(putsDown('incline-press'));
  assert.equal(cuts({ k: 0 }, { k: 0, down: 0 }), false, 'from the last rep into it without a cut'); assert.equal(cuts({ k: 1, down: 5 }, { k: 0 }), true, 'he doesn\'t fall back down');
});

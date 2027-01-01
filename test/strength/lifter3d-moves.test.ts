/** The gentle moves of a rest (src/lifter3d/moves): poses a person can take, the order Eric agreed to (well, the mistake, close by with the muscle lit), and a light that lies on the muscle it names. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from '../../tools/lifter3d/lifts/measure.mts';
import { perform } from '../../src/lifter3d/lifts/move.ts';
import { readJoints, overLimit } from '../../tools/lifter3d/limits.ts';
import { skinOf } from '../../src/lifter3d/lifts/skin.ts';
import { len, sub } from '../../src/lifter3d/maths.ts';
import { MOVES, PACE, isMove, loadMove, moveAt } from '../../src/lifter3d/moves/index.ts';
import { FILES } from '../../src/lifter3d/lifts/index.ts';
import { existsSync } from 'node:fs';
import { standIn } from '../../src/strength/how-pics.ts';
import { gentle } from '../../src/strength/gentle.ts';

const ids = Object.keys(MOVES), moves = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await loadMove(id)]))), shows = Object.fromEntries(ids.map((id) => [id, perform(moves[id], body)]));
const stretches = ids.filter((id) => MOVES[id].glow), KS = [0, 0.25, 0.5, 0.75, 1];

test('no move is a lift, and each file says its own name', () => { for (const id of ids) { assert.equal(moves[id].id, id); assert.ok(isMove(id) && !FILES.includes(id)); } assert.ok(!isMove('curl')); });
test('every joint stays inside what a person can do, right and in the mistake, and hands and feet reach their places', () => {
  const wrong = []; for (const id of ids) for (const off of [0, 1]) for (const k of KS) {
    const s = shows[id].by(k, 0, 1, null, 0, off); for (const o of overLimit(readJoints(body.rig, s))) wrong.push(`${id} at ${k}: ${o.side} ${o.joint} ${o.way} ${o.reads.toFixed(0)}`);
    for (const d of ['L', 'R']) if (Math.max(s.off[d].wrist, s.off[d].ankle) > 0.004) wrong.push(`${id} at ${k}: ${d} misses by ${Math.max(s.off[d].wrist, s.off[d].ankle)}`);
  } assert.deepEqual(wrong, []);
});
test('a knee that is down lies on the floor all the way, and stays where it is', () => {
  for (const id of stretches) { const skin = skinOf(body, /^(lowerleg0|upperleg02|knee)\S*L$/, { every: 1 }), at = KS.map((k) => shows[id].by(k)); for (const s of at) { const low = Math.min(...skin.at(s).map((p) => p[1])); assert.ok(low > -0.02 && low < 0.02, `${id}: ${low}`); assert.ok(len(sub(s.joints.L.knee, at[0].joints.L.knee)) < 0.02, `${id}: the knee slides`); } }
});
test('the hip hold opens the kneeling hip, and in its mistake far less; the ankle rock folds the front ankle with the heel down, and in its mistake the heel comes up', () => {
  const hip = (s) => readJoints(body.rig, s).L.hip.fold, H = shows['hip-hold'], [from, held, off] = [H.by(0), H.by(1), H.by(1, 0, 1, null, 0, 1)].map(hip); assert.ok(from - held > 15, `${from} to ${held}`); assert.ok(off - held > 12, `the mistake: ${off}`);
  const A = shows['ankle-rock'], folds = (s) => readJoints(body.rig, s).R.ankle.up; assert.ok(folds(A.by(1)) - folds(A.by(0)) > 12); assert.ok(A.by(1, 0, 1, null, 0, 1).joints.R.ankle[1] - A.by(1).joints.R.ankle[1] > 0.03); assert.ok(Math.abs(A.by(1).joints.R.ankle[1] - A.by(0).joints.R.ankle[1]) < 0.001);
});
test('the hip hold and the ankle rock are one stance: nobody gets up between them', () => { const [a, b] = ['hip-hold', 'ankle-rock'].map((id) => shows[id].by(0).joints); assert.ok(Math.abs(a.R.ankle[0] - b.R.ankle[0]) < 0.01 && Math.abs(a.L.knee[1] - b.L.knee[1]) < 0.01); });
test('well first, then the mistake, then well again and close by with the muscle lit; the second time there is no mistake', () => {
  for (const id of stretches) {
    const at = (t, o?) => moveAt(id, t, o); assert.deepEqual([0, 5, 12].map((t) => at(t).part), ['in', 'wrong', 'hold']);
    for (let t = 0; t <= PACE.in; t += 0.25) { const m = at(t); assert.equal(m.drift, 0); assert.equal(m.lit, 0); assert.equal(m.near, 0); }
    assert.ok(at(5.5).drift > 0.95 && at(5.5).lit === 0, 'the muscle is not lit on the mistake'); assert.ok(at(8).drift < 0.01); assert.equal(at(10).near, 1); assert.ok(at(19).lit > 0.4);
    for (let t = 0; t <= 20; t += 0.25) assert.equal(at(t, { taught: true }).drift, 0); assert.equal(at(5, { taught: true }).part, 'hold');
    let was = at(0); for (let t = 1 / 30; t <= 20; t += 1 / 30) { const m = at(t); for (const n of ['k', 'drift', 'near', 'lit']) assert.ok(Math.abs(m[n] - was[n]) < 0.09, `${id}: ${n} jumps at ${t}`); was = m; }
  }
  assert.ok(moveAt('hip-hold', 9).k === 1 && moveAt('hip-hold', 19.9).k === 1, 'a hold is held'); const ks = Array.from({ length: 60 }, (_, i) => moveAt('ankle-rock', 8 + i / 5).k); assert.ok(Math.min(...ks) < 0.2 && Math.max(...ks) > 0.95, 'a rock rocks');
});
test('the light lies on his skin, over the muscle that is named, on the side that is named', () => {
  const near = (p) => { let best = 9; for (let i = 0; i < body.pos.length; i += 3) best = Math.min(best, Math.hypot(body.pos[i] - p[0], body.pos[i + 1] - p[1], body.pos[i + 2] - p[2])); return best; };
  for (const id of stretches) { const { glow, side } = MOVES[id]; assert.ok(['L', 'R'].includes(side)); assert.equal(glow.path.length, 4); for (const p of glow.path) assert.ok(near(p) < glow.wide * 0.6, `${id}: ${p} is ${near(p).toFixed(3)} from his skin`); }
  const { hip } = shows['hip-hold'].by(1).joints.L; assert.ok(MOVES['hip-hold'].near(shows['hip-hold'].by(1).joints).some((p) => len(sub(p, hip)) < 0.45));
});

test('where he cannot be drawn live, each move has two pictures of him, in the tank and without it', () => {
  for (const id of Object.keys(MOVES)) for (const folder of ['', 'bare/']) for (const w of ['in', 'held']) assert.ok(existsSync(new URL(`../../src/lifter3d/moves/stills/${folder}${id}-${w}.webp`, import.meta.url)), `${folder}${id}-${w}`);
  assert.match(standIn(gentle('hip-hold'), 0), /hip-hold-in\.webp" [^>]*opacity="1"[^]*hip-hold-held\.webp" [^>]*opacity="0"/);
  assert.match(standIn(gentle('hip-hold'), 1), /hip-hold-held\.webp" [^>]*opacity="1"/);
});

test('the cross of a mistake is on the part that goes wrong: behind the hip, at the heel, along the back', () => {
  const j = (id) => shows[id].by(1, 0, 1, null, 0, 1).joints, x = (id) => MOVES[id].cross(j(id));
  const front = (id) => Math.sign(j(id).R.knee[0] - j(id).hips[0]); // which way he faces
  assert.ok((x('hip-hold')[0] - j('hip-hold').hips[0]) * front('hip-hold') < -0.08);
  assert.ok((x('ankle-rock')[0] - j('ankle-rock').R.ankle[0]) * front('ankle-rock') < 0);
  assert.ok(x('bench-reach')[1] > (j('bench-reach').hips[1] + j('bench-reach').L.shoulder[1]) / 2);
});

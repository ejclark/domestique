/** Q: "Do his legs and arms stay straight on their own line, all the way through the rep?" At the top of a leg extension his thighs and shins rolled inward by 20 degrees, and every check passed: each looked at one moment, and none at a nearly straight limb. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { repOf, looseRep, rolls, tooFar } from '../../tools/lifter3d/lifts/roll.mjs';
import { LIFTS, FILES, loadLifts } from '../../src/lifter3d/lifts/index.js';
import { onLegPiece } from '../../src/lifter3d/leg-lifts.js';
import { liftFor } from '../../src/lifter3d/lift.js';
import { ELBOWS, FINE } from '../../src/lifter3d/drift.js';
import { add, sub, mul, dot, cross, unit, between } from '../../src/lifter3d/maths.js';
import { camera } from '../../src/lifter3d/swing.js';
import { SPOTS } from '../../src/lifter3d/spots.js';
import { partsOf } from '../../src/lifter3d/rounds.js';

const body = await readBody(); await loadLifts();
const told = (rows) => tooFar(rows).map((r) => `${r.side} ${r.what}: ${r.reads.toFixed(1)}, up to ${r.most}`);
/** Last night's leg extension: the shin hung straight down while the thigh went a little out, so near the top the knee's plane was made of that alone. */
const hung = (p, s) => ({ ...p, legs: Object.fromEntries(['L', 'R'].map((d) => { const { hip, knee, ankle } = s.joints[d], to = [ankle[0], ankle[1], knee[2]]; return [d, { ...p.legs[d], ankle: to, pole: sub(knee, mul(add(hip, to), 0.5)) }]; })) });

test('no limb of any lift rolls, opens sideways or points its toes away from its kneecap, right or wrong', () => {
  const bad = []; for (const id of FILES) for (const off of onLegPiece(LIFTS[id]).wrong ? [0, 1] : [0]) for (const m of told(rolls(repOf(LIFTS[id], body, off), body))) bad.push(`${id}${off ? ', the mistake' : ''}: ${m}`);
  assert.deepEqual(bad, []);
});
test('the leg extension as it was is caught here, and so are the arms that did the same', () => {
  assert.match(told(rolls(looseRep(LIFTS['leg-extension'], body, hung), body)).join(), /thigh rolls.*shin rolls|shin rolls.*thigh rolls/);
  for (const id of ['skull-crusher', 'ohp', 'face-pull', 'band-row']) assert.match(told(rolls(looseRep(LIFTS[id], body), body)).join(), /upper arm rolls/, id);
});
test('in a leg extension hip, knee and ankle stay in one plane from the bottom to the top', () => {
  const rows = rolls(repOf(LIFTS['leg-extension'], body), body); for (const r of rows.filter((x) => /thigh|shin|knee opens/.test(x.what))) assert.ok(r.reads < 0.3, `${r.side} ${r.what} ${r.reads}`);
});
test('the bench press opens its elbows as far wherever he is drawn, read off his arms: 52 to 55 at the bottom', async () => {
  const stage = { set() {}, words: () => '', lifter: { work() {}, tense() {} } }, live = await liftFor('db-bench', body, stage), rep = repOf(LIFTS['db-bench'], body), ribs = (s, d) => between(sub(s.joints[d].elbow, s.joints[d].shoulder), sub(s.joints.hips, s.joints.neck));
  for (const s of [rep.at(-1), live.solved(live.when.far)]) for (const d of ['L', 'R']) assert.ok(ribs(s, d) >= 52 && ribs(s, d) <= 55, `${d} ${ribs(s, d)}`);
  assert.ok(ELBOWS['db-bench'].good >= FINE.min && ELBOWS['db-bench'].good <= FINE.max);
  const n = 40, drawn = Array.from({ length: n + 1 }, (_, i) => live.solved((i / n) * live.when.far)); assert.deepEqual(told(rolls(drawn, body)), []);
});
test('seen from above, where the elbows are looked at, the weights of a bench press end over his shoulders in the picture too, not over his face', () => {
  const top = repOf(LIFTS['db-bench'], body)[0], { joints: j, grip } = top, { from, to, fov } = camera({ at: [0.35, 0.6, 0], tall: 2, ...SPOTS['db-bench'].spots[0].seat(top) }), ahead = unit(sub(to, from)), up = cross(unit(cross(ahead, [0, 1, 0])), ahead);
  const high = (p) => { const d = sub(p, from); return dot(d, up) / dot(d, ahead) / Math.tan((fov * Math.PI) / 360); }, [sh, crown, held] = [j.L.shoulder, j.crown, grip.L.at].map(high);
  assert.ok((held - sh) / (crown - sh) < 0.2, `the weights are ${(((held - sh) / (crown - sh)) * 100).toFixed(0)} hundredths of the way from his shoulders to the top of his head`);
});
/** Q: "Why are the weights tilted the other way?" Palms turned a little toward each other put the thumbs nearer his head and the little fingers nearer his feet; the bench press had it backwards, alone among the presses. */
test('in every press on his back the dumbbells tilt the way turned palms put them: the inner ends toward his head, the outer ones toward his feet', () => {
  for (const id of ['db-bench', 'incline-press', 'floor-press', 'close-press']) for (const s of repOf(LIFTS[id], body)) {
    const toHead = unit(sub(s.joints.neck, s.joints.hips)); for (const d of ['L', 'R']) { const a = s.grip[d].axis, outer = Math.sign(a[2]) === Math.sign(s.joints[d].shoulder[2]) ? a : mul(a, -1), tilt = dot(outer, toHead); assert.ok(tilt < -0.1, `${id} ${d}: the outer end is ${tilt.toFixed(2)} toward his head`); }
  }
});
test('a press on a bench is shown from his side, the way its sheet asks, and only the elbows from above', () => {
  for (const id of ['db-bench', 'incline-press', 'close-press']) { const { round, up } = SPOTS[id].main; assert.ok(Math.abs(round) <= 65 && up <= 25, `${id} ${round} ${up}`); }
  for (const id of ['db-bench', 'incline-press']) for (const p of partsOf(id)) assert.equal(p.view.up > 40, /elbows/i.test(p.say), `${id}: ${p.say}`);
});

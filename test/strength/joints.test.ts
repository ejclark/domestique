/**
 * Joint limits (round 9): no lift may draw a knee or an elbow bent backward or
 * folded past what a body can do, on any card, rep frame or way-in frame.
 * Eric saw inverted elbows and impossible bends; the shared causes were a bend
 * side set by hand in each move file (now taken from the facing in figure.ts
 * joints) and curls folded past the elbow's range. Front views and limbs marked
 * free (raised out of the side view's plane) are skipped.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.ts';
import { cardsOf, jointsOf, poseOf } from '../../src/strength/card.ts';
import { joints, JOINT_LIMITS } from '../../src/strength/figure.ts';
import { wayIn, wayPose } from '../../src/strength/getin.ts';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const ang = (u, v) => (Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI;
/** Degrees of flexion (+ = the way the joint folds) for each knee and elbow of a side-view pose. */
export function hinges(j) {
  const out: Loose = {};
  for (const s of ['near', 'far']) {
    const n = j[s];
    out[`${s} knee`] = ang(sub(n.knee, j.hip), sub(n.ankle, n.knee)) * j.face;
    out[`${s} elbow`] = -ang(sub(n.elbow, j.shoulder), sub(n.wrist, n.elbow)) * j.face;
  }
  return out;
}

/** Every side-view frame a lift can show: cards, the rep loop and the way-in loop. */
function frames(m) {
  const out = [];
  const front = (c) => (typeof c === 'number' ? m.cards.start : m.cards[c])?.view === 'front';
  for (const c of cardsOf(m)) if (!front(c)) out.push([c, poseOf(m, c), jointsOf(m, c)]);
  if (!front('start')) for (let i = 0; i <= 20; i++) { const p = poseOf(m, i / 20); out.push([`rep ${i / 20}`, p, joints(p)]); }
  const keys = wayIn(m);
  if (keys) for (let a = 0; a <= (keys.length - 1) * 10; a++) { const p = wayPose(m, a / 10); out.push([`way-in ${a / 10}`, p, joints(p)]); }
  return out;
}

test('no knee or elbow bends backward or past its range, on any card, rep frame or way-in frame', () => {
  const bad = [];
  for (const m of Object.values(MOVES)) {
    for (const [at, pose, j] of frames(m)) {
      if (!j.near?.knee) continue;
      for (const [k, deg] of Object.entries(hinges(j))) {
        const [side, part] = k.split(' ');
        if ((part === 'knee' ? pose.legs : pose.arms)[side].free) continue;
        const [lo, hi] = JOINT_LIMITS[part];
        if (deg < lo - 0.5 || deg > hi + 0.5) bad.push(`${m.id} ${at}: ${k} ${deg.toFixed(0)}°`);
      }
    }
  }
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} joints out of range`);
});

test('the hinge side comes from the facing: a move file can\'t bend a knee or elbow backward', () => {
  const base = { hip: [100, 98], lean: 0, legs: { near: { ankle: [110, 170], foot: 0, bend: 1 }, far: { ankle: [110, 170], foot: 0, bend: 1 } } };
  for (const face of [1, -1]) {
    for (const bend of [1, -1]) {
      const j = joints({ ...base, face, arms: { near: { wrist: [100 + 20 * face, 75], bend }, far: { wrist: [100 + 20 * face, 75], bend } } });
      const h = hinges(j);
      assert.ok(h['near elbow'] > 0 && h['near knee'] > 0, `face ${face}, file bend ${bend}: elbow ${h['near elbow'].toFixed(0)}°, knee ${h['near knee'].toFixed(0)}°`);
    }
  }
});

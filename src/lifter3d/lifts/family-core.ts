/** Shared words for the calf raises, the two lever lifts and the two floor lifts. Shape of a lift: index.ts; words for a pose: kit.ts. */
import { way, reachTo, openHand, onBall, legTo, BODY, JOINT } from './kit.ts';
import { add, sub, mul, mix, rad, unit, turn, qmul, about, align } from '../maths.ts';
import { sign, solve } from '../rig.ts';
import { skinOf, gap } from './skin.ts';
import { fingers } from './hands.ts';
import { settleOn } from './move.ts';

// ---- standing on the edge of a plate
/** The plate's flat top over the floor, metres, and how far in from its near edge the ball of the foot stands. */
export const PLATE = { top: 0.034, r: 0.225, in: 0.045 };
/** Where the plate lies when the ball of the foot is at x 0. */
export const plateAt = (z = 0) => [-(PLATE.r - PLATE.in), 0, z];
/** The heel's tilt through a calf raise, degrees: below the ball of the foot at 0, as high as it goes at 1. */
export const heelTilt = (k) => mix(-8, 36, k);

/** Thigh and shin of this body, metres, to a tenth of a millimetre: a leg this near to straight turns 1 mm into 5 degrees of knee. */
const LEG = [0.4222, 0.4419];
/** The straight leg he stands on: the ball stays put, the ankle turns over it, the knee keeps the same small bend. Answers the foot and the hips that go with it. */
export function calfLeg(s, k, pelvis, { out, hipX, hipsZ = 0, knee = 8, toes = 6 }) {
  const foot = onBall(s, 0, out, heelTilt(k), { toes, height: PLATE.top }), a = foot.ankle, j = turn(pelvis, [sign(s) * BODY.hipOut, JOINT[1], JOINT[2]]);
  const D = Math.sqrt(LEG[0] ** 2 + LEG[1] ** 2 + 2 * LEG[0] * LEG[1] * Math.cos(rad(knee)));
  const y = a[1] + Math.sqrt(D * D - (a[0] - hipX) ** 2 - (a[2] - hipsZ - j[2]) ** 2);
  return { leg: legTo(s, foot, { ahead: 1, up: 0, apart: 0.1 }), hips: [hipX - j[0], y - j[1], hipsZ] };
}
/** A palm lying on a wall: how far the wrist joint stands off it, metres, and how far the hand tips from upright, degrees, so that heel of the hand, fingers and thumb all touch. */
const PALM = { off: 0.047, tip: 10 };
/** The four fingers opened flat and the thumb beside the hand, fitted to his skin so each pad lies within 2 mm of the wall. */
const SPREAD = { bend: [[-14, -18, -8], [-16, -12, -7], [-12, -12, -9], [-10, -28, -15]], near: 0.5, thumb: 0, flat: -40 };
/** A palm flat on a wall at x, its wrist at height y, fingers up, elbow down and a little out. It stays put while he rises. Goes with palmsOnWall. */
export function onWall(s, x, y, out) {
  const c = Math.sin(rad(PALM.tip)), n = Math.cos(rad(PALM.tip));
  return reachTo([x + PALM.off, y, sign(s) * out], way(s, -0.35, -1, 0.35), openHand(way(s, c, n, 0.08), way(s, n, -c, 0), 0));
}
/** A lift's `hands`: opens the hands of these sides flat on the wall. */
export const palmsOnWall = (...sides) => (rig, solved) => sides.reduce((b, s) => fingers(rig, b, s, SPREAD), solved);

// ---- lying or sitting on something, with legs that hang free
const found = new WeakMap();
/** How high the hips go so his skin just rests on a pad: make(h) is the pose with the hips at height h. Found once a body and kept. */
export function restingAt(body, name, make, { bones, from, up = [0, 1, 0], inside, sunk = 0.012, start = 0.55 }: {bones: RegExp, from: number[], up?: number[], inside?: (p: number[]) => boolean, sunk?: number, start?: number}) {
  const seen = found.get(body) ?? found.set(body, {}).get(body); if (seen[name] !== undefined) return seen[name];
  const skin = skinOf(body, bones); let h = start;
  for (let n = 0; n < 5; n++) h -= (gap(skin.at(solve(body.rig, make(h))), from, up, inside) + sunk) / up[1];
  return (seen[name] = h);
}
/** Where the hips go so he touches more than one pad (seat and back): make(hips) is the pose with them there. Found once a body and kept. */
export function settledAt(body, name, make, rests, start) {
  const seen = found.get(body) ?? found.set(body, {}).get(body); if (seen[name]) return seen[name];
  const down = settleOn(body, rests); let hips = start;
  for (let n = 0; n < 6; n++) hips = down(make(hips)).pose.hips;
  return (seen[name] = hips);
}
/** A foot on the end of a shin that points along `shin`, its toes toward `toe`; pointed: degrees the toes point away, 0 square to the shin. */
export const footOn = (shin, toe, pointed = 0) => qmul(align([0, -1, 0], [0, 0, 1], shin, toe), about([1, 0, 0], pointed));
/** Where the hip joint of side s is for these hips. */
export const hipJoint = (s, hips, pelvis) => add(hips, turn(pelvis, [sign(s) * BODY.hipOut, JOINT[1], JOINT[2]]));
/** A leg by its bones' directions: thigh and shin (any length), toes toward `toe`. The knee goes where the thigh says. */
export function legBy(s, hips, pelvis, thigh, shin, toe, pointed) {
  const H = hipJoint(s, hips, pelvis), K = add(H, mul(unit(thigh), BODY.thigh)), A = add(K, mul(unit(shin), BODY.shin));
  return { ankle: A, pole: sub(K, mul(add(H, A), 0.5)), foot: footOn(shin, toe, pointed) };
}

// ---- the bench's leg lever: it turns about the knees, its roller stays at one place on the shins
/** Lever and roller from the solved legs. down: how far down the shin (0 knee, 1 ankle); side: +1 on the front of the shin, -1 on the calf's side; off: from the bone to the roller's middle; faces: -1 when he faces the head end. */
export const leverOn = ({ down = 0.8, off = 0.09, side = 1, faces = 1, ...more }: {down?: number, off?: number, side?: number, faces?: number, from?: number[]} = {}) => (solved) => {
  const { L, R } = solved.joints, mid = (n) => [(L[n][0] + R[n][0]) / 2, (L[n][1] + R[n][1]) / 2], K = mid('knee'), A = mid('ankle'), l = Math.hypot(A[0] - K[0], A[1] - K[1]), d = [(A[0] - K[0]) / l, (A[1] - K[1]) / l];
  // the front of a shin is on the left of the way it points when he faces the foot end
  const n = [d[1] * side * faces, -d[0] * side * faces], roller = [K[0] + d[0] * l * down + n[0] * off, K[1] + d[1] * l * down + n[1] * off];
  return { pivot: K, roller, plates: 0.022, gap: 0.027, peg: 0.55, ...more };
};

// ---- on the back on the floor
/** Where the hips go so the base of the neck stays at `neck` while the back rounds: the shoulders keep their place, the hips are what moves. */
export function hipsUnder(body, neck, pose) { return sub(neck, solve(body.rig, { ...pose, hips: [0, 0, 0] }).joints.neck); }
/** An arm resting on the floor beside him, palm down. */
export const armDown = (s, x, out, { y = 0.036, turnIn = 0.15 }: { y?: number; turnIn?: number } = {}) => reachTo([x, y, sign(s) * out], way(s, -0.2, 0.05, 1), openHand(way(s, 1, 0.13, -turnIn), way(s, 0.13, -1, -0.25), 0.06));

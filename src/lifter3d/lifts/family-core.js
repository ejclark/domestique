/** Shared words for the calf raises, the two lever lifts and the two floor lifts. Shape of a lift: index.js; words for a pose: kit.js. */
import { add, sub, mul, mix, clamp, smooth, rad, len, turn, SIDES, sign, facing, planted, way, swung, limb, reachTo, openHand, onBall, legTo, hipsAt, BODY } from './kit.js';

// ---- standing on the edge of a plate
/** The plate's flat top over the floor, metres, and how far in from its near edge the ball of the foot stands. */
export const PLATE = { top: 0.034, r: 0.225, in: 0.045 };
/** Where the plate lies when the ball of the foot is at x 0. */
export const plateAt = (z = 0) => [-(PLATE.r - PLATE.in), 0, z];
/** The heel's tilt through a calf raise, degrees: below the ball of the foot at 0, as high as it goes at 1. */
export const heelTilt = (k) => mix(-8, 36, k);

/** The straight leg he stands on: the ball stays put, the ankle turns over it, the knee keeps the same small bend. Answers the foot and the hips that go with it. */
export function calfLeg(s, k, pelvis, { out, hipX, hipsZ = 0, knee = 8, toes = 6 }) {
  const foot = onBall(s, 0, out, heelTilt(k), { toes, height: PLATE.top }), a = foot.ankle, j = turn(pelvis, [sign(s) * BODY.hipOut, -0.0069, -0.0108]);
  const D = Math.sqrt(BODY.thigh ** 2 + BODY.shin ** 2 + 2 * BODY.thigh * BODY.shin * Math.cos(rad(knee)));
  const y = a[1] + Math.sqrt(D * D - (a[0] - hipX) ** 2 - (a[2] - hipsZ - j[2]) ** 2);
  return { leg: legTo(s, foot, { ahead: 1, up: 0, apart: 0.1 }), hips: [hipX - j[0], y - j[1], hipsZ] };
}
/** How far the tips of the middle fingers are from the wrist, along and out of the palm, when a hand rests like this. */
const TIPS = [0.206, 0.066];
/** Fingertips on a wall at x, at height y: the hand tilts toward it, elbow down and a little out. The tips stay put while he rises. */
export function onWall(s, x, y, out, { tilt = 64, curl = 0.1 } = {}) {
  const c = Math.cos(rad(tilt)), n = Math.sin(rad(tilt)), point = way(s, c, n, 0), palm = way(s, n, -c, 0);
  const tip = add(mul(point, TIPS[0]), mul(palm, TIPS[1]));
  return reachTo(sub([x, y, sign(s) * out], tip), way(s, -0.35, -1, 0.35), openHand(point, palm, curl));
}

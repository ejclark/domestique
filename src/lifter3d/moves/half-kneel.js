/**
 * One knee down, one foot flat ahead: the stance the hip hold and the ankle rocks share, so whoever does one after the other doesn't get up between them.
 * The kneeling side is his left, the near one; the page turns the picture over for the other side. Written like a lift's pose (../lifts/kit.js), facing -x.
 */
import { legTo, onBall, flat, openHand, reachTo, BODY } from '../lifts/kit.js';
import { add, mul, unit, sub, rad } from '../maths.js';
import { sign } from '../rig.js';
import { fingers } from '../lifts/hands.js';

/** How high the knee's joint is over the floor with its skin on it, metres, measured on this body; how far each leg stands off the middle line. */
export const KNEE = 0.062, OUT = { L: 0.1, R: 0.112 };
/** Empty hands lying on a thigh: loose, side by side. */
export const LYING = { bend: [16, 14, 8], near: 0.85, thumb: 0.35, flat: 28 };

/** The hip joint over a knee that stays where it is on the floor at x, the thigh tipped `by` degrees forward of upright. */
export const hipOverKnee = (x, by) => [x - Math.sin(rad(by)) * BODY.thigh, KNEE + Math.cos(rad(by)) * BODY.thigh];
/** The kneeling leg: knee on the floor at x, up on the ball of the foot behind it, as he knelt down and will stand up again. HEEL: as in ../way-in/split-squat.js. */
const HEEL = 64;
export function kneeling(s, x) {
  const foot = onBall(s, 0, OUT[s], HEEL, { toes: 3 }), [ax, ay] = foot.ankle, back = x + Math.sqrt(BODY.shin ** 2 - (ay - KNEE) ** 2) - ax;
  return { ...foot, ankle: add(foot.ankle, [back, 0, 0]), pole: [-1, -0.6, sign(s) * 0.02] };
}
/** The front leg: flat, or its heel up by so many degrees over a ball that stays. */
export function ahead(s, x, heel = 0) {
  if (heel < 0.01) return legTo(s, flat(s, x, OUT[s], 5), { apart: 0.02 });
  const ball = [x - 0.135, OUT[s]]; return { ...onBall(s, ball[0], ball[1], heel, { toes: 5 }), pole: [-1, 0.35, sign(s) * 0.02] };
}
/** Both hands lying on the front thigh, `on` of the way from its hip to its knee; hip, knee: that leg's joints. */
export function onThigh(s, hip, knee, on, more = {}) {
  const along = unit(sub(knee, hip)), at = add(hip, mul(sub(knee, hip), on + (s === 'L' ? 0 : 0.1))), over = 0.105;
  return reachTo([at[0] + 0.05, at[1] + over, at[2] + (s === 'L' ? 0.055 : -0.03)], s === 'L' ? [0.75, -0.1, 1] : [0.75, -0.25, -0.45], { ...openHand([along[0], along[1] - 0.1, s === 'L' ? -0.7 : 0.12], [0, -1, s === 'L' ? -0.3 : 0]), ...more });
}
/** The front knee's joint, worked out from the hip and the ankle in the plane they share. */
export function frontKnee(hip, ankle) {
  const v = sub(ankle, hip), d = Math.hypot(...v), a = (d * d + BODY.thigh ** 2 - BODY.shin ** 2) / (2 * d), h = Math.sqrt(Math.max(BODY.thigh ** 2 - a * a, 0)), u = unit(v), up = unit([-Math.abs(u[1]), Math.abs(u[0]), 0]);
  return add(hip, add(mul(u, a), mul(up, h)));
}
/** The two hands' fingers, once the body is solved. */
export const restingHands = (rig, solved) => ['L', 'R'].reduce((b, s) => fingers(rig, b, s, LYING), solved);

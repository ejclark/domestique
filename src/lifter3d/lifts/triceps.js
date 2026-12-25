/** Overhead triceps extension, seated: one dumbbell on both palms, the forearms go down behind the head and come up again. */
import { fingers } from './hands.js';
import { SIDES, sign, add, sub, mul, mix, rad, clamp, turn, about } from './kit.js';
import { footing, leaning, breath, facing, cupWrist, cupHand, UNDER } from './family-presses.js';

const SET = { incline: 75, seat: 10 }, LEAN = 3.5, HIPS = [-0.1, 0.55, 0], SIZE = 0.65; // SIZE: a small one-piece dumbbell
/** The wrists stay this far from the middle line, so the hands stay on the plate. */
const IN = cupWrist('L')[2];
/** With the arms up the dumbbell tips a few degrees with the hands, as far as wrists bend back; it hangs plumb again as it goes down. */
const tipped = (k) => about([0, 0, 1], 7 * (1 - k) ** 2);
const cupped = (s, k) => { const c = cupHand(s), q = tipped(k); return { ...c, hand: { point: turn(q, c.hand.point), palm: turn(q, c.hand.palm) } }; };
/** The elbow hangs in the air over the shoulder, nearly still; the forearm turns about it. k 0 up, 1 down behind the head. wrong: 0..1 into the mistake: the elbows swing out wide. */
function arm(S, { l1, l2 }, s, k, wrong = 0) {
  const o = sign(s), ahead = rad(mix(11, 16.5, k)), inward = rad(mix(12, 7.5, k) - 27 * wrong), back = rad(mix(-6, 70.5, k));
  const elbow = add(S, mul([-Math.sin(ahead) * Math.cos(inward), Math.cos(ahead) * Math.cos(inward), -o * Math.sin(inward)], l1));
  const z = (o * IN - elbow[2]) / l2, c = Math.sqrt(1 - z * z);
  return { elbow, wrist: [elbow[0] + Math.sin(back) * c * l2, elbow[1] + Math.cos(back) * c * l2 - (s === 'R' ? UNDER : 0), o * IN] };
}
/** Fingers closed under the weight's head, thumbs crossed round the handle: laid flat, or loosely up, the hands seemed to hold nothing. */
export const GRIP = { bend: [20, 75, 50], near: 1, thumb: 0.6 };
export default {
  id: 'triceps', starts: 'top', still: ['feet', 'hips', 'elbows'], elbowMost: 0.04,
  beat: { down: 2.2, turn: 0.15, up: 1.4, top: 0.45 },
  bench: SET, kg: 4, gear: [{ kind: 'bell', size: SIZE, r: 0.065, at: (s, k) => { const L = s.joints.L.wrist, R = s.joints.R.wrist, w = cupWrist('L'), v = turn(tipped(k), [-w[0], -w[1] - 0.0665 * SIZE, 0]); return { at: [(L[0] + R[0]) / 2 + v[0], L[1] + v[1], 0], axis: turn(tipped(k), [0, 1, 0]) }; } }], muscles: ['triceps'],
  rest: leaning(SET, 0.002), once: true,
  work: (s) => { const j = s.joints.L; return clamp(Math.hypot(j.wrist[0] - j.elbow[0], j.wrist[2] - j.elbow[2]) / 0.27); },
  wrong: 'His elbows flare out wide.',
  pose(k, { push, wrong = 0 }) {
    const b = breath(k, push);
    return {
      hips: HIPS, pelvis: facing(LEAN + 6), chest: facing(LEAN - 1 - 1.5 * b), head: facing(LEAN - 5 - b), blades: { back: 0, up: 28 },
      arms: Object.fromEntries(SIDES.map((s) => [s, { wrist: (S, a) => arm(S, a, s, k, wrong).wrist, pole: (S, a) => { const p = arm(S, a, s, k, wrong); return sub(p.elbow, mul(add(S, p.wrist), 0.5)); }, ...cupped(s, k) }])),
      legs: footing(-0.52),
    };
  },
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, GRIP), solved),
  sourced: [
    'Forearms stop about level, elbows near a right angle (triceps-overhead-growth, ace-overhead-triceps); elbows about shoulder width, upper arms still and by the ears (ace-overhead-triceps, hk-triceps).',
    'The dumbbell touches nothing behind the head (ace-overhead-triceps, arm-load-study).',
  ],
  ours: [
    'The seat and the lower and middle back rest on the pad; the shoulders stay about a hand\'s thickness off it. On this bench a 75 degree pad is as tall as his head, and flat against it the dumbbell would land on its top end.',
    'The dumbbell hangs plumb from level palms, so the wrists straighten as the forearms go down. Elbows point 11 to 17 degrees forward of straight up and drift out 5 at the bottom.',
  ],
};

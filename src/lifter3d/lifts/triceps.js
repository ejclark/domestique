/** Overhead triceps extension, seated: one dumbbell on both palms, the forearms go down behind the head and come up again. */
import { SIDES, sign, add, sub, mul, mix, rad, clamp } from './kit.js';
import { footing, seatedOn, breath, facing, cupWrist, cupHand, UNDER } from './family-presses.js';

const SET = { incline: 75, seat: 10 }, LEAN = 3, HIPS = [-0.21, 0.53, 0], SIZE = 0.72; // SIZE: a small one-piece dumbbell
/** The wrists stay this far from the middle line, so the hands stay on the plate. */
const IN = cupWrist('L')[2];
/** The elbow hangs in the air over the shoulder, nearly still; the forearm turns about it. k 0 up, 1 down behind the head. */
function arm(S, { l1, l2 }, s, k) {
  const o = sign(s), ahead = rad(mix(4, 8, k)), inward = rad(mix(11, 6, k)), back = rad(mix(0, 89, k));
  const elbow = add(S, mul([-Math.sin(ahead) * Math.cos(inward), Math.cos(ahead) * Math.cos(inward), -o * Math.sin(inward)], l1));
  const z = (o * IN - elbow[2]) / l2, c = Math.sqrt(1 - z * z);
  return { elbow, wrist: [elbow[0] + Math.sin(back) * c * l2, elbow[1] + Math.cos(back) * c * l2 - (s === 'R' ? UNDER : 0), o * IN] };
}
export default {
  id: 'triceps', starts: 'top', still: ['feet', 'hips', 'elbows'], elbowMost: 0.035,
  beat: { down: 2.2, turn: 0.15, up: 1.4, top: 0.45 },
  bench: SET, kg: 4, gear: [{ kind: 'bell', size: SIZE, at: (s) => { const L = s.joints.L.wrist, R = s.joints.R.wrist, w = cupWrist('L'); return { at: [(L[0] + R[0]) / 2 - w[0], L[1] - w[1] - 0.0665 * SIZE, 0], axis: [0, 1, 0] }; } }], muscles: ['triceps'],
  rest: seatedOn(SET, 0.005), once: true,
  work: (s) => { const j = s.joints.L; return clamp(Math.hypot(j.wrist[0] - j.elbow[0], j.wrist[2] - j.elbow[2]) / 0.27); },
  pose(k, { push }) {
    const b = breath(k, push);
    return {
      hips: HIPS, pelvis: facing(LEAN - 5), chest: facing(LEAN + 1 - 1.5 * b), head: facing(LEAN - 3), blades: { back: 0, up: 16 },
      arms: Object.fromEntries(SIDES.map((s) => [s, { wrist: (S, a) => arm(S, a, s, k).wrist, pole: (S, a) => { const p = arm(S, a, s, k); return sub(p.elbow, mul(add(S, p.wrist), 0.5)); }, ...cupHand(s) }])),
      legs: footing(-0.625),
    };
  },
  sourced: [
    'Forearms stop about level, elbows near a right angle (triceps-overhead-growth, ace-overhead-triceps); elbows about shoulder width, upper arms still and by the ears (ace-overhead-triceps, hk-triceps).',
    'The dumbbell touches nothing behind the head (ace-overhead-triceps, arm-load-study).',
  ],
  ours: [
    'He sits a hand forward of the back pad. The sheet has his back on it, but on this bench a 75 degree pad is as tall as his head, and the dumbbell and both hands go through its top end.',
    'The dumbbell hangs plumb from level palms, so the wrists straighten as the forearms go down. Elbows drift out 5 degrees at the bottom.',
  ],
};

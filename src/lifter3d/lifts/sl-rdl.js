/** Kickstand Romanian deadlift: the left leg does the hinge, the right toes only touch the floor by its heel, one dumbbell in the right hand, the left hand on the hip. */
import { facing, mix, smooth, fold, shinsFront, rope, hug, offBell, onHip, legTo, flat, onBall, hipsAt, hipOver, SOLE } from './family-hinges.js';

const ANKLE = [0, SOLE], STAND = 0.085, KICK = 0.075; // how far each foot is from the middle line
function pose(k, clear, push = 0) {
  const f = fold(k, { top: { knee: 16, shin: 7.5, lean: 3 }, low: { knee: 27, shin: 2, lean: 70 }, late: 1.04 }), hip = hipOver(ANKLE, f.shin, f.thigh, 0.09);
  const pelvis = facing(-(f.lean + 1.5 * k - 1.5 * push * (1 - k))), chest = facing(-(f.lean - 2 * k - push), { roll: -1 }), head = facing(-(f.lean - mix(0, 9, smooth(0.1, 1, k))));
  const hips = hipsAt(hip, pelvis); hips[2] = mix(0.036, 0.046, smooth(0, 0.5, k)); // his middle goes over the foot he stands on
  const legs = {
    L: legTo('L', flat('L', 0, STAND, 8), { apart: 0.05 }),
    R: legTo('R', onBall('R', 0.195, KICK, 32, { toes: 6, height: 0.03 }), { apart: 0.12 }),
  };
  const arms = {
    L: onHip('L', hips, pelvis, { elbow: [0.8, 0.1, mix(-0.75, -0.67, k)] }),
    R: rope('R', (y) => shinsFront(y, hip, ANKLE, f.shin), { clear, out: mix(0.08, -0.015, smooth(0, 0.7, k)), pole: [0.9, 0, 0.5], handle: [0.1, 0, 1] }),
  };
  return { hips, pelvis, chest, head, blades: { back: mix(9, 3, k), up: mix(-6, -4, k) }, arms, legs };
}
export default {
  id: 'sl-rdl', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.3, turn: 0.2, up: 1.5, top: 0.45 },
  bench: null, kg: 11, gear: [{ kind: 'bell', hand: 'R' }], muscles: ['hamstrings', 'glutes'],
  work: (s) => { const j = s.joints; return Math.min(Math.abs(j.neck[0] - j.hips[0]) / 0.42, 1); },
  pose(k, { push = 0, body }) {
    const clear = hug(body, 'sl-rdl', pose, (p, s) => offBell(p, s.grip.R));
    return pose(k, clear(k), push);
  },
  camera: {},
  sourced: [
    'Kickstand: the back toes sit just behind the other heel, heel up, for balance only; the weight is in the hand opposite the standing leg: nfpt-kickstand',
    'A small standing knee bend that stays (17 to 27 degrees here), the front shin close to upright at the bottom, no lean back at the top: nfpt-kickstand, coach-single-leg',
    'Flat back, chest no lower than level, hips square to the floor: ace-single-leg-rdl, coach-single-leg, outside-single-leg',
  ],
  ours: [
    'The free hand rests on the hip and rides with it; its elbow settles outward as the trunk tips',
    'The hips stand 4 centimetres over toward the standing foot, so his middle is over that foot',
    'The dumbbell starts on the front of the free thigh and drifts in front of the standing shin, as the arm reaches across',
    'The shoe is one stiff piece here, so he stands on its tip and not on bent toes',
  ],
};

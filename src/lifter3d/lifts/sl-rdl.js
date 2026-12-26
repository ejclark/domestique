/** Kickstand Romanian deadlift: the left leg does the hinge, the right toes only touch the floor by its heel, one dumbbell in the right hand, the left arm hangs free a little out to the side for balance. */
import { mix, smooth, fold, hinged, shinsFront, rope, hug, offBell, HEAD, legTo, flat, onBall, hipsAt, hipOver, SOLE } from './family-hinges.js';
import { limb, swung, way } from './kit.js';
import { fingers } from './hands.js';
import { qmul, about } from '../maths.js';

const ANKLE = [0, SOLE], STAND = 0.085, KICK = 0.075; // how far each foot is from the middle line
/** The empty arm: it hangs from its shoulder like the other one, elbow soft, and drifts out and back a little as he tips, the way an arm does to steady him. */
function free(k, push) {
  const out = mix(12, 40, smooth(0, 0.9, k)) + 2 * push, back = mix(2, 14, k), fore = swung('L', 9 - back * 0.4, out - 5);
  return limb(swung('L', -back, out), fore, { handle: null, level: undefined, curl: 0.2, hand: { point: fore, palm: way('L', -0.35, 0, -1) } });
}
/** The mistake: he rounds his back to reach down: the hips stop tipping and the chest hangs over. */
const rounded = ({ pelvis, chest, head }, u) => { const tip = (q, by) => qmul(about([0, 0, 1], by * u), q); return { pelvis: tip(pelvis, -36), chest: tip(chest, 28), head: tip(head, 34) }; };
function pose(k, clear, push = 0, breath = 1, wrong = 0) {
  const f = fold(k, { top: { knee: 16, shin: 7.5, lean: 3 }, low: { knee: 26, shin: -4, lean: 80 }, late: 0.96 }), hip = hipOver(ANKLE, f.shin, f.thigh, 0.09);
  const trunk = { ...hinged(f.lean, k, { push, breath }) }, bent = wrong * smooth(0, 0.6, k); if (bent) Object.assign(trunk, rounded(trunk, bent));
  const { pelvis } = trunk;
  const hips = hipsAt(hip, pelvis); hips[2] = mix(0.036, 0.046, smooth(0, 0.5, k)); // his middle goes over the foot he stands on
  const legs = {
    L: legTo('L', flat('L', 0, STAND, 8), { apart: 0.05 }),
    R: legTo('R', onBall('R', 0.225, KICK, 32, { toes: 6 }), { apart: 0.12 }),
  };
  const arms = {
    L: free(k, push),
    R: rope('R', (y) => shinsFront(y, hip, ANKLE, f.shin), { clear, out: mix(0.08, -0.015, smooth(0, 0.7, k)), pole: [1, 0, 0.2], handle: [0.1, 0, 1] }),
  };
  return { hips, ...trunk, arms, legs };
}
export default {
  id: 'sl-rdl', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.3, turn: 0.2, up: 1.5, top: 0.45 },
  bench: null, kg: 11, gear: [{ kind: 'bell', hand: 'R', r: HEAD.r }, { kind: 'toes' }], muscles: ['hamstrings', 'glutes'],
  work: (s) => { const j = s.joints; return Math.min(Math.abs(j.neck[0] - j.hips[0]) / 0.42, 1); },
  wrong: 'His back rounds to reach down.',
  pose(k, { push = 0, breath = 1, body, wrong = 0 }) {
    const clear = hug(body, 'sl-rdl', pose, (p, s) => offBell(p, s.grip.R));
    return pose(k, clear(k), push, breath, wrong);
  },
  hands: (rig, solved) => fingers(rig, solved, 'L', { bend: [22, 30, 18], near: 0.8, thumb: 0.3 }),
  camera: {},
  sourced: [
    'Kickstand: the back toes sit just behind the other heel, heel up, for balance only; the weight is in the hand opposite the standing leg: nfpt-kickstand',
    'A small standing knee bend that stays (20 to 26 degrees here), the front shin close to upright at the bottom, no lean back at the top: nfpt-kickstand, coach-single-leg',
    'Flat back, chest no lower than level, hips square to the floor: ace-single-leg-rdl, coach-single-leg, outside-single-leg',
  ],
  ours: [
    'The free arm hangs from its shoulder and drifts out to 40 degrees as he tips, clear of the hand that holds the weight, for balance; the hand half open',
    'The hips stand 4 centimetres over toward the standing foot, so his middle is over that foot',
    'The dumbbell starts on the front of the free thigh and drifts in front of the standing shin, as the arm reaches across',
    'The back shoe bends at the ball of the foot, toes flat on the floor',
  ],
};

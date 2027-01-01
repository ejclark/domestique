/** Ankle rocks: the same knee down; the front knee glides over the toes and back, its heel staying on the floor. */
import { trunk } from '../lifts/family-squats.js';
import { ahead, frontKnee, hipOverKnee, kneeling, onThigh, restingHands } from './half-kneel.js';
import { hipsAt } from '../lifts/kit.js';
import { mix } from '../maths.js';

const BACK = 0.3, FROM = -2, TO = 21;
export default {
  id: 'ankle-rock', starts: 'top', still: ['feet'], near: 'L', lights: 'R', bench: null, kg: 0, gear: [{ kind: 'toes' }],
  beat: { down: 2.1, turn: 0.4, up: 1.4, top: 0.3 }, muscles: { 'calf-inner': 1, 'calf-outer': 1 }, work: (s, k) => k,
  wrong: 'His front heel lifts off the floor.',
  pose(k, { breath = 1, wrong = 0 }                                      = {}) {
    const by = mix(FROM, TO + 5 * wrong, k), hip = hipOverKnee(BACK, by), t = trunk(mix(4, 15, k), { low: 1, high: -1, look: 0.55, breath }), heel = 24 * wrong * k, foot = ahead('R', 0, heel);
    const hR = [hip[0], hip[1], -0.092], knee = frontKnee(hR, foot.ankle);
    return { hips: hipsAt(hip, t.pelvis), ...t, blades: { back: 0, up: -2 }, legs: { L: kneeling('L', BACK), R: foot }, arms: { L: onThigh('L', hR, knee, 0.78), R: onThigh('R', hR, knee, 0.78) } };
  },
  hands: restingHands, camera: {},
};

/** Goblet squat: one dumbbell stood on end against the chest, its top head cupped in both palms, and a squat to level thighs between the feet. */
import { fingers } from './hands.ts';
import { rounding, through, hump, gently, folded, trunk, riding } from './family-squats.ts';
import { mix, clamp, add, mul, turn, rad } from '../maths.ts';
import { sign, SIDES } from '../rig.ts';
import { openHand, reachTo, flat, legTo, hipsAt } from './kit.ts';

const OUT = 0.228, TOES = 18;
const HIP = through([[0, [0.02, 0.924]], [0.1, [0.057, 0.8767]], [0.25, [0.09, 0.806]], [0.5, [0.125, 0.688]], [0.75, [0.148, 0.57]], [1, [0.16, 0.447]]]);
/** From a shoulder joint to its wrist, in the chest's own terms: in toward the middle, up, ahead. Hands, bell and chest were fitted to his skin and the bell's size: all touch, none goes in. */
const HOLD = [0.1478, -0.0743, 0.1899];
/** The bell from the middle of the wrists, up the chest and ahead, and how many degrees its top leans back onto the breastbone. */
const BELL = { up: -0.0073, ahead: -0.0327, back: 7 };
const bell = ({ joints: { L, R }, chest }) => {
  const way = (u, a) => turn(chest, [0, u, a]), c = rad(BELL.back);
  return { at: add(mul(add(L.wrist, R.wrist), 0.5), way(BELL.up, BELL.ahead)), axis: way(Math.cos(c), -Math.sin(c)) };
};
/** Heels of the hands under the plate, fingers together and long, up its front, so the hands hug it to him. */
const CUP = { bend: [43, -43, -5], near: 1, thumb: 0.26 };
export default {
  id: 'goblet-squat', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.2, turn: 0.15, up: 1.4, top: 0.45 },
  bench: null, kg: 11, gear: [{ kind: 'bell', at: bell, r: 0.065 }], muscles: ['quads', 'glutes'],
  work: (s) => clamp((s.off.L.kneeBend - 5) / 100),
  wrong: 'His chest drops over his thighs.',
  pose(at, { push, breath, wrong = 0 }) {
    const k = gently(at), f = folded(k), t = trunk(mix(2, 28, f) + 2 * push * hump(k) + 18 * wrong * f, { ...rounding(f, 9), look: mix(0.4, 0.55, wrong * f), breath, push }), arms: Loose = {}, legs: Loose = {};
    for (const s of SIDES) {
      const own = (i, u, a) => turn(t.chest, [-sign(s) * i, u, a]); // in, up, ahead
      arms[s] = { ...reachTo((S) => add(S, turn(t.chest, [-sign(s) * HOLD[0], HOLD[1], HOLD[2]])), own(0.303, -0.86, 0.412)), ...openHand(own(-0.11, 0.969, 0.223), own(0.619, 0.108, -0.778), 0.2) };
      legs[s] = legTo(s, flat(s, 0, OUT, TOES), { apart: 0.44 });
    }
    const [back, up] = HIP(k);
    return { hips: hipsAt([back, up + 0.03 * wrong * f], t.pelvis), ...t, blades: riding(breath, { back: -4, up: 0, push: push / 2 }), arms, legs };
  },
  hands: (rig, solved) => ({ ...SIDES.reduce((b, s) => fingers(rig, b, s, CUP), solved), chest: solved.bones[rig.at.spine01].q }), // chest: how it is turned, for the bell that lies on it
  camera: {},
  sourced: [
    'thighs about level, knees over the toes, whole foot down (kubo-depth, ace-squat, squat-assessment)',
    'the bell stays on one spot of the chest, palms under its top head, elbows down and inside the knees (the sheet, hold cup)',
    'chest 28 degrees and shins 30 at the bottom: more upright than without the weight (squat-review)',
  ],
  ours: [
    'the hands hug it to him: heels of the hands under the top plate, fingers long up its front, wrists bent back 44 degrees; elbows down and inside the knees',
    'the edge of the top plate rests on his breastbone and leans 7 degrees back onto it; the lower plate just touches his belly, and the bell keeps that one place all the way',
    'feet a touch over shoulder joint width, toes out 18 degrees',
  ],
};

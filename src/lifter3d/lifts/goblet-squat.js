/** Goblet squat: one dumbbell stood on end against the chest, its top head cupped in both palms, and a squat to level thighs between the feet. */
import { through, hump, gently, folded, trunk, riding, mix, clamp, add, sub, mul, unit, turn, sign, openHand, reachTo, flat, legTo, hipsAt, SIDES } from './family-squats.js';

const OUT = 0.228, TOES = 18;
const HIP = through([[0, [0.02, 0.924]], [0.1, [0.057, 0.8767]], [0.25, [0.09, 0.806]], [0.5, [0.125, 0.688]], [0.75, [0.148, 0.57]], [1, [0.16, 0.447]]]);
/** From a shoulder joint to its wrist, in the chest's own terms: in toward the middle, down, forward. */
const HOLD = [-0.174, -0.082, 0.157];
/** The bell from the middle of the wrists: up the chest and forward of them; it stands a little more upright than he does. */
const bell = (solved) => {
  const { L, R, neck, hips } = solved.joints, up = unit(sub(neck, hips)), ahead = [-up[1], up[0], 0], w = mul(add(L.wrist, R.wrist), 0.5);
  return { at: add(w, add(mul(up, -0.032), mul(ahead, 0.05))), axis: unit(add(up, [0, 0.25, 0])) };
};
export default {
  id: 'goblet-squat', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.2, turn: 0.15, up: 1.4, top: 0.45 },
  bench: null, kg: 11, gear: [{ kind: 'bell', at: bell }], muscles: ['quads', 'glutes'],
  work: (s) => clamp((s.off.L.kneeBend - 5) / 100),
  pose(at, { push, breath }) {
    const k = gently(at), f = folded(k), t = trunk(mix(2, 28, f) + 2 * push * hump(k), { low: 0, high: -1.5, look: 0.4, breath }), arms = {}, legs = {};
    for (const s of SIDES) {
      const own = (i, u, a) => turn(t.chest, [-sign(s) * i, u, a]); // in, up, ahead
      arms[s] = { ...reachTo((S) => add(S, turn(t.chest, [sign(s) * HOLD[0], HOLD[1], HOLD[2]])), own(-0.25, -1, -0.1)), ...openHand(own(-0.38, 0.22, 0.85), own(0.3, 0.93, -0.1), 0.2) };
      legs[s] = legTo(s, flat(s, 0, OUT, TOES), { apart: 0.44 });
    }
    return { hips: hipsAt(HIP(k), t.pelvis), ...t, blades: riding(breath, { back: -4, up: 0 }), arms, legs };
  },
  camera: {},
  sourced: [
    'thighs about level, knees over the toes, whole foot down (kubo-depth, ace-squat, squat-assessment)',
    'the bell stays on one spot of the chest, palms under its top head, elbows down and inside the knees (the sheet, hold cup)',
    'chest 28 degrees and shins 30 at the bottom: more upright than without the weight (squat-review)',
  ],
  ours: [
    'heels of the hands together, fingers along the underside and up round the edge of the head',
    'the bell stands a little more upright than he does as he leans, its handle clear of his belly',
    'feet a touch over shoulder joint width, toes out 18 degrees',
  ],
};

/** Bodyweight squat: sits down between the heels to level thighs, arms floating up in front to balance the hips. */
import { fingers } from './hands.js';
import { rounding, through, hump, gently, folded, trunk, riding } from './family-squats.js';
import { mix, clamp, smooth } from '../maths.js';
import { way, swung, limb, openHand, flat, legTo, hipsAt } from './kit.js';
import { SIDES } from '../rig.js';

const OUT = 0.228, TOES = 16;
/** The hip joint against the ankle: how far behind it, how high. Its height is what k measures. */
const HIP = through([[0, [0.009, 0.924]], [0.1, [0.05, 0.8767]], [0.25, [0.086, 0.806]], [0.5, [0.129, 0.688]], [0.75, [0.16, 0.57]], [1, [0.19, 0.465]]]);
/** Empty hands: fingers together and loosely bent, a little more toward the little finger, the thumb beside them. */
const EASY = { bend: [[-4, 2, 2], [-2, 4, 3], [0, 7, 4], [3, 10, 6]], near: 0.9, thumb: [0.35, 0.45, 0.3] };
export default {
  id: 'bodyweight-squat', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.4, turn: 0.15, up: 1.55, top: 0.45 },
  bench: null, kg: 0, gear: [], muscles: ['quads', 'glutes'],
  track: (s) => s.joints.hips,
  work: (s) => clamp((s.off.L.kneeBend - 5) / 100),
  pose(at, { push, breath, wrong = 0 }) {
    const k = gently(at);
    const f = folded(k), lean = mix(2, 35, f) + 2.5 * push * hump(k), arms        = {}, legs        = {};
    for (const s of SIDES) {
      const uneven = s === 'L' ? 0 : 1.5, ahead = mix(57, 90, smooth(0, 0.7, f)) - uneven - 5 * push * hump(k) - 4 * (1 - breath), // they dip as he drives and sink as he lets his breath go
        soft = 4 + 7 * f, wide = mix(1, 3, f);
      arms[s] = { ...limb(swung(s, ahead - soft, wide + 3), swung(s, ahead + soft + 1, wide - 5)), ...openHand(swung(s, ahead + soft + 2, wide - 3), way(s, -0.1, -0.75, -0.65), -0.16) };
      legs[s] = legTo(s, flat(s, 0, OUT, TOES), { apart: mix(0.42, -0.08, wrong * f) });
    }
    const t = trunk(lean, { ...rounding(f), look: 0.42, breath, push });
    return { hips: hipsAt(HIP(k), t.pelvis), ...t, blades: riding(breath, { back: mix(-4, -10, f), up: mix(1, 3.5, f), push: push / 2 }), arms, legs };
  },
  wrong: 'His knees fall in toward each other on the way down and up.',
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, EASY), solved),
  camera: {},
  sourced: [
    'thighs about level at the bottom, whole foot down (kubo-depth, ace-squat, msu-squat)',
    'chest and shins lean by about the same: 33 and 27 degrees (com-squat, squat-assessment)',
    'his middle stays 0.42 to 0.47 of the way from heel to toe tip (cop-natural)',
    'arms out in front, toes out a little, knees over the toes (msu-squat, squat-assessment)',
  ],
  ours: [
    'hands empty and loose, fingers together and a little bent',
    'arms start a little low and float up to level as he sits; one hand a degree and a half under the other',
    'feet a touch over shoulder joint width, toes out 16 degrees',
    'his chest tips 2 degrees more on the way up, because the hips start first',
  ],
};

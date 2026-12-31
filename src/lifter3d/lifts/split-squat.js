/** Split squat: feet planted a leg's length apart, hips straight down between them until the back knee is just off the floor, most of the weight on the front foot. */
import { through, hump, gently, folded, trunk, riding, hangs, backLeg, frontLeg, TWO_BELLS } from './family-squats.js';
import { mix, clamp } from '../maths.js';
import { hipsAt } from './kit.js';

const WIDE = 0.108, FRONT = 0.092, BACK = 0.786; // how far the back foot and the front one are off the middle line: each sole then stands under its own hip joint, within 1.5 cm side to side; where the ball of the back foot stands
/** Where he stands: how far the back foot (wide) and the front one are off the middle line, where the ball of the back one is, and the front hip joint at the bottom, behind the front ankle and high. A page may try another `low` or `front` before it is written down here. */
export const STANCE = { wide: WIDE, front: FRONT, back: BACK, low: [0.345, 0.522] };
/** That hip joint k of the way down: straight down, so the back knee ends under the hip. */
let path = null, of = null; const HIP = (k) => { if (of !== STANCE.low) { of = STANCE.low; path = through([[0, [0.342, 0.871]], [0.5, [mix(0.342, of[0], 0.46), 0.691]], [1, of]]); } return path(k); };
export default {
  id: 'split-squat', starts: 'top', stands: true, still: ['feet'], near: 'L', lights: 'L',
  beat: { down: 2.1, turn: 0.15, up: 1.3, top: 0.45 },
  bench: null, kg: 22, gear: TWO_BELLS, muscles: ['quads', 'glutes'],
  work: (s) => clamp((s.off.L.kneeBend - 10) / 90),
  wrong: 'His chest folds forward over the front thigh.',
  pose(at, { push, breath, wrong = 0 }) {
    const k = gently(at), f = folded(k, 16, 88), lean = mix(4, 14, f) + 2 * push * hump(k) + 22 * wrong * f;
    const t = trunk(lean, { low: 1, high: -1, look: mix(0.4, 0.55, wrong * f), breath, push, turn: -4 }), sway = 1.5 * push * hump(k);
    return { hips: hipsAt(HIP(k), t.pelvis), ...t, blades: riding(breath, { push }),
      arms: { L: hangs('L', { swing: 1 + sway }), R: hangs('R', { swing: sway, wide: 12 }) },
      legs: { L: frontLeg('L', 0, STANCE.front), R: backLeg('R', BACK, WIDE, 52 - 5 * hump(f) + 3 * f) } };
  },
  camera: {},
  sourced: [
    'a step of about one leg length; feet on two tracks at hip width, each sole under its own hip joint (step-length, nsca-lunge)',
    'front thigh about level, back knee just off the floor and about under the hip (kubo-depth, hk-rfe)',
    'chest 14 degrees forward (rear-leg-pull)',
    'most of the weight on the front foot: 0.6 of the way forward between the feet (hk-split-squat)',
    'back heel up all the time, arms long, palms in (nsca-lunge, hk-rfe)',
  ],
  ours: [
    'front shin 13 degrees forward at the bottom, measured on him, heel down: the sheet aims at 10 and allows 25; at a step of one leg length the ankle bent 3 in a lab, at a shorter one 8 (step-length), and the feet here stand 0.93 of a leg apart',
    'the hip goes straight down, under half a centimetre front to back; the hips turn 4 degrees toward the back leg',
    'the back foot turns over its ball, so its ankle moves 2 cm while the ball stays put',
  ],
};

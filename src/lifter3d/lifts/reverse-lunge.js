/** Reverse lunge: one foot steps back onto its ball while he stays over the other, then the hips go back and down; the front leg brings him and the foot home. */
import { through, hump, glide, trunk, riding, hangs, backLeg, frontLeg, TWO_BELLS } from './family-squats.js';
import { mix, clamp, smooth, add } from '../maths.js';
import { hipsAt, onBall, legTo } from './kit.js';

const BALL = -0.134; // the ball of the front foot, its ankle at 0
const WIDE = 0.1, HOME = -0.133, BACK = 0.747, DOWN = 0.54; // the ball of the stepping foot at home and back; DOWN: when it is on the floor
/** The front hip joint against the front ankle: how far behind it, how high, and how far he shifts over that foot. */
const HIP = through([[0, [0.01, 0.9335, 0.035]], [0.07, [0.02, 0.924, 0.074]], [0.25, [0.068, 0.862, 0.09]], [DOWN, [0.122, 0.7, 0.076]], [0.75, [0.235, 0.605, 0.04]], [1, [0.3, 0.535, 0.03]]]);
/** The stepping foot: where its ball is, how high, how far the heel is up. The heel peels off first and the ball lands before it. */
const HEEL = through([[0, 0], [0.1, 24], [0.25, 46], [DOWN, 62], [1, 56]]);
const step = (k) => { const u = clamp(k / DOWN); return [mix(HOME, BACK, glide(u)), 0.085 * hump(u) ** 2, HEEL(k)]; };
export default {
  id: 'reverse-lunge', starts: 'top', stands: true, still: ['L foot'], near: 'L', lights: 'L',
  beat: { down: 2.5, turn: 0.15, up: 1.65, top: 0.5 },
  bench: null, kg: 22, gear: TWO_BELLS, muscles: ['quads', 'glutes'],
  work: (s) => clamp((s.off.L.kneeBend - 6) / 94),
  wrong: 'His front heel lifts.',
  pose(k, { push, breath, wrong = 0 }) {
    const gone = smooth(0, DOWN, k), lean = 2 + 11 * gone + 2 * smooth(DOWN, 1, k) + 1.5 * push * hump(k);
    const t = trunk(lean, { low: 1, high: -1, look: 0.45, breath, push, turn: -9 * gone + 4 * smooth(DOWN, 1, k), tip: -1.5 * hump(k / DOWN) ** 2 }), [x, y, over] = HIP(k), [ball, lift, heel] = step(k);
    const swing = 2.5 * hump(k / 0.6) ** 2 * (1 - 2 * push); // the weights trail him a little: forward as he goes back, back as he comes home
    return { hips: add(hipsAt([x - 0.06 * wrong * k, y], t.pelvis), [0, 0, over]), ...t, blades: riding(breath, { push }),
      arms: { L: hangs('L', { swing: 0.5 + swing }), R: hangs('R', { swing, wide: 12 }) },
      legs: { L: wrong ? legTo('L', onBall('L', BALL, WIDE, 28 * wrong * k, { toes: 6 }), { apart: 0.02 }) : frontLeg('L', 0, WIDE), R: backLeg('R', ball, mix(WIDE, WIDE + 0.008, gone), heel, lift) } };
  },
  camera: {},
  sourced: [
    'the foot goes straight back on its own track, he stays over the front foot until it is down, then drops (hk-reverse-lunge)',
    'front thigh about level, back knee just off the floor and under the hip (ace-reverse-lunge, hk-rfe)',
    'front shin 17 degrees forward, chest 15 (lunge-forward-back, lunge-lean-emg)',
    'he lands on the ball of the back foot (nsca-lunge), and the front leg brings him up (hk-reverse-lunge)',
  ],
  ours: [
    'he shifts 7 to 9 cm over the front foot before the other leaves the floor, and the free side of the hips drops a degree and a half',
    'the foot clears the floor by about 8 cm and lands with the front knee already bent about 80 degrees, because a leg is not long enough to land sooner',
    'the hips turn up to 9 degrees toward the stepping leg; the weights trail him by 2 degrees',
  ],
};

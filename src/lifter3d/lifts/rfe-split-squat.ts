/** Split squat with the back foot up: laces down on a bench that lies across behind him, hips straight down over the front foot. */
import { through, hump, gently, folded, trunk, riding, hangs, frontLeg, onLaces, TWO_BELLS } from './family-squats.ts';
import { onBall, legTo, hipsAt } from './kit.ts';
import { mix, clamp } from '../maths.ts';
import { BENCH } from '../bench.ts';

/** He is written facing along the bench and turned a quarter last, so the bench ends up across. PAD: the middle of the pad. */
const PAD = 0.4, FRONT = PAD - 0.84, WIDE = 0.108, ACROSS = { by: 90, at: [PAD, 0] };
/** The front hip joint against the front ankle: how far behind it, how high. */
const HIP = through([[0, [0.2, 0.9155]], [0.5, [0.25, 0.72]], [1, [0.285, 0.533]]]);
export default {
  id: 'rfe-split-squat', starts: 'top', still: ['L foot'], near: 'L', lights: 'L', turned: ACROSS,
  beat: { down: 2.2, turn: 0.15, up: 1.4, top: 0.45 },
  bench: { incline: 0, seat: 0 }, kg: 22, gear: TWO_BELLS, muscles: ['quads', 'glutes'],
  work: (s) => clamp((s.off.L.kneeBend - 10) / 90),
  wrong: 'His front heel lifts.',
  pose(at, { push, breath, wrong = 0 }: {push?: number, breath?: number, wrong?: number}) {
    const k = gently(at), f = folded(k, 14, 88), t = trunk(mix(5, 16, f) + 2 * push * hump(k), { low: 1, high: -1, look: 0.4, breath, push, turn: -6 }), [x, y] = HIP(k), sway = 1.5 * push * hump(k);
    return { hips: hipsAt([FRONT + x - 0.06 * wrong * k, y], t.pelvis), ...t, blades: riding(breath, { push }),
      arms: { L: hangs('L', { swing: 1 + sway }), R: hangs('R', { swing: sway, wide: 12 }) },
      legs: { L: wrong ? legTo('L', onBall('L', FRONT - 0.134, WIDE, 28 * wrong * k, { toes: 6 }), { apart: 0.02 }) : frontLeg('L', FRONT, WIDE), R: onLaces('R', PAD + 0.01, WIDE, mix(30, 14, f), BENCH.top) } };
  },
  camera: { side: [1, 0.1, 0.0001], three: [0.8, 0.3, 0.72], front: [0.0001, 0.16, 1], back: [0.8, 0.3, -0.72] },
  sourced: [
    'front thigh about level, back knee just off the floor and about under the hip (kubo-depth, nasm-bulgarian, hk-rfe)',
    'chest leans 16 degrees at the bottom: people left alone lean about 13 (rear-leg-pull)',
    'back foot laces down on a flat pad no higher than the knee; the front leg does the driving (hk-rfe, ace-bulgarian)',
  ],
  ours: [
    'the back foot rolls on its laces as the knee drops: toes point 30 degrees down into the pad at the top, 14 at the bottom',
    'his middle is behind the front heel, so the back foot carries a part of him; no balance number is checked here',
    'the front ankle stands 84 cm from the middle of the pad, set so the back knee drops under the hip',
  ],
};

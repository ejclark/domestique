/**
 * Incline dumbbell press: back pad on a low incline, feet flat, press the
 * dumbbells straight up over the shoulders. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { bench, dumbbell, leg, arm, blend, add, ghost } from '../figure.js';

const BENCH = { x0: 34, x1: 176, y: 140, incline: 35, hinge: 92 };
const STEEP = { ...BENCH, incline: 62 };
const SEAT = { x0: 34, x1: 92, y: 140 };
const FEET = { near: leg([44, 177], 0, 1), far: leg([50, 177], 0, 1) };
const DEPTH = [5, -2];
const reclined = (near, more = {}) => ({ face: -1, hip: [84, 127], lean: 55, upper: 55, head: 2, legs: FEET, arms: { near: arm(near, -1), far: arm(add(near, DEPTH), -1) }, ...more });
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const start = reclined([123, 49]);
const bottom = reclined([100, 88]);

export default {
  id: 'incline-press',
  short: 'Incline press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Set the back pad low, about 30-45°. Sit with the dumbbells on your thighs, lie back and kick them up over your shoulders.',
  depth: 'dumbbells beside your upper chest, a light stretch',
  up: 'press straight up until the dumbbells are over your shoulders.',
  finish: 'Lower the dumbbells to your chest, then sit up with them on your thighs. Never drop them out to the sides.',
  mistake: { fault: 'Bench set too steep', fix: 'lower it to 30-45°', parts: ['shoulder'] },
  supports: [SEAT],
  sources: [],
  kit: (j, card) => bench(card === 'mistake' ? STEEP : BENCH),
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : pair(j)),
  cards: {
    setup: {
      // sitting up on the seat, dumbbells standing on the thighs
      pose: {
        face: -1, hip: [84, 127], lean: 12, head: 0,
        legs: FEET,
        arms: { near: arm([56, 110], 1), far: arm([61, 106], 1) },
      },
      cues: [{ word: 'Back pad\nlow', part: 'back', at: [128, 128] }, { word: 'Dumbbells\non thighs', part: 'hands', at: [6, 60] }],
      arrows: [{ a: [112, 68], b: [156, 92], bow: -18, label: 'lie\nback', at: [150, 50] }],
    },
    start: {
      pose: start,
      say: 'Lower over 2 s to the upper chest, elbows about 45° from your body.',
      cues: [{ word: 'Over your\nshoulders', part: 'hands', at: [140, 50] }, { word: 'Feet\nflat', part: 'foot', at: [6, 150] }],
      arrows: [{ a: [40, 56], b: [40, 102], label: 'down\n2 s', at: [52, 72] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 82, x1: 122, y: 88 },
      cues: [{ word: 'Wrist over\nelbow', part: 'hands', at: [16, 58] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 128] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Press\nstraight up', part: 'hands', at: [140, 44] }, { word: 'Feet\nflat', part: 'foot', at: [6, 150] }],
      arrows: [{ a: [40, 104], b: [40, 58], label: 'up\n1 s', at: [52, 76] }],
    },
    mistake: {
      // too steep: the torso sits up and the press turns into a shoulder press
      pose: reclined([112, 44], { hip: [86, 127], lean: 28, upper: 28, head: 0 }),
      // the right pad angle as a ghost behind the steep one
      behind: () => ghost(bench(BENCH)),
      // how far past the right angle the pad sits: an arc from the ghost pad to the steep one
      extra: () => [{ k: 'line', pts: Array.from({ length: 9 }, (_, i) => { const a = (-(35 + (27 * i) / 8) * Math.PI) / 180; return [92 + 52 * Math.cos(a), 144 + 52 * Math.sin(a)]; }), w: 3, c: 'amber' }],
    },
  },
};

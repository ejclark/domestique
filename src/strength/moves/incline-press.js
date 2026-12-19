/**
 * Incline dumbbell press: back pad on a low incline, feet flat, press the
 * dumbbells straight up to straight arms over the shoulders. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 *
 * The pad angle is a set-up check (card 0); the Don't card is the common
 * movement fault, elbows flared out to a T, which only shows from above.
 */
import { bench, dumbbell, leg, arm, blend, add } from '../figure.js';
import { overShoulder, flareFromAbove } from '../figure-presses.js';

const BENCH = { x0: 34, x1: 176, y: 140, incline: 35, hinge: 92 };
const SEAT = { x0: 34, x1: 92, y: 140 };
const FEET = { near: leg([44, 177], 0, 1), far: leg([50, 177], 0, 1) };
const DEPTH = [5, -2];
const reclined = (near, far = add(near, DEPTH), more = {}) => ({ face: -1, hip: [84, 127], lean: 55, upper: 55, head: 2, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const top = overShoulder(reclined([0, 0]));
const start = reclined(top, add(top, [4, 0]));
const bottom = reclined([100, 88]);

export default {
  id: 'incline-press',
  bail: 'press',
  short: 'Incline press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad about 30-45°, seat up a notch so you don\'t slide. Dumbbells on thighs; lie back, kick them up, press.',
  depth: 'dumbbells beside your upper chest, a light stretch',
  up: 'press straight up to straight arms, the dumbbells over your shoulders.',
  finish: 'Lower the dumbbells to your chest, then sit up with them on your thighs. Never drop them out to the sides.',
  mistake: { fault: 'Elbows flare to a T', fix: 'elbows about 45° from body', parts: ['elbow'] },
  supports: [SEAT],
  sources: [],
  kit: () => bench(BENCH),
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
      cues: [{ word: 'Back pad\n30-45°', part: 'back', at: [132, 126] }, { word: 'Dumbbells\non thighs', part: 'hands', at: [6, 60] }, { word: 'Seat up\na notch', part: 'hips', at: [96, 162] }],
      arrows: [{ a: [112, 68], b: [156, 92], bow: -18, label: 'lie\nback', at: [150, 50] }],
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders. Lower over 2 s to the upper chest, elbows about 45° from your body.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 44] }, { word: 'Feet\nflat', part: 'foot', at: [60, 160] }],
      arrows: [{ a: [170, 56], b: [170, 102], label: 'down\n2 s', at: [158, 118] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 82, x1: 122, y: 88 },
      inset: { above: 45, wrong: 90, at: [124, 34], label: 'elbows ~45°' },
      cues: [{ word: 'Wrist over\nelbow', part: 'hands', at: [6, 52] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 130] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Press to\nstraight arms', part: 'hands', at: [6, 44] }, { word: 'Back on\nthe pad', part: 'back', at: [120, 152] }],
      arrows: [{ a: [170, 104], b: [170, 58], label: 'up\n1 s', at: [158, 118] }],
    },
    finish: {
      pose: reclined([104, 96]),
      title: 'Finish safely',
      cues: [{ word: 'Dumbbells\nto chest', part: 'hands', at: [6, 52] }, { word: 'Feet\nflat', part: 'foot', at: [60, 160] }],
      arrows: [{ a: [150, 64], b: [104, 44], bow: 10, label: 'sit\nup', at: [156, 50] }],
    },
    mistake: {
      // side view: the elbow rides up level with the shoulder (amber); the inset shows the T from above
      pose: reclined([118, 70]),
      extra: () => flareFromAbove(6, 40),
    },
  },
};

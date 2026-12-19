/**
 * Close-grip dumbbell press on a flat bench: dumbbells pressed together,
 * palms facing each other, elbows tucked by the ribs; it shifts the work
 * to the triceps. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, dumbbell, leg, arm, blend, add } from '../figure.js';
import { triceps, lime, flareFromAbove } from '../figure-presses.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(add(near, [2, -2]), -1) } });
// palms facing: the handles run head to foot, so each dumbbell shows its full length,
// and the pair sit side by side (the far one dim, just behind)
const pair = (j) => ({ near: dumbbell(j.near.wrist), far: dumbbell(j.far.wrist, { faint: true }) });
const start = lying([119, 76]);
const bottom = lying([103, 107]);

export default {
  id: 'close-press',
  short: 'Close-grip press',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the end, dumbbells on your thighs. Lie back and press them up, palms facing, the dumbbells touching.',
  depth: 'dumbbells touch your lower chest, elbows by your ribs',
  up: 'press up until your arms are straight, dumbbells still touching.',
  finish: 'Lower the dumbbells to your chest, then rock up and set them on your thighs.',
  mistake: { fault: 'Elbows flare out', fix: 'tuck elbows by your ribs', parts: [] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : pair(j)),
  cards: {
    setup: {
      pose: {
        face: -1, hip: [76, 130], lean: 10, head: 0,
        legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
        arms: { near: arm([46, 110], 1), far: arm([52, 106], 1) },
      },
      cues: [{ word: 'Dumbbells\non thighs', part: 'hands', at: [6, 60] }, { word: 'Feet\nflat', part: 'foot', at: [6, 150] }],
      arrows: [{ a: [104, 66], b: [150, 116], bow: -22, label: 'lie\nback', at: [140, 66] }],
    },
    start: {
      pose: start,
      say: 'Lower over 2 s to your lower chest, elbows brushing your sides.',
      cues: [{ word: 'Dumbbells\ntouching', part: 'hands', at: [130, 50] }, { word: 'Feet\nflat', part: 'foot', at: [56, 160] }],
      arrows: [{ a: [36, 52], b: [36, 98], label: 'down\n2 s', at: [46, 68] }],
      extra: lime(triceps),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 84, x1: 124, y: 107 },
      cues: [{ word: 'Elbows\nby ribs', part: 'elbow', at: [20, 66] }, { word: 'Palms\nfacing', part: 'hands', at: [130, 56] }],
      extra: lime(triceps),
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Still\ntouching', part: 'hands', at: [130, 50] }, { word: 'Feet\nflat', part: 'foot', at: [56, 160] }],
      arrows: [{ a: [36, 100], b: [36, 54], label: 'up\n1 s', at: [46, 72] }],
      extra: lime(triceps),
    },
    mistake: {
      // flared elbows only show from above: an inset over the side view
      pose: bottom,
      extra: () => flareFromAbove(6, 40),
    },
  },
};

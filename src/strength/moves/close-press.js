/**
 * Close-grip dumbbell press on a flat bench: dumbbells pressed together,
 * palms facing each other, elbows tucked by the ribs; it shifts the work
 * to the triceps. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, dumbbell, leg, arm, blend, add } from '../figure.js';
import { triceps, lime, flareFromAbove, overShoulder, kneeDrive, feetUp } from '../figure-presses.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near, far = add(near, [2, -2])) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) } });
// palms facing: the handles run head to foot, so each dumbbell shows its full length,
// and the pair sit side by side (the far one dim, just behind)
const pair = (j) => ({ near: dumbbell(j.near.wrist), far: dumbbell(j.far.wrist, { faint: true }) });
const top = overShoulder(lying([0, 0]));
const start = lying(top, add(top, [3, 0]));
const bottom = lying([103, 107]);
// lying back, one knee driving its dumbbell up to the chest: that foot is off the floor
const drive = kneeDrive(lying([0, 0]), [106, 92]);
// seated on the bench end, dumbbells upright on the thighs
const seated = {
  face: -1, hip: [76, 130], lean: 10, head: 0,
  legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
  arms: { near: arm([46, 110], 1), far: arm([52, 106], 1) },
};

export default {
  id: 'close-press',
  bail: 'press',
  short: 'Close-grip press',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the end, dumbbells on thighs. Lie back; one knee at a time drives each to your chest. Press up, palms facing.',
  depth: 'dumbbells touch your lower chest, elbows by your ribs',
  up: 'press up to straight arms over your shoulders, dumbbells still touching.',
  finish: 'Lower the dumbbells to your chest, then rock up and set them on your thighs. Never drop them out to the sides.',
  mistake: { fault: 'Elbows flare out', fix: 'tuck elbows by your ribs', parts: [] },
  supports: [BENCH, ...feetUp(drive)], // the knee-drive step lifts one foot
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : pair(j)),
  cards: {
    setup: {
      // two steps: sit with the dumbbells on the thighs, then lie back as one knee drives each up
      pose: seated,
      frames: [
        { pose: seated, say: 'Sit, dumbbells on thighs' },
        { pose: drive, say: 'Lie back; one knee at a time drives each up', arrows: [{ a: [100, 78], b: [120, 54], bow: -6 }] },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders. Lower over 2 s to your lower chest, elbows brushing your sides.',
      cues: [{ word: 'Straight arms,\ntouching', part: 'hands', at: [6, 46] }, { word: 'Feet\nflat', part: 'foot', at: [56, 160] }],
      arrows: [{ a: [152, 54], b: [152, 100], label: 'down\n2 s', at: [160, 70] }],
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
      cues: [{ word: 'Still\ntouching', part: 'hands', at: [6, 46] }, { word: 'Feet\nflat', part: 'foot', at: [56, 160] }],
      arrows: [{ a: [152, 104], b: [152, 56], label: 'up\n1 s', at: [160, 76] }],
      extra: lime(triceps),
    },
    finish: {
      pose: lying([108, 112]),
      title: 'Finish safely',
      cues: [{ word: 'Dumbbells\nto chest', part: 'hands', at: [6, 50] }, { word: 'Feet\nflat', part: 'foot', at: [60, 158] }],
      arrows: [{ a: [150, 104], b: [100, 54], bow: 16, label: 'rock up\nto sit', at: [124, 46] }],
    },
    mistake: {
      // flared elbows only show from above: an inset over the side view
      pose: bottom,
      extra: () => flareFromAbove(6, 40, { lying: true, right: 20 }),
    },
  },
};

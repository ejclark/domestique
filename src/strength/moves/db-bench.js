/**
 * Dumbbell bench press on a flat bench, feet flat on the floor. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { bench, dumbbell, leg, arm, blend, add, arrow, depthLine, ghost } from '../figure.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near, far, more = {}) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
// dumbbells: the near one bright, the far one dim and set a little up and back (depth)
const DEPTH = [5, -2];
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const start = lying([124, 76], add([124, 76], DEPTH));
const bottom = lying([100, 110], add([100, 110], DEPTH));

export default {
  id: 'db-bench',
  short: 'Bench press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the end, dumbbells on your thighs. Lie back; your knees help lift them over your shoulders.',
  depth: 'dumbbells beside your chest, a light stretch',
  up: 'press up until the dumbbells are over your shoulders, wrists straight.',
  finish: 'Lower the dumbbells to your chest, then rock up and set them back on your thighs. Never drop them out to the sides.',
  mistake: { fault: 'Dumbbells drift over face', fix: 'lower to mid-chest, elbows at 45°', parts: ['hands'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(add(j.near.wrist, [0, 0]), { deg: 90 }), far: dumbbell(add(j.far.wrist, [0, 0]), { deg: 90, faint: true }) }
    : pair(j)),
  cards: {
    setup: {
      // seated on the bench end, facing left, dumbbells upright on the thighs
      pose: {
        face: -1, hip: [76, 130], lean: 10, head: 0,
        legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
        arms: { near: arm([46, 110], 1), far: arm([52, 106], 1) },
      },
      cues: [{ word: 'Dumbbells\non thighs', part: 'hands', at: [8, 60] }, { word: 'Feet\nflat', part: 'foot', at: [8, 150] }],
      arrows: [{ a: [104, 66], b: [150, 116], bow: -22, label: 'lie\nback', at: [140, 66] }],
    },
    start: {
      pose: start,
      say: 'Lower over 2 s, elbows about 45° from your body.',
      cues: [{ word: 'Over your\nshoulders', part: 'hands', at: [56, 50] }, { word: 'Feet flat,\nknees ~90°', part: 'foot', at: [56, 160] }],
      arrows: [{ a: [152, 52], b: [152, 98], label: 'down\n2 s', at: [160, 66] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 84, x1: 122, y: 110 },
      cues: [{ word: 'Elbows about\n45° from body', part: 'elbow', at: [4, 72] }, { word: 'Wrist over\nelbow', part: 'hands', at: [128, 56] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Wrists\nstraight', part: 'hands', at: [56, 46] }, { word: 'Feet stay\nflat', part: 'foot', at: [56, 160] }],
      arrows: [{ a: [152, 104], b: [152, 56], label: 'up\n1 s', at: [160, 76] }],
    },
    mistake: {
      pose: lying([146, 90], add([146, 90], DEPTH)),
      // the right path: a ghost dumbbell at mid-chest; the wrong one drifts over the face
      behind: () => ghost(dumbbell([100, 110], { deg: -28, scale: 0.8 })),
      extra: () => [...arrow([108, 102], [138, 86], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};

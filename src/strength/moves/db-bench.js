/**
 * Dumbbell bench press on a flat bench, feet flat on the floor. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 *
 * Top: arms straight with a soft lockout, the dumbbells stacked over the
 * shoulder joints (figure-presses.js overShoulder). The 45° elbow angle
 * can't be seen from the side, so the Bottom card adds a view from above.
 * A Finish card shows the safe way out: dumbbells to the chest, then sit up.
 */
import { bench, dumbbell, leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { overShoulder } from '../figure-presses.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near, far, more = {}) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) }, ...more });
// dumbbells: the near one bright, the far one dim and set a little up and back (depth)
const DEPTH = [5, -2];
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const top = overShoulder(lying([0, 0], [0, 0]));
const start = lying(top, add(top, [4, 0]));
const bottom = lying([100, 110], add([100, 110], DEPTH));
const onChest = lying([108, 112], add([108, 112], DEPTH));

export default {
  id: 'db-bench',
  bail: 'press',
  short: 'Bench press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the end, dumbbells on your thighs. Lie back; your knees help lift them over your shoulders. Press them up to straight arms.',
  depth: 'dumbbells beside your mid-chest, a light stretch',
  up: 'press up to straight arms, the dumbbells right over your shoulders.',
  finish: 'Lower the dumbbells to your chest, then rock up and set them back on your thighs. Never drop them out to the sides.',
  mistake: { fault: 'Dumbbells drift over face', fix: 'lower to mid-chest, elbows at 45°', parts: ['hands'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : pair(j)),
  cards: {
    setup: {
      // seated on the bench end, facing left, dumbbells upright on the thighs
      pose: {
        face: -1, hip: [76, 130], lean: 10, head: 0,
        legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
        arms: { near: arm([46, 110], 1), far: arm([52, 106], 1) },
      },
      cues: [{ word: 'Dumbbells\non thighs', part: 'hands', at: [8, 60] }, { word: 'Feet\nflat', part: 'foot', at: [56, 162] }],
      arrows: [{ a: [104, 66], b: [150, 116], bow: -22, label: 'lie\nback', at: [140, 66] }],
    },
    start: {
      pose: start,
      say: 'Arms straight, shoulder blades squeezed. Lower over 2 s, elbows about 45° from your body.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 46] }, { word: 'Squeeze\nshoulder\nblades', part: 'back', at: [128, 150] }],
      arrows: [{ a: [152, 54], b: [152, 100], label: 'down\n2 s', at: [160, 70] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 84, x1: 122, y: 110 },
      inset: { above: 45, wrong: 90, at: [124, 34], label: 'elbows ~45°' },
      cues: [{ word: 'Beside\nmid-chest', part: 'hands', at: [6, 50] }, { word: 'Wrist over\nelbow', part: 'elbow', at: [6, 92] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Press to\nstraight arms', part: 'hands', at: [6, 46] }, { word: 'Blades stay\nsqueezed', part: 'back', at: [118, 152] }],
      arrows: [{ a: [152, 104], b: [152, 56], label: 'up\n1 s', at: [160, 76] }],
    },
    finish: {
      pose: onChest,
      title: 'Finish safely',
      cues: [{ word: 'Dumbbells\nto chest', part: 'hands', at: [6, 50] }, { word: 'Feet\nflat', part: 'foot', at: [60, 158] }],
      arrows: [{ a: [150, 104], b: [100, 54], bow: 16, label: 'rock up\nto sit', at: [124, 46] }],
    },
    mistake: {
      pose: lying([146, 90], add([146, 90], DEPTH)),
      // the right path: a ghost dumbbell at mid-chest; the wrong one drifts over the face
      behind: () => ghost(dumbbell([100, 110], { deg: -28, scale: 0.8 })),
      extra: () => [...arrow([108, 102], [138, 86], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};

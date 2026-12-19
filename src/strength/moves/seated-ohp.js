/**
 * Seated dumbbell shoulder press: back pad upright, back against it, feet
 * flat; press the dumbbells from chin height to straight overhead. Move
 * file format: docs/strength-moves.md. Cues are standard coaching cues,
 * not trial results (no source in sources.js covers form).
 *
 * muscles is empty on purpose: figure.js has no shoulder muscle, so the
 * deltoid is drawn in lime by figure-presses.js delts() on the cards.
 */
import { bench, dumbbell, leg, arm, blend, add } from '../figure.js';
import { delts, lime } from '../figure-presses.js';

const BENCH = { x0: 40, x1: 180, y: 150, incline: 80, hinge: 110 };
const SEAT = { x0: 40, x1: 110, y: 150 };
const FEET = { near: leg([52, 177], 0, 1), far: leg([58, 177], 0, 1) };
const DEPTH = [5, -2];
const seated = (near, more = {}) => ({ face: -1, hip: [95, 137], lean: 10, upper: 10, head: 0, legs: FEET, arms: { near: arm(near, -1), far: arm(add(near, DEPTH), -1) }, ...more });
const held = (at, faint = false) => dumbbell(at, { deg: -15, scale: 0.7, faint });
const start = seated([103, 37]);
const bottom = seated([83, 82]);

export default {
  id: 'seated-ohp',
  short: 'Seated press',
  muscles: [],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad upright. Sit back on it, dumbbells on your thighs. Kick them up to your shoulders one at a time, palms forward.',
  depth: 'dumbbells at chin height, just above the shoulders',
  up: 'press straight up until your arms are straight, biceps by your ears.',
  finish: 'Lower the dumbbells to your shoulders, then to your thighs, one at a time.',
  mistake: { fault: 'Back arches off the pad', fix: 'ribs down, back on pad', parts: ['back'] },
  supports: [SEAT],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : { near: held(j.near.wrist), far: held(j.far.wrist, true) }),
  cards: {
    setup: {
      pose: seated([66, 120], { arms: { near: arm([66, 120], 1), far: arm([71, 116], 1) } }),
      cues: [{ word: 'Back on\nthe pad', part: 'back', at: [128, 110] }, { word: 'Feet\nflat', part: 'foot', at: [6, 150] }],
      arrows: [{ a: [56, 92], b: [80, 62], bow: -14, label: 'kick up to\nshoulders', at: [6, 46] }],
    },
    start: {
      pose: start,
      say: 'Lower over 2 s to chin height, forearms upright.',
      cues: [{ word: 'Arms\nstraight', part: 'elbow', at: [128, 46] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 110] }],
      arrows: [{ a: [36, 48], b: [36, 96], label: 'down\n2 s', at: [46, 64] }],
      extra: lime(delts),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 100, y: 82 },
      cues: [{ word: 'Forearms\nupright', part: 'elbow', at: [6, 110] }, { word: 'Chin\nheight', part: 'hands', at: [128, 52] }],
      extra: lime(delts),
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Biceps by\nyour ears', part: 'hands', at: [128, 46] }, { word: 'Ribs\ndown', part: 'chest', at: [6, 120] }],
      arrows: [{ a: [36, 98], b: [36, 50], label: 'up\n1 s', at: [46, 66] }],
      extra: lime(delts),
    },
    mistake: {
      // lower back off the pad, chest tipped back: the press leans on the spine
      pose: seated([90, 44], { hip: [88, 137], lean: -12, upper: 24 }),
      ghost: 'start',
    },
  },
};

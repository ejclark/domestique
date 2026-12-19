/**
 * Dumbbell kickback: hinged forward with a flat back, upper arms pinned
 * by the sides, only the forearms swing back until the arms are straight.
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues, not trial results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, add, arrow } from '../figure.js';
import { triceps, lime } from '../figure-presses.js';

const FEET = { near: leg([100, 177], 0, -1), far: leg([96, 177], 0, -1) };
const hinged = (near, bend = 1, more = {}) => ({ hip: [92, 106], lean: 58, head: -18, legs: FEET, arms: { near: arm(near, bend), far: arm(add(near, [1, -1]), bend) }, ...more });
// palms facing in: the handle points at you, so the dumbbell shows short
const held = (at, faint = false) => dumbbell(at, { scale: 0.55, faint });
const start = hinged([80, 96], -1);
const bottom = hinged([107, 115]);

export default {
  id: 'kickback',
  short: 'Kickback',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Dumbbells at your sides, palms in. Soft knees, hinge forward with a flat back, then lift your elbows to your sides.',
  depth: 'forearms hang straight down, elbows still high by your sides',
  up: 'swing only the forearms back until the arms are straight; squeeze.',
  finish: 'Lower the dumbbells and stand up tall.',
  mistake: { fault: 'Upper arms swing down', fix: 'elbows high, pinned to sides', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: held(add(j.near.wrist, [0, 2])), far: held(add(j.far.wrist, [0, 2]), true) }),
  cards: {
    setup: {
      pose: { hip: [99, 99], lean: 2, head: 0, legs: FEET, arms: { near: arm([103, 104], 1), far: arm([100, 104], 1) } },
      cues: [{ word: 'Palms in', part: 'hands', at: [128, 140] }, { word: 'Soft\nknees', part: 'knee', at: [128, 166] }],
      extra: () => [...arrow([118, 40], [156, 72], { bow: -14 }), { k: 'text', at: [154, 96], s: 'hinge', size: 11, c: 'cyan', anchor: 'start', weight: 800 }],
    },
    start: {
      pose: start,
      say: 'Bend only the elbows; let the forearms swing down over 2 s.',
      cues: [{ word: 'Arms\nstraight', part: 'hands', at: [20, 64] }, { word: 'Flat\nback', part: 'back', at: [160, 50] }],
      arrows: [{ a: [70, 108], b: [100, 140], bow: 12, label: 'down\n2 s', at: [40, 140] }],
      extra: lime(triceps),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 92, x1: 124, y: 126 },
      cues: [{ word: 'Elbows high\nby sides', part: 'elbow', at: [6, 52] }, { word: 'Forearms\nstraight down', part: 'hands', at: [6, 150] }],
      extra: lime(triceps),
    },
    up: {
      // halfway: the elbow stays where it was, only the forearm turns
      pose: hinged([90, 110]),
      ghost: 'bottom',
      cues: [{ word: 'Only the\nforearm moves', part: 'hands', at: [6, 56] }, { word: 'Flat\nback', part: 'back', at: [160, 50] }],
      arrows: [{ a: [100, 142], b: [70, 110], bow: -12, label: 'up\n1 s', at: [40, 140] }],
      extra: lime(triceps),
    },
    mistake: {
      // the upper arm drops and swings: momentum, not triceps
      pose: hinged([110, 122], -1),
      ghost: 'bottom',
    },
  },
};

/**
 * Dumbbell kickback: hinged forward with a flat back, upper arms pinned
 * high by the sides, only the forearms swing back until the arms are
 * straight. Move file format: docs/strength-moves.md. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 *
 * The rep starts at the bottom (starts: 'bottom'): forearms hanging
 * straight down, elbows high. Light fixed dumbbells, drawn small.
 */
import { dumbbell, leg, arm, add, arrow } from '../figure.js';
import { triceps, lime } from '../figure-presses.js';

const FEET = { near: leg([100, 177], 0, -1), far: leg([96, 177], 0, -1) };
// neck in line with the back: eyes on the floor a few feet ahead
const hinged = (near, bend = 1, more = {}) => ({ hip: [92, 106], lean: 58, head: -6, legs: FEET, arms: { near: arm(near, bend), far: arm(add(near, [1, -1]), bend) }, ...more });
// palms facing in: the handle points at you, so the dumbbell shows short
const held = (at, faint = false) => dumbbell(at, { scale: 0.55, faint });
const back = hinged([80, 96], -1);
const hang = hinged([107, 115]);

export default {
  id: 'kickback',
  short: 'Kickback',
  starts: 'bottom',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Start light: the fixed 5 or 8 lb dumbbells. Soft knees, big breath, brace; hinge forward, back flat. Lift elbows to your sides.',
  depth: 'arms straight back, in line with your body',
  up: 'swing only the forearms back, both together, until the arms are straight; squeeze.',
  down: 'let the forearms swing down until they hang straight; elbows stay high.',
  mistake: { fault: 'Upper arms swing down', fix: 'pin elbows high; swinging means too heavy', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: held(add(j.near.wrist, [0, 2])), far: held(add(j.far.wrist, [0, 2]), true) }),
  cards: {
    setup: {
      pose: { hip: [99, 99], lean: 2, head: 0, legs: FEET, arms: { near: arm([103, 104], 1), far: arm([100, 104], 1) } },
      cues: [{ word: 'Palms in', part: 'hands', at: [128, 140] }, { word: 'Soft\nknees', part: 'knee', at: [128, 166] }],
      extra: () => [...arrow([118, 40], [156, 72], { bow: -14 }), { k: 'text', at: [132, 96], s: 'hips back,', size: 11, c: 'cyan', anchor: 'start', weight: 800 }, { k: 'text', at: [132, 109], s: 'hinge', size: 11, c: 'cyan', anchor: 'start', weight: 800 }],
    },
    start: {
      pose: hang,
      say: 'Elbows high by your sides, forearms hanging straight down, back flat, eyes on the floor a few feet ahead.',
      cues: [{ word: 'Elbows high\nby sides', part: 'elbow', at: [6, 52] }, { word: 'Eyes a few\nfeet ahead', part: 'head', at: [124, 112] }],
      extra: lime(triceps),
    },
    top: {
      pose: back,
      depthAt: { x0: 52, x1: 92, y: 98 },
      ghost: 'start',
      cues: [{ word: 'Arms\nstraight', part: 'hands', at: [20, 64] }, { word: 'Flat\nback', part: 'back', at: [128, 43] }],
      arrows: [{ a: [100, 142], b: [70, 110], bow: -12, label: 'up\n1 s', at: [40, 140] }],
      extra: lime(triceps),
    },
    down: {
      // halfway: the elbow stays where it was, only the forearm turns
      pose: hinged([90, 110]),
      ghost: 'top',
      cues: [{ word: 'Only the\nforearm moves', part: 'hands', at: [6, 56] }, { word: 'Flat\nback', part: 'back', at: [128, 43] }],
      arrows: [{ a: [70, 108], b: [100, 140], bow: 12, label: 'down\n2 s', at: [40, 140] }],
      extra: lime(triceps),
    },
    mistake: {
      // the upper arm drops and swings: momentum, not triceps
      pose: hinged([110, 122], -1),
      ghost: 'start',
    },
  },
};

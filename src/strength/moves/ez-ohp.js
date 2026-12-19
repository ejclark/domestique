/**
 * Standing EZ-bar overhead press: hands on the straight part just wider
 * than the shoulders, glutes and belly braced, press the bar from the
 * shoulders to straight arms over the shoulder joints. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 *
 * The pickup is the risky moment, so the Set up card lifts the bar off the
 * bench (not the floor) with a flat back; the Finish card sets it back.
 * scale 0.78 fits the arms overhead under the title; the rep starts at
 * the bottom (bar at the shoulders). muscles is empty on purpose: the
 * deltoid is drawn by figure-presses.js delts().
 */
import { bench, leg, arm, blend, add, ezEnd } from '../figure.js';
import { delts, lime, overShoulder } from '../figure-presses.js';

const BENCH = { x0: 122, x1: 196, y: 140 };
const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const stand = (near, more = {}) => ({ hip: [99, 98], lean: 0, head: 0, legs: FEET, arms: { near: arm(near, 1), far: arm(add(near, [-3, -1]), 1) }, ...more });
const up = overShoulder(stand([0, 0]));
const top = { ...stand(up), arms: { near: arm(up, 1), far: arm(add(up, [-3, 0]), 1) } };
// bar at the shoulders: upper arm down and forward, forearm upright, hands at chin height
const low = stand([113, 47]);
const thighs = stand([104, 104], { arms: { near: arm([104, 104], -1), far: arm([101, 104], -1) } });
// hinged at the bench, flat back, arms long: the bar on the pad
const pickup = { hip: [90, 108], lean: 50, head: -8, legs: { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) }, arms: { near: arm([127, 131.5], -1), far: arm([124, 131.5], -1) } };

export default {
  id: 'ez-ohp',
  bail: 'overhead',
  short: 'EZ overhead press',
  scale: 0.78,
  starts: 'bottom',
  muscles: [],
  tempo: { down: 2, up: 1 },
  setup: 'Bar on the bench. Hinge with a flat back, hands just wider than shoulders; stand up, then curl the bar to your shoulders.',
  depth: 'arms straight, the bar over your shoulders',
  up: 'press straight up, chin back a little to let the bar by, to straight arms. Hips stay still.',
  down: 'lower to your upper chest, or as far as is comfortable; forearms upright.',
  finish: 'Lower the bar to your shoulders, then to your thighs. Hinge with a flat back and set it on the bench.',
  mistake: { fault: 'Leaning back to press', fix: 'ribs down, squeeze glutes, stand tall', parts: ['back'] },
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'setup' || card === 'finish' ? bench(BENCH) : []),
  hold: (j) => ({ near: ezEnd(j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: pickup,
      cues: [{ word: 'Hips back,\nflat back', part: 'back', at: [128, 50] }, { word: 'On the\nbench', part: 'hands', at: [148, 110] }, { word: 'Soft\nknees', part: 'knee', at: [6, 150] }],
      arrows: [{ a: [40, 120], b: [40, 50], label: 'stand\nup', at: [50, 74] }],
    },
    start: {
      pose: low,
      say: 'Bar at your upper chest, forearms upright, glutes tight. Brace before each rep.',
      cues: [{ word: 'Forearms\nupright', part: 'elbow', at: [128, 92] }, { word: 'Glutes\ntight', part: 'glutes', at: [6, 110] }],
      extra: lime(delts),
    },
    top: {
      pose: top,
      depthAt: { x0: 82, x1: 118, y: up[1] },
      ghost: 'start',
      cues: [{ word: 'Arms\nstraight', part: 'hands', at: [128, 46] }, { word: 'Stand\ntall', part: 'hips', at: [128, 110] }],
      arrows: [{ a: [36, 60], b: [36, 6], label: 'up\n1 s', at: [46, 26] }],
      extra: lime(delts),
    },
    down: {
      pose: blend(top, low, 0.45),
      ghost: 'top',
      cues: [{ word: 'Forearms\nupright', part: 'elbow', at: [128, 92] }, { word: 'Glutes\ntight', part: 'glutes', at: [6, 110] }],
      arrows: [{ a: [36, 6], b: [36, 60], label: 'down\n2 s', at: [46, 22] }],
      extra: lime(delts),
    },
    finish: {
      pose: thighs,
      title: 'Finish safely',
      ghost: 'start',
      cues: [{ word: 'Bar to\nthighs', part: 'hands', at: [6, 110] }, { word: 'Then hinge\nto the bench', part: 'hips', at: [6, 150] }],
      arrows: [{ a: [76, 64], b: [76, 106], bow: -8, label: 'shoulders,\nthen thighs', at: [0, 36] }],
    },
    mistake: {
      // hips pushed forward, chest tipped back: the press leans on the lower back
      pose: { ...stand([96, 2], { hip: [104, 98], lean: -14, head: 6 }), arms: { near: arm([96, 2], 1), far: arm([93, 2], 1) } },
      ghost: 'top',
    },
  },
};

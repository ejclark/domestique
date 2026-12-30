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
  depth: 'arms straight, the bar over your shoulders',
  up: 'press straight up, chin back a little to let the bar by, to straight arms. Hips stay still.',
  mistake: { fault: 'Leaning back to press', fix: 'ribs down, squeeze glutes, stand tall', parts: ['back'] },
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'setup' || card === 'finish' ? bench(BENCH) : []),
  hold: (j) => ({ near: ezEnd(j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: pickup,
    },
    start: {
      pose: low,
      extra: lime(delts),
    },
    top: {
      pose: top,
      depthAt: { x0: 82, x1: 118, y: up[1] },
      ghost: 'start',
      extra: lime(delts),
    },
    down: {
      pose: blend(top, low, 0.45),
      ghost: 'top',
      extra: lime(delts),
    },
    finish: {
      pose: thighs,
      title: 'Finish safely',
      ghost: 'start',
    },
    mistake: {
      // hips pushed forward, chest tipped back: the press leans on the lower back
      pose: { ...stand([96, 2], { hip: [104, 98], lean: -14, head: 6 }), arms: { near: arm([96, 2], 1), far: arm([93, 2], 1) } },
      ghost: 'top',
    },
  },
};

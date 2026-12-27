/**
 * Standing dumbbell shoulder press: feet hip-width, glutes and belly
 * braced, press the dumbbells from the shoulders to straight arms over the
 * shoulder joints. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 *
 * scale 0.78 shrinks the figure so the arms fit under the title overhead.
 * The rep starts at the bottom (dumbbells at the shoulders); a Finish card
 * shows the way down: to the shoulders, then to your sides. muscles is
 * empty on purpose: the deltoid is drawn by figure-presses.js delts().
 */
import { dumbbell, leg, arm, blend, add } from '../figure.js';
import { delts, lime, overShoulder } from '../figure-presses.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const DEPTH = [-4, -1];
const stand = (near, far = add(near, DEPTH), more = {}) => ({ hip: [99, 98], lean: 0, head: 0, legs: FEET, arms: { near: arm(near, 1), far: arm(far, 1) }, ...more });
const held = (at, faint = false) => dumbbell(at, { deg: 15, scale: 0.7, faint });
const up = overShoulder(stand([0, 0]));
const top = stand(up, add(up, [-4, 0]));
// dumbbells at the shoulders: upper arm down and forward, forearm upright, hands at chin height
const low = stand([113, 47], [112, 48]); // r9: the far hand a touch lower keeps its elbow inside 155°
const sides = stand([100, 104.5], [97, 104.5], { arms: { near: arm([100, 104.5], -1), far: arm([97, 104.5], -1) } });

export default {
  id: 'ohp',
  bail: 'overhead',
  short: 'Standing press',
  scale: 0.78,
  starts: 'bottom',
  muscles: [],
  tempo: { down: 2, up: 1 },
  setup: 'Feet hip-width, dumbbells at your sides. Curl them to your shoulders, palms forward. Squeeze glutes, brace your belly.',
  depth: 'arms straight, the dumbbells over your shoulders',
  up: 'press straight up to straight arms, biceps by your ears. Hips stay still.',
  down: 'lower to chin height or just below, as far as is comfortable; forearms upright.',
  finish: 'Lower the dumbbells to your shoulders, then to your sides, knees soft. Never drop them from overhead.',
  mistake: { fault: 'Leaning back to press', fix: 'ribs down, squeeze glutes, stand tall', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => (card === 'setup' || card === 'finish'
    ? { near: dumbbell(add(j.near.wrist, [0, 2]), { scale: 0.7 }), far: dumbbell(add(j.far.wrist, [0, 2]), { scale: 0.7, faint: true }) }
    : { near: held(j.near.wrist), far: held(j.far.wrist, true) }),
  cards: {
    setup: {
      pose: sides,
      cues: [{ word: 'Feet\nhip-width', part: 'foot', at: [128, 150] }, { word: 'Glutes\ntight', part: 'glutes', at: [6, 110] }],
      arrows: [{ a: [124, 96], b: [124, 52], bow: -8, label: 'curl\nup', at: [134, 62] }],
    },
    start: {
      pose: low,
      say: 'Dumbbells at your shoulders, palms forward, forearms upright, elbows a little in front. Brace before each rep.',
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
      pose: sides,
      title: 'Finish safely',
      ghost: 'start',
      cues: [{ word: 'Dumbbells\nto sides', part: 'hands', at: [128, 120] }, { word: 'Soft\nknees', part: 'knee', at: [128, 160] }],
      arrows: [{ a: [76, 64], b: [76, 106], bow: -8, label: 'shoulders,\nthen sides', at: [0, 36] }],
    },
    mistake: {
      // hips pushed forward, chest tipped back: the press leans on the lower back
      pose: stand([96, 2], add([96, 2], DEPTH), { hip: [104, 98], lean: -14, head: 6 }),
      ghost: 'top',
    },
  },
};

/**
 * Incline dumbbell curl: sitting back on the incline bench, arms hanging
 * straight down behind the body line, palms forward. The stretch at the
 * bottom is the point of the lift, so the elbows stay back. The rep starts
 * at the bottom, arms hanging; the Finish card sits back up with the
 * dumbbells on the thighs before standing (fix list r3: get out). Move file
 * format: docs/strength-moves.md; arm parts: figure-arms.js. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, leg, arm, add } from '../figure.js';
import { biceps, dbInHand, PALMS_UP } from '../figure-arms.js';

const BENCH = { x0: 30, x1: 152, y: 132, incline: 60, hinge: 92 }; // a real back-pad notch (kit-facts: 0/15/30/45/60/75/85)
const ELBOW = [103.8, 110.4]; // by the side, under the shoulder
const hand = (deg) => add(ELBOW, [27 * Math.cos((deg * Math.PI) / 180), 27 * Math.sin((deg * Math.PI) / 180)]);
const sit = (wrist, more = {}) => ({
  face: -1, hip: [79, 124], lean: 30, head: 0, // torso along the 60° pad
  legs: { near: leg([40, 177], 180, 1), far: leg([46, 177], 180, 1) },
  arms: { near: arm(wrist, -1), far: arm(add(wrist, [3, -2]), -1) },
  ...more,
});
const top = sit(hand(-125)); // r9: inside the elbow's 155°
// two-step set-up, first frame: sitting up on the seat, a dumbbell standing on each thigh
const seated = sit([60, 116], { lean: 0, head: 0 });
const bottom = sit(hand(92));
const lime = (j) => biceps(j);

export default {
  id: 'incline-curl',
  short: 'Incline curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  depth: 'curl until the dumbbells reach your shoulders',
  up: 'curl both arms together to your shoulders. The elbows keep pointing at the floor.',
  mistake: { fault: 'Elbows swing forward', fix: 'elbows point down; swinging? Go lighter', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: dbInHand(j, 'near', { yaw: PALMS_UP }), far: dbInHand(j, 'far', { yaw: PALMS_UP }) }),
  cards: {
    setup: {
      frames: [
        { pose: seated, say: 'Sit, dumbbells on thighs' },
        { pose: bottom, say: 'Lie back, arms hang down' },
      ],
    },
    start: {
      pose: bottom,
      extra: lime,
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 62, x1: 88, y: 80 }, // shoulder height, in front of the chest
      extra: lime,
    },
    down: {
      pose: sit(hand(-170)),
      ghost: 'top',
      extra: lime,
    },
    finish: {
      title: 'Sit up',
      pose: seated,
    },
    mistake: {
      // the upper arm swings forward off the body line, the shoulder lifts it
      pose: sit([86, 80]),
      extra: () => [
        { k: 'circle', at: ELBOW, r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[111, 112], [128, 116]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [130, 120], s: 'elbow here', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
  },
};

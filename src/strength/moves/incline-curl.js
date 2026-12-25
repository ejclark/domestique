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
  setup: 'Back pad at 60°, seat one notch up (10°). Sit, dumbbells on thighs, lie back, head on the pad.',
  depth: 'curl until the dumbbells reach your shoulders',
  up: 'curl both arms together to your shoulders. The elbows keep pointing at the floor.',
  down: 'lower slowly until your arms hang straight. Stop the set while you could still do 2-3 more good reps.',
  finish: 'Curl them up, then sit up with the dumbbells resting on your thighs. Then stand.',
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
      say: 'Arms hanging straight down, palms forward, a stretch in the front of the arm. Head and shoulders on the pad.',
      cues: [
        { word: 'Arms hang\nstraight', part: 'hands', at: [128, 154] },
        { word: 'Shoulders\non the pad', part: 'shoulder', at: [122, 44] },
      ],
      extra: lime,
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 62, x1: 88, y: 80 }, // shoulder height, in front of the chest
      cues: [
        { word: 'Elbows\nstay back', part: 'elbow', at: [130, 120] },
        { word: 'Head on\nthe pad', part: 'head', at: [138, 44] },
      ],
      arrows: [{ a: [186, 104], b: [186, 60], label: 'up\n1 s', at: [156, 78] }],
      extra: lime,
    },
    down: {
      pose: sit(hand(-170)),
      ghost: 'top',
      cues: [
        { word: 'Slow, all\nthe way', part: 'hands', at: [128, 154] },
        { word: 'Elbows\nstay back', part: 'elbow', at: [130, 120] },
      ],
      arrows: [{ a: [186, 60], b: [186, 104], label: 'down\n2 s', at: [146, 78] }],
      extra: lime,
    },
    finish: {
      title: 'Sit up',
      pose: seated,
      cues: [
        { word: 'Dumbbells\non thighs', part: 'hands', at: [118, 150] },
        { word: 'Sit up,\nthen stand', part: 'chest', at: [128, 60] },
      ],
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

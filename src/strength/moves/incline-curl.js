/**
 * Incline dumbbell curl: sitting back on the incline bench, arms hanging
 * straight down behind the body line, palms forward. The stretch at the
 * bottom is the point of the lift, so the elbows stay back. Move file
 * format: docs/strength-moves.md; arm parts: figure-arms.js. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, leg, arm, add } from '../figure.js';
import { biceps, dbInHand } from '../figure-arms.js';

const BENCH = { x0: 30, x1: 152, y: 132, incline: 55, hinge: 92 };
const ELBOW = [107.5, 112.7]; // by the side, under the shoulder
const hand = (deg) => add(ELBOW, [27 * Math.cos((deg * Math.PI) / 180), 27 * Math.sin((deg * Math.PI) / 180)]);
const sit = (wrist, more = {}) => ({
  face: -1, hip: [79, 124], lean: 35, head: 0,
  legs: { near: leg([40, 177], 180, 1), far: leg([46, 177], 180, 1) },
  arms: { near: arm(wrist, -1), far: arm(add(wrist, [3, -2]), -1) },
  ...more,
});
const top = sit(hand(-105));
const bottom = sit(hand(92));
const lime = (j) => biceps(j);

export default {
  id: 'incline-curl',
  short: 'Incline curl',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Set the back pad to a medium incline. Sit back, head on the pad, feet flat, dumbbells hanging, palms forward.',
  depth: 'arms hanging straight down, a stretch in the front of the arm',
  up: 'curl to your shoulders. The elbows stay pointing at the floor.',
  mistake: { fault: 'Elbows swing forward', fix: 'elbows point at the floor', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: dbInHand(j), far: dbInHand(j, 'far') }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Head on\nthe pad', part: 'head', at: [130, 44] },
        { word: 'Arms hang\nstraight', part: 'hands', at: [128, 150] },
        { word: 'Feet\nflat', part: 'foot', at: [6, 140] },
      ],
    },
    start: {
      pose: top,
      say: 'Curl up once to begin. Lower over 2 s, all the way down.',
      cues: [
        { word: 'Elbows\nstay back', part: 'elbow', at: [130, 120] },
        { word: 'Head on\nthe pad', part: 'head', at: [138, 44] },
      ],
      arrows: [{ a: [186, 60], b: [186, 104], label: 'down\n2 s', at: [146, 78] }],
      extra: lime,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 112, x1: 146, y: 140 },
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [128, 154] },
        { word: 'Shoulders\non the pad', part: 'shoulder', at: [122, 44] },
      ],
      extra: lime,
    },
    up: {
      pose: sit(hand(-170)),
      ghost: 'bottom',
      cues: [
        { word: 'Elbows\nstay back', part: 'elbow', at: [130, 120] },
        { word: 'Head on\nthe pad', part: 'head', at: [138, 44] },
      ],
      arrows: [{ a: [186, 104], b: [186, 60], label: 'up\n1 s', at: [156, 78] }],
      extra: lime,
    },
    mistake: {
      // the upper arm swings forward off the body line, the shoulder lifts it
      pose: sit([86, 80]),
      extra: () => [
        { k: 'circle', at: ELBOW, r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[115, 114], [128, 116]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [130, 120], s: 'elbow here', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
  },
};

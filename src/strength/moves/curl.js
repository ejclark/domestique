/**
 * Dumbbell curl, standing, palms forward, seen side-on: the elbow stays by
 * the ribs and only the forearm moves. The dumbbell shows end-on (its
 * handle points at you). Move file format: docs/strength-moves.md; arm
 * parts: figure-arms.js. Cues are standard coaching cues, not trial results
 * (no source in sources.js covers form).
 */
import { arrow } from '../figure.js';
import { biceps, dbInHand, standSide, gripInset, curlHand } from '../figure-arms.js';

const top = standSide(curlHand(-55));
const bottom = standSide(curlHand(84));
const lime = (j) => biceps(j);

export default {
  id: 'curl',
  short: 'Curl',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Stand tall, feet hip-width, a dumbbell in each hand at your sides, palms facing forward. Elbows by your ribs.',
  depth: 'arms straight at your sides, then curl again',
  up: 'curl until the dumbbells reach your shoulders. Only the forearms move.',
  mistake: { fault: 'Swinging with your back', fix: 'stand still, lighter weight', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dbInHand(j), far: dbInHand(j, 'far') }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Dumbbell\nin each hand', part: 'hands', at: [128, 112] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 70] },
        { word: 'Feet\nhip-width', part: 'foot', at: [134, 152] },
      ],
      extra: () => gripInset(118, 34, 'forward', 'palms forward'),
    },
    start: {
      pose: top,
      say: 'Curl up once to begin. Lower over 2 s; elbows stay by your sides.',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'Stand\ntall', part: 'chest', at: [6, 46] },
      ],
      arrows: [{ a: [148, 60], b: [136, 112], bow: -18, label: 'down\n2 s', at: [158, 90] }],
      extra: lime,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 116, x1: 150, y: 104 },
      cues: [
        { word: 'Arms\nstraight', part: 'elbow', at: [6, 84] },
        { word: 'Shoulders\nback', part: 'shoulder', at: [6, 46] },
      ],
      extra: lime,
    },
    up: {
      pose: standSide(curlHand(22)),
      ghost: 'bottom',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'No lean\nback', part: 'back', at: [6, 130] },
      ],
      arrows: [{ a: [146, 118], b: [154, 64], bow: 16, label: 'up\n1 s', at: [166, 92] }],
      extra: lime,
    },
    mistake: {
      // torso thrown back, hips pushed forward to heave the weight up
      pose: standSide([118, 72], { hip: [104, 98], lean: -16, head: 8 }),
      extra: () => arrow([80, 64], [58, 74], { c: 'amber', w: 3, dash: [4, 3], bow: 6 }),
    },
  },
};

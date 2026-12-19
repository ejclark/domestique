/**
 * Dumbbell curl, standing, palms forward, seen side-on: the rep starts at
 * the bottom, arms straight; the elbows stay close to the ribs (a little
 * drift forward at the top is normal) and the forearms do the moving. The
 * dumbbell shows end-on (its handle points at you). Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { arrow } from '../figure.js';
import { biceps, dbInHand, standSide, gripInset, curlHand } from '../figure-arms.js';

const bottom = standSide(curlHand(84));
const top = standSide(curlHand(-55, { upperDeg: 10 }));
const lime = (j) => biceps(j);

export default {
  id: 'curl',
  short: 'Curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Stand tall, feet hip-width, a dumbbell in each hand at your sides, palms forward. Pick a weight that leaves 2-3 reps in the tank.',
  depth: 'curl until the dumbbells reach your shoulders',
  up: 'curl both arms together to your shoulders. Elbows by your sides, wrists straight, body still.',
  down: 'lower slowly all the way, until your arms are straight. No bounce at the bottom.',
  mistake: { fault: 'Swinging with your back', fix: 'stand still; swinging? Go lighter', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dbInHand(j), far: dbInHand(j, 'far') }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Dumbbell\nin each hand', part: 'hands', at: [128, 112] },
        { word: 'Feet\nhip-width', part: 'foot', at: [134, 152] },
      ],
      extra: () => gripInset(118, 34, 'forward', 'palms forward'),
    },
    start: {
      pose: bottom,
      say: 'Arms straight at your sides, palms forward, elbows by your ribs. Both arms work together.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [132, 120] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 84] },
        { word: 'Stand\ntall', part: 'chest', at: [6, 46] },
      ],
      extra: lime,
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 128, x1: 160, y: 56 },
      cues: [
        { word: 'Elbows close\nto your sides', part: 'elbow', at: [6, 92] },
        { word: 'Body\nstill', part: 'hips', at: [6, 140] },
        { word: 'Wrists\nstraight', part: 'hands', at: [130, 140] },
      ],
      arrows: [{ a: [146, 118], b: [158, 66], bow: 16, label: 'up\n1 s', at: [166, 96] }],
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22)),
      ghost: 'top',
      cues: [
        { word: 'Slow, all\nthe way', part: 'hands', at: [128, 140] },
        { word: 'No lean\nback', part: 'back', at: [6, 110] },
      ],
      arrows: [{ a: [150, 58], b: [140, 112], bow: -18, label: 'down\n2 s', at: [160, 82] }],
      extra: lime,
    },
    mistake: {
      // torso thrown back, hips pushed forward to heave the weight up
      pose: standSide([118, 72], { hip: [104, 98], lean: -16, head: 8 }),
      extra: () => arrow([80, 64], [58, 74], { c: 'amber', w: 3, dash: [4, 3], bow: 6 }),
    },
  },
};

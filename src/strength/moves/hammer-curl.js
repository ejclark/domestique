/**
 * Hammer curl, standing, palms facing in (thumbs up), seen side-on: the
 * dumbbell shows whole because its handle runs front to back. Move file
 * format: docs/strength-moves.md; arm parts: figure-arms.js. Cues are
 * standard coaching cues, not trial results (no source in sources.js covers
 * form).
 */
import { biceps, dbInHand, standSide, gripInset, curlHand } from '../figure-arms.js';

const top = standSide(curlHand(-55));
const bottom = standSide(curlHand(84));
const lime = (j) => biceps(j);
const hammer = (j, side = 'near') => dbInHand(j, side, { scale: 1.1 });

export default {
  id: 'hammer-curl',
  short: 'Hammer curl',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Stand tall, feet hip-width, a dumbbell in each hand at your sides, palms facing in, thumbs forward.',
  depth: 'arms straight at your sides, thumbs still forward',
  up: 'curl until the dumbbells reach your shoulders, thumbs up the whole way.',
  mistake: { fault: 'Elbows drift forward', fix: 'elbows stay by your sides', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: hammer(j), far: hammer(j, 'far') }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Thumbs\nforward', part: 'hands', at: [130, 112] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 70] },
        { word: 'Feet\nhip-width', part: 'foot', at: [134, 152] },
      ],
      extra: () => gripInset(118, 34, 'in', 'palms facing in'),
    },
    start: {
      pose: top,
      say: 'Curl up once to begin. Lower over 2 s; thumbs stay up.',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'Stand\ntall', part: 'chest', at: [6, 46] },
      ],
      arrows: [{ a: [148, 60], b: [136, 112], bow: -18, label: 'down\n2 s', at: [158, 90] }],
      extra: lime,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 118, x1: 152, y: 104 },
      cues: [
        { word: 'Arms\nstraight', part: 'elbow', at: [6, 84] },
        { word: 'Thumbs\nforward', part: 'hands', at: [134, 126] },
      ],
      extra: lime,
    },
    up: {
      pose: standSide(curlHand(22)),
      ghost: 'bottom',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'Thumbs\nup', part: 'hands', at: [136, 150] },
      ],
      arrows: [{ a: [146, 118], b: [154, 64], bow: 16, label: 'up\n1 s', at: [166, 92] }],
      extra: lime,
    },
    mistake: {
      // the upper arm swings forward, so the shoulder lifts the weight
      pose: standSide([136, 52], { farOff: [-6, 4] }),
      // where the elbow belongs: by the ribs
      extra: () => [
        { k: 'circle', at: [103, 80], r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[96, 80], [70, 96]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [14, 104], s: 'elbow here', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
  },
};

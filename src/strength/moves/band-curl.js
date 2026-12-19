/**
 * Band curl: stand on the middle of the band, an end (or handle) in each
 * hand, palms forward, seen side-on. The band pulls hardest at the top, so
 * the lowering is where control matters. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { add } from '../figure.js';
import { biceps, standSide, curlHand, bandLine, bandUnderfoot, bandInset } from '../figure-arms.js';

const UNDER = [115, 179]; // the band's middle, under the middle of the feet
const top = standSide(curlHand(-55));
const bottom = standSide(curlHand(84));
const lime = (j) => biceps(j);
const grip = (w, faint) => [{ k: 'cap', a: add(w, [-1, -6]), b: add(w, [1, 6]), w: 4, c: faint ? 'far' : 'kit' }];

export default {
  id: 'band-curl',
  short: 'Band curl',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Stand on the middle of the band, feet hip-width. Hold an end in each hand at your sides, palms forward.',
  depth: 'arms straight at your sides, a little tension still on the band',
  up: 'curl your hands to your shoulders. Elbows stay by your ribs.',
  finish: 'Lower all the way, then step off the band. Never let it snap back.',
  mistake: { fault: 'Elbows drift forward', fix: 'elbows stay by your sides', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => bandUnderfoot(90, 124),
  hold: (j) => ({
    near: [...bandLine(UNDER, j.near.wrist, { bow: -10 }), ...grip(j.near.wrist)],
    far: [...bandLine(add(UNDER, [-4, 0]), j.far.wrist, { bow: -10, faint: true }), ...grip(j.far.wrist, true)],
  }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Band under\nmid-foot', part: 'foot', at: [128, 152] },
        { word: 'Palms\nforward', part: 'hands', at: [134, 114] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 70] },
      ],
      extra: () => bandInset(118, 34, 'both feet on it'),
    },
    start: {
      pose: top,
      say: 'Curl up once to begin. Lower over 2 s; don\'t let the band pull you.',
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
        { word: 'Band stays\nunder feet', part: 'foot', at: [124, 152] },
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
      // the upper arm swings forward, so the shoulder takes the load
      pose: standSide([136, 52], { farOff: [-6, 4] }),
      extra: () => [
        { k: 'circle', at: [103, 80], r: 7, c: 'none', stroke: 'cyan', sw: 2 },
        { k: 'line', pts: [[96, 80], [70, 96]], w: 1.5, c: 'cyan' },
        { k: 'text', at: [14, 104], s: 'elbow here', size: 11, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
  },
};

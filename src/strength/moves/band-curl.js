/**
 * Band curl: stand on the middle of the band, an end (or handle) in each
 * hand, palms forward, seen side-on. The rep starts at the bottom, arms
 * straight. The band pulls hardest at the top, so the lowering is where
 * control matters. Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { add } from '../figure.js';
import { biceps, standSide, curlHand, bandLine, bandUnderfoot, bandInset } from '../figure-arms.js';

const UNDER = [115, 179]; // the band's middle, under the middle of the feet
const bottom = standSide(curlHand(84));
const top = standSide(curlHand(-55, { upperDeg: 10 }));
const lime = (j) => biceps(j);
const grip = (w, faint) => [{ k: 'cap', a: add(w, [-1, -6]), b: add(w, [1, 6]), w: 4, c: faint ? 'far' : 'kit' }];

export default {
  id: 'band-curl',
  short: 'Band curl',
  starts: 'bottom',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Stand on the middle of the band, feet hip-width. A handle in each hand at your sides, palms forward.',
  depth: 'curl until your hands reach your shoulders',
  up: 'curl both arms together to your shoulders. Elbows stay close to your ribs.',
  down: 'lower slowly until your arms are straight, a little tension still on the band.',
  finish: 'Lower all the way, then step off the band. Never let it snap back.',
  mistake: { fault: 'Elbows drift forward', fix: 'elbows by your sides; drifting? Lighter band', parts: ['elbow'] },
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
      pose: bottom,
      say: 'Arms straight at your sides, palms forward, a little tension on the band already.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', at: [132, 118] },
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 84] },
        { word: 'Band stays\nunder feet', part: 'foot', at: [124, 152] },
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
      ],
      arrows: [{ a: [148, 120], b: [160, 68], bow: 16, label: 'up\n1 s', at: [168, 98] }],
      extra: lime,
    },
    down: {
      pose: standSide(curlHand(22)),
      ghost: 'top',
      cues: [
        { word: 'Slow against\nthe band', part: 'hands', at: [6, 120] },
        { word: 'Stand\ntall', part: 'chest', at: [6, 46] },
      ],
      arrows: [{ a: [152, 56], b: [142, 108], bow: -18, label: 'down\n2 s', at: [162, 80] }],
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

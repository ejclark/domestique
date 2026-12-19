/**
 * Band lateral raise: stand on the middle of the band, an end in each hand, seen from the front (the arms move out
 * to the sides, which a side view can't show). Move file format:
 * docs/strength-moves.md; arm parts: figure-arms.js. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { leg, arm, blend } from '../figure.js';
import { delt, frontBody, yoke, note, shrug, bandLine, bandUnderfoot } from '../figure-arms.js';

const X = 110; // the body's centre line
const legs = { near: leg([X + 16, 177], 0, -1), far: leg([X - 16, 177], 180, 1) };
const stand = (near, far, more = {}) => ({ hip: [X, 99], lean: 0, head: 0, legs, arms: { near: arm(near, -1), far: arm(far, 1) }, ...more });
const mirror = (p) => [2 * X - p[0], p[1]];
const grip = (w) => [{ k: 'cap', a: [w[0] - 5, w[1]], b: [w[0] + 5, w[1]], w: 4, c: 'kit' }];

const sides = stand([134, 98], mirror([134, 98]));
const top = stand([161, 60], mirror([161, 60]));
const lime = (j) => [...yoke(j), ...delt(j, 'near'), ...delt(j, 'far')];
const FRONT = note([196, 196], 'front view', { anchor: 'end' });

export default {
  id: 'band-lateral-raise',
  short: 'Band raise',
  muscles: [], // side delts: drawn lime by figure-arms.js delt()
  tempo: { down: 2, up: 1 },
  setup: 'Stand on the middle of the band, feet hip-width. Hold an end in each hand at your sides, palms in, elbows a little bent.',
  depth: 'hands back by your thighs, just short of touching, then raise again',
  up: 'lead with the elbows, out to the sides, and stop at shoulder height.',
  finish: 'Lower all the way, then step off the band. Never let it snap back.',
  mistake: { fault: 'Shrugging up high', fix: 'shoulders down, stop level', parts: [] }, // marked by the shrug arrows (figure-arms.js),
  supports: [],
  sources: [],
  kit: () => bandUnderfoot(X - 24, X + 24),
  // the far limbs repainted bright (front view) ride in hold so the looping demo gets them too
  hold: (j, card) => ({
    near: [
      ...frontBody(j), ...(card === 'setup' || card === 'mistake' ? [] : delt(j, 'far')),
      ...bandLine([X + 17, 180], j.near.wrist, { bow: 3 }), ...bandLine([X - 17, 180], j.far.wrist, { bow: -3 }),
      ...grip(j.near.wrist), ...grip(j.far.wrist),
    ],
    far: [],
  }),
  cards: {
    setup: {
      pose: sides,
      cues: [
        { word: 'Band under\nboth feet', part: 'foot', at: [140, 118] },
        { word: 'Palms\nin', part: 'hands', at: [150, 80] },
        { word: 'Elbows a\nlittle bent', part: 'elbow', side: 'far', at: [6, 60] },
      ],
      extra: (j) => [...yoke(j), ...FRONT],
    },
    start: {
      pose: top,
      say: 'Raise to shoulder height to begin. Lower over 2 s; the band wants to pull you down fast.',
      cues: [
        { word: 'Shoulder\nheight', part: 'hands', side: 'far', at: [6, 98] },
        { word: 'Shoulders\ndown', part: 'shoulder', side: 'far', at: [6, 150] },
      ],
      arrows: [{ a: [182, 78], b: [150, 128], bow: -16, label: 'down\n2 s', at: [150, 146] }],
      extra: (j) => [...lime(j), ...FRONT],
    },
    bottom: {
      pose: sides,
      depthAt: { x0: 144, x1: 180, y: 106 },
      cues: [
        { word: 'Hands by\nthighs', part: 'hands', at: [140, 128] },
        { word: 'Stand\nstill', part: 'hips', at: [6, 120] },
      ],
      extra: (j) => [...lime(j), ...FRONT],
    },
    up: {
      pose: blend(top, sides, 0.45),
      ghost: 'bottom',
      cues: [
        { word: 'Lead with\nelbows', part: 'elbow', at: [138, 46] },
        { word: 'Shoulders\ndown', part: 'shoulder', side: 'far', at: [6, 98] },
      ],
      arrows: [{ a: [152, 128], b: [184, 84], bow: 14, label: 'up\n1 s', at: [160, 146] }],
      extra: (j) => [...lime(j), ...FRONT],
    },
    mistake: {
      // arms past shoulder height, shoulders hunched up to the ears
      pose: stand([158, 42], mirror([158, 42])),
      extra: (j) => [
        ...yoke(j), ...shrug(j),
        { k: 'line', pts: [[44, 62], [176, 62]], w: 2, c: 'cyan', dash: [5, 3] },
        ...note([176, 74], 'stop here', { anchor: 'end', c: 'cyan' }),
        ...FRONT,
      ],
    },
  },
};

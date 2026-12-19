/**
 * Band lateral raise: stand on the middle of the band, an end in each hand,
 * drawn from the front (figure-views.js). The rep starts at the bottom,
 * hands by the thighs; the arms rise a little in front of straight out
 * (about 30 degrees forward). The band pulls hardest at the top, so the
 * way down is slow. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { leg, arm } from '../figure.js';
import { planeInset, shrug, bandLine, bandUnderfoot } from '../figure-arms.js';

const legs = { near: leg([113, 175.5], 20, -1), far: leg([87, 175.5], 160, 1) };
// bend 0 (figure-views.js): the arm drawn straight from shoulder to hand, shortened as it points a
// little toward you. Start uses it, so the looping rep (which keeps Start's bend) never folds the
// elbows mid-way; the still Top and Down cards show the soft bend.
const stand = (near, far, b = 1) => ({ hip: [100, 100], lean: 0, head: 0, legs, arms: { near: arm(near, -b), far: arm(far, b) } });
const mirror = (p) => [200 - p[0], p[1]];
const both = (p, b = 1) => stand(p, mirror(p), b);

// the hand on its arc about the shoulder (shoulders at y 52): deg from hanging straight down
const R = 53; // a touch short of the full 55: elbows soft
const at = (deg) => [115 + R * Math.sin((deg * Math.PI) / 180), 52 + R * Math.cos((deg * Math.PI) / 180)];
const sides = both(at(6), 0); // handles against the sides of the thighs (a slight forward elbow bend doesn't show from the front)
const top = both(at(85)); // hands level with the shoulders, elbows a touch higher
const F = 'front';
const grip = (w) => [{ k: 'cap', a: [w[0], w[1] - 6], b: [w[0], w[1] + 6], w: 4, c: 'kit' }];

export default {
  id: 'band-lateral-raise',
  short: 'Band raise',
  starts: 'bottom',
  muscles: ['shoulders'], // side delts, drawn both sides from the front
  tempo: { down: 2, up: 1 },
  setup: 'Stand on the middle of the band, feet hip-width. A handle in each hand against your thighs, palms facing in.',
  depth: 'raise until your hands are level with your shoulders, a little in front of you',
  up: 'both arms together, out and a little forward. Pinky no higher than thumb; stop at shoulder height.',
  down: 'lower slowly until your hands are back by your thighs. The band wants to pull you down fast.',
  finish: 'Lower all the way, then step off the band. Never let it snap back.',
  mistake: { fault: 'Shrugging up high', fix: 'shoulders away from ears; shrugging? Go lighter', parts: ['shoulder'] },
  supports: [],
  sources: [],
  kit: () => bandUnderfoot(78, 122),
  // the band runs from under each foot up to the hand on that side (front view: both sides bright)
  hold: (j) => ({ near: [...bandLine([117, 180], j.near.wrist, { bow: 4 }), ...bandLine([83, 180], j.far.wrist, { bow: -4 }), ...grip(j.near.wrist), ...grip(j.far.wrist)], far: [] }),
  cards: {
    setup: {
      view: F,
      pose: sides,
      cues: [
        { word: 'Band under\nboth feet', part: 'foot', at: [132, 112] },
        { word: 'Handles\nby thighs', part: 'hands', at: [132, 60] },
        { word: 'Palms\nface in', part: 'hands', side: 'far', at: [6, 70] },
      ],
    },
    start: {
      view: F,
      pose: sides,
      say: 'Handles against your thighs, palms in, arms long. Unlock the elbows a touch and keep that bend all set.',
      cues: [
        { word: 'Shoulders\naway from\nyour ears', part: 'shoulder', at: [130, 70] },
        { word: 'By your\nthighs', part: 'hands', side: 'far', at: [6, 84] },
      ],
    },
    top: {
      view: F,
      pose: top,
      depthAt: { x0: 20, x1: 180, y: 54 },
      cues: [
        { word: 'Elbows: slight\nbend, locked', part: 'elbow', side: 'far', at: [6, 76] },
        { word: 'Pinky not\nabove thumb', part: 'hands', at: [118, 72] },
      ],
      arrows: [{ a: [52, 168], b: [30, 118], bow: -12, label: 'up\n1 s', at: [8, 140] }],
      extra: () => planeInset(126, 106, 30),
    },
    down: {
      view: F,
      pose: both(at(50)),
      ghost: 'top',
      cues: [
        { word: 'Slow against\nthe band', part: 'hands', at: [120, 106] },
        { word: 'Body\nstill', part: 'hips', side: 'far', at: [6, 150] },
      ],
      arrows: [{ a: [172, 124], b: [166, 166], bow: -8, label: 'down\n2 s', at: [138, 148] }],
    },
    mistake: {
      // hands past shoulder height, shoulders hunched up toward the ears
      view: F,
      pose: both([162, 36]),
      extra: (j) => [
        ...shrug(j),
        { k: 'line', pts: [[24, 54], [176, 54]], w: 2, c: 'cyan', dash: [5, 3] },
        { k: 'text', at: [176, 70], s: 'stop here', size: 9, c: 'cyan', anchor: 'end', weight: 800 },
      ],
    },
  },
};

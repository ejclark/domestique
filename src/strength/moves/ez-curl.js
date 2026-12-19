/**
 * EZ-bar curl, standing, palms up on the angled grips, seen side-on: the
 * plate shows as a ring at the hands. The elbows stay by the ribs and only
 * the forearms move. Move file format: docs/strength-moves.md; arm parts:
 * figure-arms.js. Cues are standard coaching cues, not trial results (no
 * source in sources.js covers form).
 */
import { add, arrow, ezEnd, ezFront } from '../figure.js';
import { biceps, standSide, curlHand } from '../figure-arms.js';

const top = standSide(curlHand(-45), { farOff: [-2, 0] });
const bottom = standSide(curlHand(84), { farOff: [-2, 0] });
const lime = (j) => biceps(j);

export default {
  id: 'ez-curl',
  short: 'EZ curl',
  muscles: [], // biceps: drawn lime by figure-arms.js biceps()
  tempo: { down: 2, up: 1 },
  setup: 'Feet hip-width. Hands shoulder-width on the angled grips, palms up. Lift the bar to your thighs.',
  depth: 'arms straight, the bar resting light at your thighs',
  up: 'curl the bar to your upper chest. Elbows stay by your sides; the body stays still.',
  finish: 'Lower the bar to your thighs, then bend your knees and set it down with a flat back.',
  mistake: { fault: 'Leaning back to lift', fix: 'squeeze glutes, lighter bar', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: ezEnd(add(j.near.wrist, [1, 1])), far: [] }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Elbows by\nyour ribs', part: 'elbow', at: [6, 70] },
        { word: 'Feet\nhip-width', part: 'foot', at: [134, 152] },
      ],
      extra: () => [
        { k: 'rect', x: 118, y: 34, w: 78, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
        ...ezFront(157, 66, 68),
        { k: 'text', at: [157, 47], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
        { k: 'text', at: [157, 90], s: 'palms up', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
      ],
    },
    start: {
      pose: top,
      say: 'Curl up once to begin. Lower over 2 s; elbows stay by your sides.',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'Stand\ntall', part: 'chest', at: [6, 46] },
      ],
      arrows: [{ a: [152, 60], b: [140, 112], bow: -18, label: 'down\n2 s', at: [160, 92] }],
      extra: lime,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 124, x1: 158, y: 105 },
      cues: [
        { word: 'Arms\nstraight', part: 'elbow', at: [6, 84] },
        { word: 'Bar at\nthighs', part: 'hands', at: [140, 126] },
      ],
      extra: lime,
    },
    up: {
      pose: standSide(curlHand(22), { farOff: [-2, 0] }),
      ghost: 'bottom',
      cues: [
        { word: 'Elbows\nstay put', part: 'elbow', at: [6, 84] },
        { word: 'No lean\nback', part: 'back', at: [6, 130] },
      ],
      arrows: [{ a: [150, 120], b: [158, 64], bow: 16, label: 'up\n1 s', at: [168, 94] }],
      extra: lime,
    },
    mistake: {
      // torso thrown back, hips forward, to heave the bar up
      pose: standSide([118, 72], { hip: [104, 98], lean: -16, head: 8, farOff: [-2, 0] }),
      extra: () => arrow([80, 64], [58, 74], { c: 'amber', w: 3, dash: [4, 3], bow: 6 }),
    },
  },
};

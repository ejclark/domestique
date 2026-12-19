/**
 * EZ-bar Romanian deadlift: knees soft and fixed, hips go back, the bar
 * slides down the thighs over mid-foot. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg, arm, add, ezEnd, ezFront } from '../figure.js';
import { miniSide, benchEnd } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const stand = (hip, lean, wrist, more = {}) => ({ hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) } });

// knees soft and fixed: the shin stays about 6° off vertical in every card, so the hips go back, not down
const start = stand([99, 97.7], 2, [107, 103]);
const bottom = stand([77.5, 108], 64, [108, 139], { head: -2 }); // bar about at the knees; neck long, eyes on the floor ahead
// the pickup, drawn small on the set-up card: the bar waits across the bench end, a small hinge lifts it
const pickup = { hip: [70, 108], lean: 66, head: -6, legs: FEET, arms: { near: arm([121, 137], 1), far: arm([118, 137], 1) } };

export default {
  id: 'ez-rdl',
  bail: 'hinge',
  short: 'Romanian deadlift',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 3, up: 1 },
  setup: 'Hinge to lift it off the bench end: hips back, flat back. Hands shoulder-width on the angled grips, palms facing you.',
  depth: 'stop at a strong stretch behind your thighs or before your back rounds, even above the knees',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  finish: 'Bend the knees and lower the bar to the floor with a flat back.',
  mistake: { fault: 'Back rounds', fix: 'long spine, proud chest, stop higher', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: ezEnd(add(j.near.wrist, [1, 1])), far: [] }),
  cards: {
    setup: {
      pose: start,
      cues: [{ word: 'Palms\nfacing you', part: 'hands', at: [128, 116] }, { word: 'Feet\nhip-width', part: 'foot', at: [128, 152] }],
      extra: () => [
        ...miniSide(pickup, 4, 34, 72, 84, { label: 'hips back', src: [40, 60, 150, 182], more: (j) => [...benchEnd(124, 140), ...ezEnd(add(j.near.wrist, [1, 1]))] }),
        { k: 'rect', x: 118, y: 34, w: 78, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
        ...ezFront(157, 68, 68),
        { k: 'text', at: [157, 48], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
        { k: 'text', at: [157, 91], s: 'on the angles', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
      ],
    },
    start: {
      pose: start,
      say: 'Big breath, brace your belly. Push the hips back over 3 s; the bar slides down your thighs, knees soft and still.',
      cues: [{ word: 'Knees soft,\nthey stay', part: 'knee', at: [128, 128] }, { word: 'Shoulders\ndown, bar\non legs', part: 'shoulder', at: [128, 44] }],
      arrows: [{ a: [82, 92], b: [36, 92], label: 'hips back\n3 s', at: [30, 66] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 90, x1: 136, y: 147 },
      cues: [
        { word: 'Flat back,\nneck long', part: 'back', at: [30, 48] },
        { word: 'Bar close\nto legs', part: 'hands', at: [138, 110] },
        { word: 'Knees still\nsoft', part: 'knee', at: [130, 170] },
      ],
    },
    up: {
      // halfway up on the hinge: the knee stays where it was
      pose: stand([87.3, 101.4], 33, [107, 115], { head: -6 }),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze\nglutes', part: 'glutes', at: [8, 150] }, { word: 'No lean\nback', part: 'shoulder', at: [8, 52] }],
      arrows: [
        { a: [44, 116], b: [80, 116], label: 'hips\nforward', at: [12, 96] },
        { a: [182, 124], b: [182, 70], label: 'stand tall\n1 s', at: [196, 50], anchor: 'end' },
      ],
    },
    mistake: {
      pose: stand([82, 112], 60, [124, 160], { upper: 108, head: 25 }),
    },
  },
};

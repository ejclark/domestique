/**
 * Dumbbell Romanian deadlift: a dumbbell in each hand in front of the
 * thighs, knees soft and still, hips go back, the dumbbells slide down the
 * legs over mid-foot. Same hinge as the EZ-bar RDL (ez-rdl.js), with the
 * Don't card on the other big beginner fault: squatting it down. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results.
 */
import { leg, arm, add, arrow, ghost } from '../figure.js';
import { dbEnd } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const stand = (hip, lean, wrist, more = {}) => ({ hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) } });

// knees soft and fixed: shins stay near vertical in every card, so the hips go back, not down
const start = stand([99, 97.7], 2, [108, 103]);
const bottom = stand([81, 105], 66, [111, 137], { head: -2 }); // dumbbells about at the knees; neck long, eyes on the floor ahead

export default {
  id: 'rdl',
  bail: 'hinge',
  short: 'Romanian deadlift',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 3, up: 1 },
  setup: 'Feet hip-width. A dumbbell in each hand in front of your thighs, palms facing you. Stand tall, knees soft.',
  depth: 'stop at a strong stretch behind your thighs or before your back rounds, even above the knees',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  mistake: { fault: 'Knees bend into a squat', fix: 'hips back; if knees slide forward, reset', parts: ['knee'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dbEnd(add(j.near.wrist, [1, 1])), far: [] }),
  cards: {
    setup: {
      pose: start,
      cues: [
        { word: 'Palms\nfacing you', part: 'hands', at: [128, 92] },
        { word: 'Knees soft', part: 'knee', at: [128, 136] },
        { word: 'Feet\nhip-width', part: 'foot', at: [134, 160] },
      ],
    },
    start: {
      pose: start,
      say: 'Big breath, brace your belly. Push the hips back over 3 s; the dumbbells slide down your thighs, knees soft.',
      cues: [{ word: 'Knees soft,\nthey stay', part: 'knee', at: [128, 128] }, { word: 'Shoulders\ndown', part: 'shoulder', at: [128, 50] }],
      arrows: [{ a: [82, 92], b: [36, 92], label: 'hips back\n3 s', at: [30, 66] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 88, x1: 134, y: 141 },
      cues: [
        { word: 'Flat back,\nneck long', part: 'back', at: [30, 48] },
        { word: 'Dumbbells\nnear legs', part: 'hands', at: [138, 110] },
        { word: 'Knees still\nsoft', part: 'knee', at: [130, 170] },
      ],
    },
    up: {
      pose: stand([88, 101.5], 34, [109, 115], { head: -6 }),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze\nglutes', part: 'glutes', at: [8, 150] }, { word: 'No lean\nback', part: 'shoulder', at: [8, 52] }],
      arrows: [
        { a: [44, 116], b: [80, 116], label: 'hips\nforward', at: [12, 96] },
        { a: [182, 124], b: [182, 70], label: 'stand tall\n1 s', at: [196, 50], anchor: 'end' },
      ],
    },
    mistake: {
      // hips drop and knees push forward: a squat; ghost: the hips-back hinge
      pose: stand([86, 132], 40, [114, 147], { head: -6, legs: { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) } }),
      behind: () => ghost([{ k: 'cap', a: [81, 105], b: add([81, 105], [43.9, -19.5]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([58, 104], [62, 138], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};

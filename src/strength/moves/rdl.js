/**
 * Dumbbell Romanian deadlift: a dumbbell in each hand in front of the
 * thighs, knees soft and still, hips go back, the dumbbells slide down the
 * legs over mid-foot. The beginner plan's first hinge (fix list r6, "easier
 * first"); the EZ-bar RDL (ez-rdl.js) is the harder step. Getting in and
 * out: the Set up card's small panel (1) picks the dumbbells up off the
 * floor beside the feet with the knees bent and the back flat, the big
 * figure (2) stands tall with them, the true start; the Finish card sets
 * them down the same way. The Bottom card films the back from the side
 * (phoneCheck) with a straight edge along it, since a beginner can't see
 * their own back. The Don't card keeps the other big beginner fault from
 * the EZ RDL's: squatting it down. Move file format: docs/strength-moves.md.
 * Cues are standard coaching cues, not trial results.
 */
import { leg, arm, add, arrow, ghost } from '../figure.js';
import { dbEnd, floorPick, phoneCheck, flatEdge } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const stand = (hip, lean, wrist, more = {}) => ({ hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) } });

// knees soft and fixed: shins stay near vertical in every card, so the hips go back, not down
const start = stand([99, 97.7], 2, [108, 103]);
const bottom = stand([81, 105], 66, [111, 137], { head: -2 }); // dumbbells about at the knees; neck long, eyes on the floor ahead
/** Off the floor and back: knees bent, hips back and down, back flat, the dumbbells beside the feet. */
const pick = floorPick({ hip: [72, 144], lean: 56, wrist: [111, 171] });
const bells = (j) => [...dbEnd(add(j.far.wrist, [1, 1]), { faint: true }), ...dbEnd(add(j.near.wrist, [1, 1]))];

export default {
  id: 'rdl',
  bail: 'hinge',
  short: 'Romanian deadlift',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 2, up: 1 }, // the same lowering time as every other lift
  setup: 'Dumbbells on the floor beside your feet. Bend your knees, back flat, and pick them up. Stand tall, palms facing you, feet hip-width.',
  depth: 'most people stop around the knee, at a strong stretch behind the thighs, back still flat',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  finish: 'Stand tall, then bend your knees, back flat, and set the dumbbells down beside your feet. Never drop them.',
  mistake: { fault: 'Knees bend into a squat', fix: 'hips back, shins stay upright', parts: ['knee'] },
  tooHeavy: 'the back rounds or the dumbbells drift off your legs: 2.5 lb lighter. Put them back in the cradles and turn the dials.',
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dbEnd(add(j.near.wrist, [1, 1])), far: [] }),
  cards: {
    setup: {
      // two full-size steps (round 8: the pick-up as a small panel was too small to call safe):
      // 1, off the floor with the knees bent and the back flat, never a stiff-legged reach; 2, standing tall
      pose: start,
      frames: [
        { pose: pick, say: 'Bend your knees, back flat, pick them up', hold: (j) => ({ near: bells(j), far: [] }),
          cues: [{ word: 'Back\nflat', part: 'back', at: [30, 60] }, { word: 'Knees\nbend', part: 'knee', at: [148, 134] }] },
        { pose: start, say: 'Stand tall, palms facing you',
          cues: [{ word: 'Palms\nfacing you', part: 'hands', at: [128, 92] }, { word: 'Feet\nhip-width', part: 'foot', at: [134, 160] }] },
      ],
    },
    start: {
      pose: start,
      say: 'Tighten your stomach as if bracing for a poke. Stop while you could still do 2-3 more good reps.',
      cues: [{ word: 'Knees soft,\nthey stay', part: 'knee', at: [128, 128] }, { word: 'Dumbbells\non your legs', part: 'hands', at: [128, 60] }],
      arrows: [{ a: [82, 92], b: [36, 92], label: 'hips back\n2 s', at: [30, 66] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 88, x1: 134, y: 141 },
      cues: [
        { word: 'Flat back,\nneck long', part: 'back', at: [30, 44] },
        { word: 'Dumbbells\nnear legs', part: 'hands', at: [136, 106] },
        { word: 'Shins near\nupright', part: 'shin', at: [126, 166] },
      ],
      // see your own back: film the first set from the side, the back one straight line hip to head
      extra: (j) => [...flatEdge(j), ...phoneCheck(12, 96, [68, 105], ['film 1st set', 'from the side,', 'hip height'])],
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
    finish: {
      pose: pick,
      title: 'Set them down',
      cues: [
        { word: 'Knees bend', part: 'knee', at: [8, 166] },
        { word: 'Back flat', part: 'back', at: [96, 50] },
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

/**
 * Dumbbell Romanian deadlift: a dumbbell in each hand in front of the
 * thighs, knees bent a little and kept that way, hips go back, the
 * dumbbells slide down the legs over mid-foot. The beginner plan's first
 * hinge (fix list r6, "easier first"); the EZ-bar RDL (ez-rdl.js) is the
 * harder step. Getting in (fix list r7): three numbered Set up steps, (1)
 * out of the cradles to beside the feet, (2) knees bent, back flat, pick
 * them up (not rep 1), (3) stand tall, the true start; the Finish card sets
 * them down the same way. Knees: a small bend that stays. The hips travel
 * straight back, so the shins come upright (technique-sheets/rdl.js). Holding the
 * knee POINT still instead, as this was drawn before, turns the hips' way back
 * into knee bend: a squat under words that said hinge.
 * Bottom: the hard stop leads the caption; plain words and a phone on a
 * stand say how to check a flat back (r7: the phone-with-a-lens icon read
 * as "film"). The Don't card keeps the other big beginner fault: squatting
 * it down. Move file format: docs/strength-moves.md. Cues are standard
 * coaching cues, not trial results.
 */
import { leg, arm, add, arrow, ghost } from '../figure.js';
import { dbEnd, onLegs, HINGE_FEET, floorPick, phoneStand, planWords, PHONE_WORDS, flatEdge, fromCradle } from '../figure-pulls.js';
import { tween } from '../tween.js';

const FEET = HINGE_FEET;
const stand = (hip, lean, wrist, more = {}) => { const w = wrist ?? onLegs({ hip, lean, legs: FEET }); return { hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(w, 1), far: arm(add(w, [-3, 0]), 1) } }; }; // no wrist: arms long, the weights against the legs

/**
 * The two ends of every standing hinge, shared with ez-rdl.js and sl-rdl.js: tall, and hips back.
 * The knee bend stays small (19 to 30 degrees, in filmed lifters it grows a little too) and the shin comes upright.
 */
export const HINGE = { tall: { hip: [96.9, 98.1], lean: 2 }, back: { hip: [83.6, 101.8], lean: 72, head: -2 } };
const start = stand(HINGE.tall.hip, HINGE.tall.lean);
const bottom = stand(HINGE.back.hip, HINGE.back.lean, null, { head: HINGE.back.head }); // hands just below the knees; neck long, eyes on the floor ahead
const mid = tween(start, bottom, 0.45);
/** Off the floor and back: knees bent, hips back and down, back flat, the dumbbells beside the feet. */
const pick = floorPick({ hip: [72, 144], lean: 56, wrist: [111, 171] });
const bells = (j) => [...dbEnd(add(j.far.wrist, [1, 1]), { faint: true }), ...dbEnd(add(j.near.wrist, [1, 1]))];

export default {
  id: 'rdl',
  bail: 'hinge',
  short: 'Romanian deadlift',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 2, up: 1 }, // the same lowering time as every other lift
  // r8: these words now lead Get in 1 (before the cradles), so they preview where the reps start
  setup: 'The reps start standing tall, palms facing you, feet hip-width.',
  // a feel cue a beginner can sense leads (fix list r8: riders still couldn't tell where to stop)
  depth: 'stop at a strong stretch behind your thighs, or hands just below your knees, whichever comes first',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  finish: 'Stand tall, then bend your knees, back flat, and set the dumbbells down beside your feet. Never drop them: it breaks the dials.',
  mistake: { fault: 'Knees bend into a squat', fix: 'hips back, shins stay upright', parts: ['knee'] },
  tooHeavy: 'the back rounds or the dumbbells drift off your legs: 2.5 lb lighter. Put them back in the cradles and turn the dials.',
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dbEnd(add(j.near.wrist, [1, 1])), far: [] }),
  cards: {
    setup: {
      // three numbered steps (fix list r7): where the dumbbells come from, the pick-up as its own step
      // (knees bent, back flat: never a stiff-legged reach, and not rep 1), then standing tall
      pose: start,
      frames: [
        { pose: start, say: 'Out of the cradles, set them beside your feet', hold: () => ({ near: [], far: [] }),
          extra: () => fromCradle([113, 172]) },
        { pose: pick, say: 'Bend your knees, back flat, pick them up', hold: (j) => ({ near: bells(j), far: [] }),
          cues: [{ word: 'Back\nflat', part: 'back', at: [30, 60] }, { word: 'Knees\nbend', part: 'knee', at: [148, 134] }] },
        { pose: start, say: 'Stand tall, palms facing you',
          cues: [{ word: 'Palms\nfacing you', part: 'hands', at: [128, 92] }, { word: 'Feet\nhip-width', part: 'foot', at: [134, 160] }] },
      ],
    },
    start: {
      pose: start,
      say: 'Tighten your stomach as if bracing for a poke. Stop while you could still do 2-3 more good reps.',
      cues: [{ word: 'Small knee\nbend,\nkeep it', part: 'knee', at: [124, 124] }, { word: 'Dumbbells\non your legs', part: 'hands', at: [128, 60] }],
      arrows: [{ a: [82, 92], b: [36, 92], label: 'hips back\n2 s', at: [30, 66] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 88, x1: 134, y: 143 },
      cues: [
        { word: 'Dumbbells\nnear legs', part: 'hands', at: [136, 108] },
        { word: 'Same small\nknee bend', part: 'knee', at: [124, 162] },
      ],
      // see your own back (fix list r7): plain words across the top, a phone on a stand at hip height
      extra: (j) => [...flatEdge(j), ...planWords([6, 41], PHONE_WORDS), ...phoneStand(20, j.hip[1])],
    },
    up: {
      pose: stand(mid.hip, mid.lean, null, { head: mid.head }),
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

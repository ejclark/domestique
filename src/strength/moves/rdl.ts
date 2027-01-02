/**
 * Dumbbell Romanian deadlift: a dumbbell in each hand in front of the
 * thighs, knees bent a little and kept that way, hips go back, the
 * dumbbells slide down the legs over mid-foot. The beginner plan's first
 * hinge (fix list r6, "easier first"); the EZ-bar RDL (ez-rdl.ts) is the
 * harder step. Getting in (fix list r7): three numbered Set up steps, (1)
 * out of the cradles to beside the feet, (2) knees bent, back flat, pick
 * them up (not rep 1), (3) stand tall, the true start; the Finish card sets
 * them down the same way. Knees: a small bend that stays. The hips travel
 * straight back, so the shins come upright (technique-sheets/rdl.ts). Holding the
 * knee POINT still instead, as this was drawn before, turns the hips' way back
 * into knee bend: a squat under words that said hinge.
 * Bottom: the hard stop leads the caption; plain words and a phone on a
 * stand say how to check a flat back (r7: the phone-with-a-lens icon read
 * as "film"). The Don't card keeps the other big beginner fault: squatting
 * it down. Move file format: docs/strength-moves.md. Cues are standard
 * coaching cues, not trial results.
 */
import { leg, arm, add, arrow, ghost } from '../figure.ts';
import { dbEnd, onLegs, HINGE_FEET, floorPick, phoneStand, planWords, PHONE_WORDS, flatEdge, fromCradle } from '../figure-pulls.ts';
import { tween } from '../tween.ts';

const FEET = HINGE_FEET;
const stand = (hip, lean, wrist?, more: {head?: number, legs?: object} = {}) => { const w = wrist ?? onLegs({ hip, lean, legs: FEET }); return { hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(w, 1), far: arm(add(w, [-3, 0]), 1) } }; }; // no wrist: arms long, the weights against the legs

/**
 * The two ends of every standing hinge, shared with ez-rdl.ts and sl-rdl.ts: tall, and hips back.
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
  // a feel cue a beginner can sense leads (fix list r8: riders still couldn't tell where to stop)
  depth: 'stop at a strong stretch behind your thighs, or hands just below your knees, whichever comes first',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  mistake: { fault: 'Knees bend into a squat', fix: 'hips back, shins stay upright', parts: ['knee'] },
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
        { pose: pick, say: 'Bend your knees, back flat, pick them up', hold: (j) => ({ near: bells(j), far: [] }) },
        { pose: start, say: 'Stand tall, palms facing you' },
      ],
    },
    start: {
      pose: start,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 88, x1: 134, y: 143 },
      // see your own back (fix list r7): plain words across the top, a phone on a stand at hip height
      extra: (j) => [...flatEdge(j), ...planWords([6, 41], PHONE_WORDS), ...phoneStand(20, j.hip[1])],
    },
    up: {
      pose: stand(mid.hip, mid.lean, null, { head: mid.head }),
      ghost: 'bottom',
    },
    finish: {
      pose: pick,
      title: 'Set them down',
    },
    mistake: {
      // hips drop and knees push forward: a squat; ghost: the hips-back hinge
      pose: stand([86, 132], 40, [114, 147], { head: -6, legs: { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) } }),
      behind: () => ghost([{ k: 'cap', a: [81, 105], b: add([81, 105], [43.9, -19.5]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([58, 104], [62, 138], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};

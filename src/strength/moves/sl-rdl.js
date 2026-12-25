/**
 * Single-leg Romanian deadlift, drawn as the beginner's kickstand version:
 * the back foot's toes touch the floor by the front heel for balance only
 * (they don't lift) while the standing leg does the work. One dumbbell in
 * the hand opposite the standing leg. The near leg stands; the dumbbell is
 * in the far hand, drawn dim. Fix list r7: the kickstand toe sits just
 * behind the standing heel, on the floor, on every card; three numbered
 * Set up steps (out of the cradle to beside the feet, knees bent to pick it
 * up, stand on one foot); switching sides is "both feet down, then pass it
 * to the other hand"; the standing knee keeps the same small bend; the
 * Bottom card's back check is plain words and a phone on a stand (the old
 * phone-with-a-lens icon read as "film"). The Bottom card still shows the
 * hips level from above. Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results.
 */
import { leg, arm, add, lerp2, joints } from '../figure.js';
import { dbEnd, onLegs, hingeHip, floorPick, hipsFromAbove, planWords, PHONE_WORDS, flatEdge, fromCradle } from '../figure-pulls.js';

// the kickstand (fix list r7): the back foot's toes touch the floor just behind the standing heel
// (heel up, toes at x 91, the standing heel at 97) and stay there while the hips hinge, never a
// lunge-length stride. The figure faces right, so the near (standing) leg is the lifter's right and
// the dumbbell is in the left hand.
const KICK = [81.4, 167];
const legs = () => ({ near: leg([101, 177], 0, -1), far: leg(KICK, 50, -1) });
// the far arm hangs long with the dumbbell against the leg; the free near hand rests on the standing thigh,
// so it can't look like it holds something
const pose = (hip, lean, wrist, more = {}) => ({ hip, lean, head: more.head ?? 0, ...more, legs: legs(),
  arms: { near: arm(lerp2(hip, STAND_KNEE, 0.14 + 0.3 * (lean / 72)), 1), far: arm(wrist ?? onLegs({ hip, lean, legs: legs() }), 1) } });
const STAND_KNEE = joints({ hip: hingeHip(13.5), lean: 2, legs: legs(), arms: { near: arm([98, 140], 1), far: arm([98, 140], 1) } }).near.knee;

// the standing knee keeps the same small bend (as the dumbbell RDL): it sits about a hand's width
// forward of the ankle and stays there on Start, Bottom and Up; the hips go back round it
const start = pose(hingeHip(13.5), 2);
const bottom = pose(hingeHip(46), 72, null, { head: -2 }); // neck long, eyes on the floor ahead
/** Set up 1: both feet down, hands empty, the dumbbell just set beside the feet. */
const twoFeet = { ...start, legs: { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) } };
/** Off the floor and back: both feet down, knees bent, back flat, the dumbbell beside the feet. */
const pick = floorPick({ hip: [76, 130], lean: 75, wrist: [124, 172] });
const bell = (j) => dbEnd(add(j.far.wrist, [1, 1]), { faint: true });

export default {
  id: 'sl-rdl',
  bail: 'hinge',
  short: 'Single-leg RDL',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 2, up: 1 }, // the same lowering time as every other lift
  // r8: these words now lead Get in 1 (before the cradle), so they preview where the reps start
  setup: 'The reps start on your right foot, dumbbell in the left hand. Back toes touch the floor by your standing heel, for balance only.',
  // the hard stop first, the dumbbell RDL's words (fix list r7)
  depth: 'stop when you feel a strong stretch behind your standing knee, or your hand is just below it, whichever is first',
  up: 'drive the standing hip forward, squeeze the glute and stand tall.',
  perSide: 'All reps standing on your right foot. Then put both feet down, pass it to your right hand and stand on your left foot.',
  finish: 'Both feet down, pass it to the other hand. After the last side, bend your knees to set it down. Never drop it: it breaks the dials.',
  mistake: { fault: 'Back rounds to reach down', fix: 'proud chest, long spine, stop higher', parts: ['back'] },
  tooHeavy: 'hips open or back rounds: 2.5 lb lighter. Put it back in its cradle and turn the dial.',
  supports: [],
  sources: [],
  kit: () => [],
  // the dumbbell is in the far hand, behind the leg: drawn dim but on top, so it still shows
  hold: (j) => ({ near: bell(j), far: [] }),
  cards: {
    setup: {
      // three numbered steps (fix list r7): where the dumbbell comes from, the pick-up as its own step
      // (both knees bent, back flat; not rep 1), then standing on one foot with the kickstand toes down
      pose: start,
      frames: [
        { pose: twoFeet, say: 'Out of its cradle, set it beside your feet', hold: () => ({ near: [], far: [] }),
          extra: () => fromCradle([125, 173], { n: 1, x0: 152, w: 40, label: 'cradle' }) },
        { pose: pick, say: 'Both knees bent, back flat, pick it up', hold: (j) => ({ near: bell(j), far: [] }),
          cues: [{ word: 'Back\nflat', part: 'back', at: [30, 60] }, { word: 'Knees\nbend', part: 'knee', at: [148, 134] }] },
        { pose: start, say: 'Stand on your right foot',
          cues: [{ word: 'Dumbbell in\nopposite hand', part: 'hands', side: 'far', at: [118, 92] }, { word: 'Back toes\ntouch, no lift', part: 'foot', side: 'far', at: [8, 128] }] },
      ],
    },
    start: {
      pose: start,
      say: 'Wobbly? Fingertips on a wall. Weight on the standing heel. Stop with 2-3 good reps left.',
      cues: [{ word: 'Weight on\nthis heel', part: 'heel', at: [128, 156] }, { word: 'Small knee\nbend,\nkeep it', part: 'knee', at: [128, 110] }],
      arrows: [{ a: [80, 88], b: [36, 88], label: 'hips back\n2 s', at: [30, 62] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 90, x1: 134, y: 148 },
      cues: [
        { word: 'Back toes\nstay down', part: 'foot', side: 'far', at: [6, 140] },
        { word: 'Hips square', part: 'hips', at: [112, 166] },
      ],
      // hips level from above; see your own back (fix list r7): plain words across the top (no phone
      // drawing here: the kickstand cue needs the room the stand would take)
      extra: (j) => [...hipsFromAbove(140, 100), ...flatEdge(j), ...planWords([6, 41], PHONE_WORDS)],
    },
    up: {
      pose: pose(hingeHip(30), 32, null, { head: -6 }),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze\nglute', part: 'glutes', at: [8, 120] }, { word: 'Stand tall', part: 'shoulder', at: [8, 52] }],
      arrows: [
        { a: [40, 104], b: [74, 104], label: 'hips\nforward', at: [8, 84] },
        { a: [182, 124], b: [182, 70], label: 'stand tall\n1 s', at: [196, 50], anchor: 'end' },
      ],
    },
    finish: {
      pose: pick,
      title: 'Switch, then set down',
      cues: [
        { word: 'Knees bend', part: 'knee', at: [8, 150] },
        { word: 'Back flat', part: 'back', at: [96, 50] },
      ],
    },
    mistake: {
      pose: pose([86, 108], 52, [116, 150], { upper: 106, head: 26 }),
    },
  },
};

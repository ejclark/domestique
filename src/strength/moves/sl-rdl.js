/**
 * Single-leg Romanian deadlift, drawn as the beginner's kickstand version:
 * the back foot's toes stay lightly on the floor for balance while the
 * standing leg does the work (the Then switch card shows, small and dimmed, the
 * foot-up version as not yet). One dumbbell in the hand opposite the standing
 * leg. The near leg stands; the dumbbell is in the far hand, drawn dim.
 * Round 4: the Set up card's small panel lifts the dumbbell off the floor
 * with bent knees, the Bottom card shows the hips level from above, and the
 * Finish card sets it down the same way. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results.
 */
import { leg, arm, add, ghost } from '../figure.js';
import { dbEnd, miniSide, floorPick, stepBadge, hipsFromAbove } from '../figure-pulls.js';

// the kickstand: the back foot's toes stay lightly down (heel up) and slide back as the hips hinge,
// so the back leg stays nearly straight, never a bent lunge leg under the body
const legs = (back) => ({ near: leg([101, 177], 0, -1), far: leg(back, 50, -1) });
const pose = (hip, lean, wrist, back, more = {}) => ({ hip, lean, head: more.head ?? 0, ...more, legs: legs(back), arms: { near: arm(add(wrist, [-4, -2]), 1), far: arm(wrist, 1) } });

const start = pose([99, 97.7], 2, [108, 103], [65, 167]);
const bottom = pose([81, 105], 72, [110, 140], [38, 167], { head: -2 }); // standing shin near vertical; neck long, eyes on the floor ahead
// the next level, drawn small on its own card: the back leg lifts in line with the back
const lifted = { hip: [84, 108], lean: 72, head: -2, legs: { near: leg([121, 177], 0, -1), far: leg([8, 132.7], 95, 1) },
  arms: { near: arm([126, 144], 1), far: arm([130, 146], 1) } };
/** Off the floor and back: both feet down, knees bent, back flat, the dumbbell beside the feet. */
const pick = floorPick({ hip: [76, 130], lean: 75, wrist: [124, 172] });
const bell = (j) => dbEnd(add(j.far.wrist, [1, 1]), { faint: true });

export default {
  id: 'sl-rdl',
  bail: 'hinge',
  short: 'Single-leg RDL',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 2, up: 1 }, // the same lowering time as every other lift
  setup: 'Knees bend to lift the dumbbell; hold it opposite the standing leg. Back toes: a kickstand. All reps on one side, then switch.',
  depth: 'stop at a strong thigh stretch or before your back rounds, even above the knee',
  up: 'drive the standing hip forward, squeeze the glute and stand tall.',
  perSide: 'Do all the reps on one leg, then switch legs and hands.',
  finish: 'Stand tall, switch legs and hands. After the last side, knees bend to set it down. Not yet: lift the back foot.',
  mistake: { fault: 'Back rounds to reach down', fix: 'proud chest, long spine, stop higher', parts: ['back'] },
  tooHeavy: 'hips open or back rounds: 2.5 lb lighter on the dial.',
  supports: [],
  sources: [],
  kit: () => [],
  // the dumbbell is in the far hand, behind the leg: drawn dim but on top, so it still shows
  hold: (j) => ({ near: bell(j), far: [] }),
  cards: {
    setup: {
      pose: start,
      cues: [
        { word: 'Dumbbell in\nopposite hand', part: 'hands', side: 'far', at: [118, 92] },
        { word: 'Toes: balance\nonly', part: 'foot', side: 'far', at: [8, 128] },
      ],
      // 1, small: off the floor with both knees bent and the back flat; 2, the big figure: standing tall on one leg
      extra: () => [
        ...miniSide(pick, 4, 34, 70, 80, { label: 'knees bend', src: [60, 90, 150, 182], more: bell }),
        ...stepBadge(14, 44, 1),
        ...stepBadge(82, 66, 2),
      ],
    },
    start: {
      pose: start,
      say: 'Brace. Push the hips back over 2 s, weight on the standing heel. Stop while you could still do 2-3 more good reps.',
      cues: [{ word: 'Weight on\nthis heel', part: 'heel', at: [128, 152] }, { word: 'Standing\nknee soft', part: 'knee', at: [128, 110] }],
      arrows: [{ a: [80, 88], b: [36, 88], label: 'hips back\n2 s', at: [30, 62] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 90, x1: 134, y: 147 },
      cues: [
        { word: 'Flat back,\nneck long', part: 'back', at: [30, 44] },
        { word: 'Hips square', part: 'hips', at: [112, 166] },
      ],
      extra: () => hipsFromAbove(140, 100),
    },
    up: {
      pose: pose([88, 101.5], 32, [109, 114], [50, 167], { head: -6 }),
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
      // the next level, dimmed: not for now
      extra: () => [
        ...ghost(miniSide(lifted, 4, 34, 78, 80, { label: '', src: [0, 70, 150, 182], more: bell }), 'far'),
        { k: 'text', at: [43, 101], s: 'not yet:', size: 9, c: 'sub', anchor: 'middle', weight: 800 },
        { k: 'text', at: [43, 110], s: 'foot up later', size: 9, c: 'sub', anchor: 'middle', weight: 800 },
      ],
    },
    mistake: {
      pose: pose([86, 108], 52, [116, 150], [46, 167], { upper: 106, head: 26 }),
    },
  },
};

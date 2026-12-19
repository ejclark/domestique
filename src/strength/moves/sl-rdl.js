/**
 * Single-leg Romanian deadlift, drawn as the beginner's kickstand version:
 * the back foot's toes stay lightly on the floor for balance while the
 * standing leg does the work (a ghost leg on the Bottom card shows where it
 * goes once balance allows). One dumbbell in the hand opposite the standing
 * leg. The near leg stands; the dumbbell is in the far hand, drawn dim. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results.
 */
import { leg, arm, add, mul, ghost, SEG, THICK } from '../figure.js';
import { dbEnd } from '../figure-pulls.js';

const LEGS = { near: leg([101, 177], 0, -1), far: leg([62, 167], 50, -1) }; // far foot: toes down, heel up
const pose = (hip, lean, wrist, more = {}) => ({ hip, lean, head: more.head ?? 0, ...more, legs: LEGS, arms: { near: arm(add(wrist, [-4, -2]), 1), far: arm(wrist, 1) } });

const start = pose([97, 100], 2, [106, 106]);
const bottom = pose([64, 108], 72, [110, 146], { head: -12 });

export default {
  id: 'sl-rdl',
  short: 'Single-leg RDL',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 3, up: 1 },
  setup: 'Dumbbell in the hand opposite the standing leg. Other foot a half step back, toes just touching. Standing knee soft.',
  depth: 'dumbbell just below the knee, or until the back of the standing thigh stretches, back flat',
  up: 'drive the standing hip forward, squeeze the glute and stand tall.',
  perSide: 'Do all the reps on one leg, then switch legs and hands. Once balance is easy, lift the back foot off the floor.',
  mistake: { fault: 'Back rounds to reach down', fix: 'chest proud, stop higher', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  // the dumbbell is in the far hand, behind the leg: drawn dim but on top, so it still shows
  hold: (j) => ({ near: dbEnd(add(j.far.wrist, [1, 1]), { faint: true }), far: [] }),
  cards: {
    setup: {
      pose: start,
      cues: [
        { word: 'Weight in\nother hand', part: 'hands', side: 'far', at: [128, 92] },
        { word: 'Toes just\ntouch', part: 'foot', side: 'far', at: [8, 128] },
        { word: 'Knee soft', part: 'knee', at: [128, 140] },
      ],
    },
    start: {
      pose: start,
      say: 'Push the hips back over 3 s, weight on the front heel. Back toes only balance.',
      cues: [{ word: 'Weight on\nthis heel', part: 'heel', at: [128, 152] }, { word: 'Hips\nsquare', part: 'hips', at: [128, 70] }],
      arrows: [{ a: [80, 88], b: [36, 88], label: 'hips back\n3 s', at: [30, 62] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 90, x1: 134, y: 147 },
      cues: [
        { word: 'Flat back', part: 'back', at: [40, 52] },
        { word: 'Knee still\nsoft', part: 'knee', at: [132, 112] },
      ],
      // once balance allows, the back leg lifts in line with the back
      behind: (j) => {
        const d = [-Math.sin((bottom.lean * Math.PI) / 180), Math.cos((bottom.lean * Math.PI) / 180)];
        const knee = add(j.hip, mul(d, SEG.thigh));
        const ankle = add(knee, mul(d, SEG.shin));
        return [
          ...ghost([{ k: 'cap', a: j.hip, b: knee, w: THICK.thigh, c: 'ghost' }, { k: 'cap', a: knee, b: ankle, w: THICK.shin, c: 'ghost' }]),
          { k: 'text', at: [8, 168], s: 'later: lift it', size: 9, c: 'sub', anchor: 'start', weight: 700 },
        ];
      },
    },
    up: {
      pose: pose([86, 101], 32, [108, 112], { head: -6 }),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze\nglute', part: 'glutes', at: [8, 120] }, { word: 'Stand tall', part: 'shoulder', at: [8, 52] }],
      arrows: [
        { a: [40, 104], b: [74, 104], label: 'hips\nforward', at: [8, 84] },
        { a: [182, 124], b: [182, 70], label: 'stand tall\n1 s', at: [196, 50], anchor: 'end' },
      ],
    },
    mistake: {
      pose: pose([86, 108], 52, [116, 150], { upper: 106, head: 26 }),
    },
  },
};

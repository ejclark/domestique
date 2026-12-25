/**
 * Dumbbell squat: a dumbbell in each hand at the sides, palms in, and a squat between them. The way down is the bodyweight
 * squat's; the hanging weights pull the trunk a little more upright and stop beside the shins. Getting in and out is the
 * reverse lunge's. Move file format: docs/strength-moves.md. Cues are standard coaching cues, not trial results.
 */
import { dumbbell, leg, arm, add } from '../figure.js';
import { tween } from '../tween.js';
import { hanging } from './split-squat.js';
import { kneeInset, cradleTo, ghostPose } from '../figure-legs.js';

const FEET = { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) };
const held = (p) => ({ ...p, arms: hanging(p) });

const start = held({ hip: [102, 97.3], lean: 2, head: 0, legs: FEET });
const bottom = held({ hip: [84, 142.4], lean: 35, head: -20, legs: FEET });
const setDown = { hip: [74, 148], lean: 45, head: -6, legs: FEET, arms: { near: arm([104, 168], -1), far: arm([101, 167], -1) } };

export default {
  id: 'db-squat',
  short: 'Dumbbell squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'The reps start standing tall, a dumbbell at each side, palms in, feet about shoulder width.',
  depth: 'thighs about level, lower if your heels stay down; stop before your back rounds. Knees follow your toes',
  up: 'push through your whole foot and stand tall, arms hanging straight.',
  finish: 'Stop while you could still do 2-3 more good reps. Knees bent, back flat: dumbbells down beside your feet.',
  tooHeavy: 'your chest drops or your back rounds: 2.5 lb lighter. Put them back in their cradles and turn the dials.',
  mistake: { fault: 'Chest drops, back rounds', fix: 'chest up; stop before your back rounds', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 4])), far: dumbbell(add(j.far.wrist, [2, 3]), { faint: true }) }),
  cards: {
    setup: {
      pose: start,
      frames: [
        { pose: setDown, say: 'Out of the cradles, set them beside your feet', extra: () => cradleTo(146, [120, 156]) },
        { pose: start, say: 'Squat down to pick them up, stand tall', behind: () => ghostPose(setDown), arrows: [{ a: [150, 150], b: [150, 104] }] },
      ],
      cues: [{ word: 'Dumbbells\nat sides', part: 'hands', at: [128, 92] }, { word: 'Toes turned\nout a little', part: 'foot', at: [134, 146] }],
    },
    start: {
      pose: start,
      say: 'Arms hang straight, palms in. Big breath, brace, then sit down between the dumbbells over 2 s.',
      cues: [{ word: 'Big breath,\nbrace', part: 'chest', at: [124, 92] }, { word: 'Heels\ndown', part: 'heel', at: [150, 150] }],
      arrows: [{ a: [40, 56], b: [40, 104], label: 'down\n2 s', at: [50, 72] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 132, y: 140 },
      cues: [{ word: 'Chest\nup', part: 'chest', at: [146, 92] }, { word: 'Heels\ndown', part: 'heel', at: [150, 156] }],
      extra: () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: 'knees follow toes' }),
    },
    up: {
      pose: held(tween(start, bottom, 0.45)),
      ghost: 'bottom',
      cues: [{ word: 'Push the\nwhole foot', part: 'foot', at: [134, 150] }, { word: 'Stand\ntall', part: 'chest', at: [140, 60] }],
      arrows: [{ a: [40, 110], b: [40, 60], label: 'up\n1 s', at: [50, 80] }],
    },
    finish: {
      pose: setDown,
      title: 'Set them down',
      cues: [{ word: 'Back\nflat', part: 'back', at: [8, 70] }, { word: 'Knees\nbent', part: 'knee', at: [140, 100] }],
      arrows: [{ a: [150, 126], b: [150, 166], label: '', at: [0, 0] }],
    },
    mistake: { pose: held({ hip: [80, 134], lean: 56, head: -34, upper: 78, legs: FEET }) },
  },
};

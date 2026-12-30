/**
 * Dumbbell squat, one in each hand at the sides. The arms only hang; the
 * dumbbells go straight down beside the legs. Same feet as the squat with no
 * weight, a little more lean, since nothing in front holds him up (the pose
 * numbers are the technique sheet's, technique-sheets/db-squat.js). Getting in
 * and out is drawn: a cradle on each side of the feet, knees bent, back flat,
 * straight up out of them, and straight back down into them at the end. Move
 * file format: docs/strength-moves.md.
 */
import { dumbbell, leg, arm, add, FLOOR } from '../figure.js';
import { gear } from '../rig.js';
import { ghostPose, kneeInset } from '../figure-legs.js';
import { tween } from '../tween.js';
import { hanging } from './split-squat.js';

const FEET = { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) };
const held = (hip, lean, head = 0) => { const p = { hip, lean, head, legs: FEET }; return { ...p, arms: hanging(p) }; };

const start = held([102, 97.3], 2);
const bottom = held([84, 142.4], 36, -20);

/** A dumbbell resting in its low cradle, beside the middle of the foot: the handle's middle, and the hand 3 above it. */
const CRADLE = { x: 110, top: FLOOR - 7 };
const HANDLE = FLOOR - 8.5;
// knees bent, back flat, a hand on each handle: deeper than the rep goes, since the handles are lower than the hands ever hang
const reach = { hip: [74, 149], lean: 48, head: -8, legs: FEET, arms: { near: arm([CRADLE.x, HANDLE - 3], -1), far: arm([CRADLE.x - 3, HANDLE - 4], -1) } };

/** The cradle on this side; the other one stands right behind it. */
const cradles = () => gear([{ k: 'rect', x: CRADLE.x - 21, y: CRADLE.top, w: 42, h: 7, rx: 2, c: 'panel', stroke: 'far', sw: 2.6 }], { kind: 'cradle', still: true });

export default {
  id: 'db-squat',
  short: 'Dumbbell squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  depth: 'thighs about level; stop higher if your heels lift or your back rounds. Knees follow your toes',
  up: 'push through your whole foot and stand tall, arms still long.',
  mistake: { fault: 'Chest drops', fix: 'chest up; stop before your back rounds', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 3])), far: dumbbell(add(j.far.wrist, [0, 3]), { faint: true }) }),
  cards: {
    setup: {
      pose: start,
      frames: [
        { pose: reach, say: 'Between the cradles, back flat, take both', behind: cradles },
        { pose: start, say: 'Lift straight up, then step clear', behind: () => [...cradles(), ...ghostPose(reach)] },
      ],
    },
    start: {
      pose: start,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 132, y: 140 },
      // from the front: knees out over the toes, not caving in
      extra: () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: 'knees follow toes' }),
    },
    up: {
      pose: (() => { const m = tween(start, bottom, 0.45); return held(m.hip, m.lean, m.head); })(),
      ghost: 'bottom',
    },
    finish: {
      pose: reach,
      title: 'Set them down',
      behind: cradles,
    },
    mistake: {
      behind: () => ghostPose(bottom),
      pose: held([72, 134], 62, -24),
    },
  },
};

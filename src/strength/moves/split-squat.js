/**
 * Split squat, dumbbells at the sides: the beginner's first squat. Both
 * feet stay on the floor in a fixed long stance (right foot back, heel
 * up), straight down and up without stepping; the rear-foot-elevated one
 * is the harder step after it. Getting in and out is drawn: the dumbbells
 * start on the floor (knees bent, back flat to pick them up), then the
 * left foot takes a long step forward; at the end the front foot steps back beside it
 * and the dumbbells go down the way they came up. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, add, joints, SEG, THICK } from '../figure.js';
import { ghostPose, kneeInset, tracksInset, cradleTo } from '../figure-legs.js';
import { tween } from '../tween.js';

const FRONT = [140, 177];
const BACK = [62, 168]; // back foot on its ball
const legs = (front = leg(FRONT, 0, -1)) => ({ near: front, far: leg(BACK, 45, -1) });
const arms = (w) => ({ near: arm(w, -1), far: arm(add(w, [-3, -1]), -1) });
/** Arms long: the hands hang straight under the shoulders, beside the hips. */
export const hanging = (p) => { const sh = joints({ ...p, arms: arms(p.hip) }).shoulder; return { near: arm(add(sh, [1, 54.8]), -1), far: arm(add(sh, [-2, 54.8]), -1) }; };
const stance = (hip, lean, head) => { const p = { hip, lean, head, legs: legs() }; return { ...p, arms: hanging(p) }; };

// the body sits nearer the front foot, which carries most of the weight; the back knee drops under the hip
const start = stance([108, 104.3], 4, -4);
const bottom = stance([110, 133], 15, -6);

/** Where the fist is when its dumbbell rests on the floor (the handle sits 3 below the fist). */
const ON_FLOOR = 182 - 8.5 - 3;
/**
 * Feet together at x (near ankle), knees bent, back flat, the hands down
 * at the dumbbells resting on the floor just in front of the toes.
 */
const pickUp = (x) => ({
  hip: [x - 24, 148], lean: 55, head: -8,
  legs: { near: leg([x, 177], 0, -1), far: leg([x - 4, 177], 0, -1) },
  arms: { near: arm([x + 32, ON_FLOOR], -1), far: arm([x + 29, ON_FLOOR], -1) },
});
// feet together where the back foot stays: the dumbbells come up here, and go down here at the end
// (the front foot steps back beside the other first)
// (its toes don't move when the front foot strides: the heel comes up over them)
const setDown = pickUp(BACK[0]);
// stood up with them, feet together on the same spot: then the left foot steps forward
const tall = (() => { const p = { hip: [BACK[0] - 4, 99], lean: 1, head: 0, legs: { near: leg([BACK[0], 177], 0, -1), far: leg([BACK[0] - 4, 177], 0, -1) } }; return { ...p, arms: hanging(p) }; })();

export default {
  id: 'split-squat',
  short: 'Split squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  depth: 'back knee just above the floor. Front knee can go forward, heel down',
  up: 'push the floor away through the front heel. Your feet stay where they are.',
  mistake: { fault: 'Chest folds forward', fix: 'chest tall, hips straight down', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 3])), far: dumbbell(add(j.far.wrist, [0, 3]), { faint: true }) }),
  cards: {
    // where the weights start and how to get into the stance: pick up, then the left foot steps forward
    setup: {
      pose: start,
      frames: [
        // where they come from: out of the cradles, down on the floor beside the feet (not rep 1)
        { pose: setDown, say: 'Out of the cradles, set them beside your feet', extra: () => cradleTo(164, [104, 158], { w: 32, labelAt: [172, 195] }) },
        { pose: tall, say: 'Squat down to pick them up, stand tall', behind: () => ghostPose(setDown) },
        { pose: start, say: 'Left foot a long step forward' },
      ],
    },
    start: {
      pose: start,
      // from above: the back foot steps straight back on its own hip-width track
      extra: () => tracksInset(4, 34, { w: 50 }),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 64, x1: 112, y: 177 },
      // from the front: the knee follows the toes, it doesn't cave in
      extra: () => kneeInset(4, 34, { kind: 'lunge', label: 'knee follows toes' }),
    },
    up: {
      pose: tween(start, bottom, 0.45),
      ghost: 'bottom',
    },
    finish: {
      pose: setDown,
      title: 'Set them down',
      // where the front foot was: flat, dim; it stepped back beside the other before the bend
      behind: () => [{ k: 'cap', a: [FRONT[0] - 4, FRONT[1]], b: [FRONT[0] + SEG.foot, FRONT[1]], w: THICK.foot, c: 'ghost' }],
    },
    mistake: {
      behind: () => ghostPose(bottom),
      pose: { hip: [92, 128], lean: 48, upper: 56, head: -30, legs: legs(), arms: arms([128, 146]) },
    },
  },
};

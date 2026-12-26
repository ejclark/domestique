/**
 * Rear-foot-elevated split squat (Bulgarian split squat), dumbbells at the
 * sides, back foot laces-down on the bench. Getting in: dumbbells first,
 * then reach one foot back onto the pad (never squat to the floor in a
 * split stance). Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, dumbbell, leg, arm, add, SEG, THICK } from '../figure.js';
import { tween } from '../tween.js';
import { hanging } from './split-squat.js';
import { tracksFront, checkLine, cradleTo, ghostPose } from '../figure-legs.js';

const BENCH = { x0: 6, x1: 70, y: 140 };
const BACK = [64, 135]; // back ankle, laces on the bench
const FRONT = [128, 177]; // front ankle, foot flat: near enough that the back knee drops about under the hip
const legs = (front = leg(FRONT, 0, -1)) => ({ near: front, far: leg(BACK, 182, -1) });

const stance = (hip, lean, head, front) => { const p = { hip, lean, head, legs: legs(front) }; return { ...p, arms: hanging(p) }; };

// the top of each rep (the true start): tall, front leg nearly straight, back foot on the pad
const start = stance([107, 100.4], 5, -4);
// the front knee travels forward to about the middle of the foot (fine), heel flat
const bottom = stance([98.5, 133.5], 20, -6); // shin tilted forward: the knee over the middle of the foot
const MIDFOOT = FRONT[0] + 6; // the middle of the front foot (heel 136, toes 155)
// set-up step 1: dumbbells already in hand, standing tall where the front foot goes, back to the bench
// set-up steps 1-2: out of the cradles to the floor by the feet, then squat down to pick them up (fix list r7)
const ON_FLOOR = 182 - 8.5 - 3;
const pickUp = (x) => ({
  hip: [x - 24, 148], lean: 55, head: -8,
  legs: { near: leg([x, 177], 0, -1), far: leg([x - 4, 177], 0, -1) },
  arms: { near: arm([x + 32, ON_FLOOR], -1), far: arm([x + 29, ON_FLOOR], -1) },
});
const pick = pickUp(110); // clear of the bench behind him
const tall = (() => { const p = { hip: [FRONT[0] - 2, 98], lean: 1, head: 0, legs: { near: leg(FRONT, 0, -1), far: leg([FRONT[0] - 4, 177], 0, -1) } }; return { ...p, arms: hanging(p) }; })();

export default {
  id: 'rfe-split-squat',
  short: 'Split squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'After split squats feel easy. Pad flat (0°): a stride in front, back to it.',
  depth: 'back knee just above the floor. Check: front knee over the middle of your foot is fine, front heel flat',
  up: 'push the floor away through the front heel and stand tall.',
  perSide: 'Right foot back for all reps, then switch: left foot back. Back hip strains? Do it with both feet on the floor (the split squat).',
  finish: 'Stop while you could still do 2-3 more good reps. Step the back foot down beside the front one. Switch: left foot back.',
  tooHeavy: 'you wobble or the front heel lifts: 2.5 lb lighter. Put them back in their cradles and turn the dials.',
  mistake: { fault: 'Front heel lifts', fix: 'heel down, longer stride', parts: ['heel'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 3])), far: dumbbell(add(j.far.wrist, [0, 3]), { faint: true }) }),
  cards: {
    // getting in is the hard part: weights in hand first, then the back foot goes up
    setup: {
      pose: start,
      frames: [
        { pose: pick, say: 'Out of the cradles, set them beside your feet', extra: () => cradleTo(164, [152, 156], { w: 32, labelAt: [172, 195] }) },
        { pose: tall, say: 'Squat down to pick them up, stand tall', behind: () => ghostPose(pick) },
        { pose: tall, say: 'A stride from the bench, back to it', arrows: [{ a: [116, 166], b: [70, 128], bow: -16 }] },
        { pose: start, say: 'Reach right foot back, laces down' },
      ],
    },
    start: {
      pose: start,
      say: 'Right foot back on the bench; lower over 2 s; slight forward lean is fine. Wobbly? Do your first set with no weights.',
      cues: [{ word: 'Chest\ntall', part: 'chest', at: [146, 56] }, { word: 'Knee\ncan go\nforward', part: 'knee', at: [150, 96] }],
      arrows: [{ a: [186, 134], b: [186, 166], label: 'down\n2 s', at: [176, 148], anchor: 'end' }],
      // from the front: the feet stay on two hip-width tracks, never a tightrope
      extra: () => tracksFront(4, 34),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 64, x1: 104, y: 177 },
      cues: [
        { word: 'Back knee\nstraight down', part: 'knee', side: 'far', at: [4, 44] },
        { word: 'Knee to\nmid-foot', part: 'knee', at: [128, 44] },
        { word: 'Heel\ndown', part: 'heel', at: [158, 152] },
      ],
      // the self-check: the front knee may travel forward to about the middle of a flat foot
      extra: (j) => checkLine([MIDFOOT, FRONT[1] - 2], [MIDFOOT, j.near.knee[1] - 12]),
    },
    up: {
      pose: tween(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Drive\nheel', part: 'heel', at: [155, 150] }, { word: 'Stand\ntall', part: 'chest', at: [150, 64] }],
      arrows: [{ a: [36, 104], b: [36, 56], label: 'up\n1 s', at: [46, 76] }],
    },
    finish: {
      pose: tall,
      title: 'Step down',
      // where the back foot was: up on the pad, dim; it steps down beside the front foot
      behind: () => [{ k: 'cap', a: [BACK[0] - 2.6, BACK[1] - 3], b: [BACK[0] + 9.6, BACK[1] + 11.5], w: THICK.foot, c: 'ghost' }],
      cues: [{ word: 'Both feet flat', part: 'foot', at: [40, 195] }, { word: 'Stand\ntall', part: 'chest', at: [148, 50] }],
      arrows: [{ a: [64, 122], b: [114, 158], bow: -18, label: 'back foot\nsteps down', at: [8, 92] }],
    },
    mistake: {
      // where the foot should be: flat, as a ghost under the lifted one
      behind: () => [{ k: 'cap', a: [FRONT[0] - 4, FRONT[1]], b: [FRONT[0] + SEG.foot, FRONT[1]], w: THICK.foot, c: 'ghost' }],
      // too short a stride: the knee runs out past the toes and the heel comes up
      pose: stance([102, 130], 10, -4, leg([112, 169], 33, -1)),
    },
  },
};

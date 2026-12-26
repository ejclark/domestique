/**
 * Reverse lunge, dumbbells at the sides: from standing, one long step
 * back, the back knee lowers to just above the floor, then the front leg
 * pushes you back to standing. The hips stay over the front foot until the
 * back one is down (tween.js), so he never sits back on air. Move file format: docs/strength-moves.md.
 * Cues are standard coaching cues, not trial results (no source in
 * sources.js covers form).
 */
import { dumbbell, leg, arm, add, arrow, THICK } from '../figure.js';
import { tween } from '../tween.js';
import { hanging } from './split-squat.js';
import { kneeInset, tracksInset, cradleTo, ghostPose } from '../figure-legs.js';

const FRONT = [104, 177];
const BACK = [32, 166]; // back foot on its ball, a long step behind
const held = (p) => ({ ...p, arms: hanging(p) });

const start = held({ hip: [102, 97.3], lean: 2, head: 0, legs: { near: leg(FRONT, 0, -1), far: leg([98, 177], 0, -1) } });
/** The way up is drawn while both feet are still down: the push comes from the front one. */
const UP = 0.7;
// setting the dumbbells down (and picking them up): knees bent, back flat, dumbbells beside the feet
const setDown = { hip: [74, 148], lean: 45, head: -6, legs: { near: leg(FRONT, 0, -1), far: leg([98, 177], 0, -1) }, arms: { near: arm([104, 168], -1), far: arm([101, 167], -1) } };
const bottom = held({ hip: [76, 132.5], lean: 14, head: -6, legs: { near: leg(FRONT, 0, -1), far: leg(BACK, 50, -1) } });

export default {
  id: 'reverse-lunge',
  short: 'Reverse lunge',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  // r8: these words now lead Get in 1 (before the cradles): the no-weights option first, then a preview of the reps
  setup: 'Wobbly? Start with no weights. The reps start standing tall, palms in; step back along your own track.',
  depth: 'back knee stops just above the floor, never touching it. Front knee can go forward, in line with your toes, heel down',
  up: 'push through the front heel, not the back toes. Bring your feet together, then do the next rep.',
  perSide: 'Right foot steps back for all reps, then switch: left foot back (or alternate once it feels steady).',
  finish: 'Stop while you could still do 2-3 more good reps. Feet together, knees bent, back flat: dumbbells down beside your feet.',
  tooHeavy: 'you wobble or the front heel lifts: 2.5 lb lighter. Put them back in their cradles and turn the dials.',
  mistake: { fault: 'Short step, front heel lifts', fix: 'step back farther', parts: ['heel'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 4])), far: dumbbell(add(j.far.wrist, [2, 3]), { faint: true }) }),
  cards: {
    setup: {
      pose: start,
      frames: [
        // where they come from: out of the cradles, down on the floor beside the feet (not rep 1)
        { pose: setDown, say: 'Out of the cradles, set them beside your feet', extra: () => cradleTo(146, [120, 156]) },
        { pose: start, say: 'Squat down to pick them up, stand tall', behind: () => ghostPose(setDown), arrows: [{ a: [150, 150], b: [150, 104] }] },
        { pose: start, say: 'Stand tall, feet hip-width' },
      ],
      cues: [{ word: 'Dumbbells\nat sides', part: 'hands', at: [128, 92] }, { word: 'Feet\nhip-width', part: 'foot', at: [134, 146] }],
      extra: () => [
        // where the back foot will go: a ghost foot a long step behind
        { k: 'cap', a: [BACK[0] - 2.6, BACK[1] - 3], b: [BACK[0] + 9.6, BACK[1] + 11.5], w: THICK.foot, c: 'ghost' },
        ...arrow([90, 168], [48, 168], { bow: -8 }),
        ...tracksInset(4, 34, { k: 1.2, w: 60, label: 'two tracks' }),
        { k: 'text', at: [8, 148], s: 'one long', size: 10, c: 'cyan', anchor: 'start', weight: 800 },
        { k: 'text', at: [8, 159], s: 'step back', size: 10, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
    start: {
      pose: start,
      say: 'Step your right foot back and lower straight down over 2 s. All reps, then switch: left foot back.',
      cues: [{ word: 'Chest\ntall', part: 'chest', at: [140, 56] }, { word: 'Front foot\nstays flat', part: 'foot', at: [128, 146] }],
      arrows: [
        { a: [40, 54], b: [40, 100], label: 'down\n2 s', at: [50, 70] },
        { a: [86, 166], b: [40, 166], label: 'step\nback', at: [14, 132] },
      ],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 50, x1: 96, y: 177 },
      cues: [
        { word: 'Back knee\njust above\nfloor', part: 'knee', side: 'far', at: [4, 88] },
        { word: 'Slight lean\nis fine', part: 'chest', at: [124, 128] },
        { word: 'Heel stays\ndown', part: 'heel', at: [130, 166] },
      ],
      // from the front: the knee follows the toes, it doesn't cave in
      extra: () => kneeInset(124, 34, { kind: 'lunge', label: 'knee follows toes' }),
    },
    up: {
      pose: tween(start, bottom, UP),
      ghost: 'bottom',
      cues: [{ word: 'Push the\nfront heel', part: 'heel', at: [128, 150] }, { word: 'Stand\ntall', part: 'chest', at: [134, 56] }, { word: 'Back toes\nbalance', part: 'foot', side: 'far', at: [4, 60] }],
      arrows: [{ a: [156, 130], b: [156, 82], label: 'up\n1 s', at: [168, 104] }],
    },
    finish: {
      pose: setDown,
      title: 'Set them down',
      cues: [{ word: 'Back\nflat', part: 'back', at: [8, 70] }, { word: 'Knees\nbent', part: 'knee', at: [140, 100] }],
      arrows: [{ a: [150, 126], b: [150, 166], label: '', at: [0, 0] }],
    },
    mistake: {
      // where the back foot should land: a ghost foot further back
      behind: () => [{ k: 'cap', a: [BACK[0] - 2.6, BACK[1] - 3], b: [BACK[0] + 9.6, BACK[1] + 11.5], w: THICK.foot, c: 'ghost' }],
      pose: {
        hip: [88, 132], lean: 22, head: -8,
        legs: { near: leg([122, 168], 38, -1), far: leg([64, 167], 45, -1) },
        arms: { near: arm([104, 136], -1), far: arm([101, 135], -1) },
      },
      extra: () => [
        // step the back foot farther: an amber arrow back to the ghost foot
        ...arrow([60, 150], [38, 150], { c: 'amber', w: 3, dash: [4, 3] }),
        { k: 'text', at: [8, 132], s: 'step back', size: 10, c: 'amber', anchor: 'start', weight: 800 },
        { k: 'text', at: [8, 143], s: 'to here', size: 10, c: 'amber', anchor: 'start', weight: 800 },
      ],
    },
  },
};

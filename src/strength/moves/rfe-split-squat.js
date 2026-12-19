/**
 * Rear-foot-elevated split squat (Bulgarian split squat), dumbbells at the
 * sides, back foot laces-down on the bench. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { bench, dumbbell, leg, arm, blend, ik, add, arrow, measure, joints, SEG, THICK } from '../figure.js';
import { kneeInset, tracksInset } from '../figure-legs.js';

const BENCH = { x0: 6, x1: 70, y: 140 };
const BACK = [64, 135]; // back ankle, laces on the bench
const FRONT = [140, 177]; // front ankle, foot flat
const legs = (front = leg(FRONT, 0, -1)) => ({ near: front, far: leg(BACK, 182, -1) });

/** Arms long: the hands hang straight under the shoulders, beside the hips. */
const hanging = (p) => { const sh = joints({ ...p, arms: { near: arm(p.hip, -1), far: arm(p.hip, -1) } }).shoulder; return { near: arm(add(sh, [1, 54.4]), -1), far: arm(add(sh, [-2, 54.2]), -1) }; };
const stance = (hip, lean, head, front) => { const p = { hip, lean, head, legs: legs(front) }; return { ...p, arms: hanging(p) }; };

// the top of each rep: tall, front leg nearly straight, hips square
const start = stance([107, 105], 4, -4);
const bottom = stance([100, 133], 10, -6);
// set-up step 1: the same stance with empty hands, the dumbbells still on the
// floor by the front foot (the tagged hip tells hold and kit which frame it is)
const placing = { ...start, hip: Object.assign([...start.hip], { empty: true }) };
const FLOOR_DB = [174, 173.5];

export default {
  id: 'rfe-split-squat',
  short: 'Split squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'Stride 2 shins out, feet hip-width. Back foot on the bench first, then pick up the dumbbells. Hip strains? Lower step, no weight.',
  depth: 'back knee just above the floor',
  up: 'push the floor away through the front heel and stand tall.',
  perSide: 'All reps on one leg, then switch. Learn it with no weight first.',
  mistake: { fault: 'Front heel lifts', fix: 'heel down; heel pops? step further out', parts: ['heel'] },
  supports: [BENCH],
  sources: [],
  kit: (j) => [...bench(BENCH), ...(j.hip.empty ? dumbbell(FLOOR_DB) : [])],
  hold: (j) => (j.hip.empty ? { near: [], far: [] } : { near: dumbbell(add(j.near.wrist, [0, 3])), far: dumbbell(add(j.far.wrist, [0, 3]), { faint: true }) }),
  cards: {
    // getting in is the hard part: place the back foot with empty hands, then pick the dumbbells up
    setup: {
      pose: start,
      frames: [
        { pose: placing, say: 'Foot on the bench first', arrows: [{ a: [112, 160], b: [70, 126], bow: -18 }] },
        { pose: start, say: 'Then pick up the dumbbells' },
      ],
    },
    start: {
      pose: start,
      say: 'Lower straight down over 2 s. A slight forward lean is fine. Most of your weight on the front foot.',
      cues: [{ word: 'Chest\ntall', part: 'chest', at: [146, 56] }, { word: 'Knee\ncan go\nforward', part: 'knee', at: [150, 96] }],
      arrows: [{ a: [70, 40], b: [70, 78], label: 'down\n2 s', at: [70, 96], anchor: 'middle' }],
      // from above: the feet stay on two hip-width tracks, never a tightrope
      extra: () => tracksInset(4, 34, { w: 56 }),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 64, x1: 104, y: 177 },
      cues: [
        { word: 'Back knee\nstraight down', part: 'knee', side: 'far', at: [4, 44] },
        { word: 'Heel\ndown', part: 'heel', at: [155, 150] },
      ],
      // from the front: the knee follows the toes, it doesn't cave in
      extra: () => kneeInset(124, 34, { kind: 'lunge', label: 'knee follows toes' }),
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Drive\nheel', part: 'heel', at: [155, 150] }, { word: 'Stand\ntall', part: 'chest', at: [150, 64] }],
      arrows: [{ a: [36, 104], b: [36, 56], label: 'up\n1 s', at: [46, 76] }],
    },
    mistake: {
      // where the foot should be: flat, as a ghost under the lifted one
      behind: () => [{ k: 'cap', a: [FRONT[0] - 4, FRONT[1]], b: [FRONT[0] + SEG.foot, FRONT[1]], w: THICK.foot, c: 'ghost' }],
      // only the heel is wrong (a short stride tips the weight onto the toes): the knee
      // travels a little, not a lot, so the lifted heel is the one thing to read
      pose: stance([106, 129], 10, -4, leg([146, 171], 30, -1)),
    },
  },
};

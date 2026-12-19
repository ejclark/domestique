/**
 * Rear-foot-elevated split squat (Bulgarian split squat), dumbbells at the
 * sides, back foot laces-down on the bench. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { bench, dumbbell, leg, arm, blend, ik, add, arrow, measure, joints, SEG, THICK } from '../figure.js';
import { kneeInset } from '../figure-legs.js';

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

export default {
  id: 'rfe-split-squat',
  short: 'Split squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'Stand a long stride (about 2 shin lengths) in front of the bench. Reach one foot back, laces on the bench.',
  depth: 'back knee just above the floor',
  up: 'push the floor away through the front heel and stand tall.',
  perSide: 'All reps on one leg, then switch. Learn it with no weight first.',
  mistake: { fault: 'Front heel lifts', fix: 'heel down, longer stride', parts: ['heel'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 3])), far: dumbbell(add(j.far.wrist, [0, 3]), { faint: true }) }),
  cards: {
    setup: {
      pose: start,
      cues: [{ word: 'Laces on\nthe bench', part: 'foot', side: 'far', at: [8, 100] }, { word: 'Arms long,\nat sides', part: 'hands', at: [124, 68] }],
      // where the back foot started: a ghost leg beside the front foot
      behind: (j) => {
        const [knee, ankle] = ik(j.hip, [118, 177], SEG.thigh, SEG.shin, -1);
        return [
          { k: 'cap', a: j.hip, b: knee, w: THICK.thigh, c: 'ghost' }, { k: 'cap', a: knee, b: ankle, w: THICK.shin, c: 'ghost' },
          { k: 'cap', a: add(ankle, [-4, 0]), b: add(ankle, [SEG.foot, 0]), w: THICK.foot, c: 'ghost' },
        ];
      },
      extra: () => [
        ...arrow([112, 160], [70, 126], { bow: -18 }),
        ...measure([70, 189], [136, 189]),
        { k: 'text', at: [150, 193], s: '2 shins', size: 10, c: 'cyan', anchor: 'start', weight: 800 },
      ],
    },
    start: {
      pose: start,
      say: 'Lower straight down over 2 s. A slight forward lean is fine.',
      cues: [{ word: 'Chest\ntall', part: 'chest', at: [146, 56] }, { word: 'Knee\ncan go\nforward', part: 'knee', at: [150, 96] }, { word: 'Foot\nflat', part: 'foot', at: [155, 148] }],
      arrows: [{ a: [36, 52], b: [36, 96], label: 'down\n2 s', at: [46, 70] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 64, x1: 104, y: 177 },
      cues: [
        { word: 'Back knee\nstraight down', part: 'knee', side: 'far', at: [4, 44] },
        { word: 'Heel\ndown', part: 'heel', at: [155, 150] },
      ],
      // from the front: the knee follows the toes, it doesn't cave in
      extra: () => kneeInset(124, 34, { kind: 'lunge', label: 'knee over toes' }),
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
      // only the heel is wrong: the torso stays tall, so the lifted heel is the one thing to read
      pose: stance([110, 129], 10, -4, leg([148, 169], 38, -1)),
    },
  },
};

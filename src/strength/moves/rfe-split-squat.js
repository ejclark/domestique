/**
 * Rear-foot-elevated split squat (Bulgarian split squat), dumbbells at the
 * sides, back foot laces-down on the bench. Getting in: dumbbells first,
 * then reach one foot back onto the pad (never squat to the floor in a
 * split stance). Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, dumbbell, leg, arm, blend, add, joints, SEG, THICK } from '../figure.js';
import { tracksFront, checkLine } from '../figure-legs.js';

const BENCH = { x0: 6, x1: 70, y: 140 };
const BACK = [64, 135]; // back ankle, laces on the bench
const FRONT = [140, 177]; // front ankle, foot flat
const legs = (front = leg(FRONT, 0, -1)) => ({ near: front, far: leg(BACK, 182, -1) });

/** Arms long: the hands hang straight under the shoulders, beside the hips. */
const hanging = (p) => { const sh = joints({ ...p, arms: { near: arm(p.hip, -1), far: arm(p.hip, -1) } }).shoulder; return { near: arm(add(sh, [1, 54.4]), -1), far: arm(add(sh, [-2, 54.2]), -1) }; };
const stance = (hip, lean, head, front) => { const p = { hip, lean, head, legs: legs(front) }; return { ...p, arms: hanging(p) }; };

// the top of each rep (the true start): tall, front leg nearly straight, back foot on the pad
const start = stance([107, 105], 4, -4);
const bottom = stance([100, 133], 10, -6);
// set-up step 1: dumbbells already in hand, standing tall where the front foot goes, back to the bench
const tall = (() => { const p = { hip: [138, 98], lean: 1, head: 0, legs: { near: leg(FRONT, 0, -1), far: leg([136, 177], 0, -1) } }; return { ...p, arms: hanging(p) }; })();

export default {
  id: 'rfe-split-squat',
  short: 'Split squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'Dumbbells in hand first. Back to the bench, reach one foot back, laces down on the pad. Back hip strains? Plain split squat.',
  depth: 'back knee just above the floor. Check: front shin about upright, front heel flat',
  up: 'push the floor away through the front heel and stand tall.',
  perSide: 'All reps on one leg, then switch. Back hip strains? Do the plain split squat (both feet on the floor).',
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
        { pose: tall, say: 'Dumbbells first, back to bench', arrows: [{ a: [128, 166], b: [72, 128], bow: -16 }] },
        { pose: start, say: 'Reach foot back, laces down' },
      ],
    },
    start: {
      pose: start,
      say: 'Lower straight down over 2 s. A slight forward lean is fine. All reps on one leg, then switch.',
      cues: [{ word: 'Chest\ntall', part: 'chest', at: [146, 56] }, { word: 'Knee\ncan go\nforward', part: 'knee', at: [150, 96] }],
      arrows: [{ a: [86, 38], b: [86, 70], label: 'down\n2 s', at: [76, 86] }],
      // from the front: the feet stay on two hip-width tracks, never a tightrope
      extra: () => tracksFront(4, 34),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 64, x1: 104, y: 177 },
      cues: [
        { word: 'Back knee\nstraight down', part: 'knee', side: 'far', at: [4, 44] },
        { word: 'Shin about\nupright', part: 'shin', at: [124, 96] },
        { word: 'Heel\ndown', part: 'heel', at: [158, 152] },
      ],
      // the self-check: the front shin stands about upright over a flat heel
      extra: (j) => checkLine([j.near.ankle[0] + 11, FRONT[1] - 4], [j.near.ankle[0] + 11, j.near.knee[1] - 4]),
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
      // only the heel is wrong (a short stride tips the weight onto the toes)
      pose: stance([106, 129], 10, -4, leg([146, 171], 30, -1)),
    },
  },
};

/**
 * Split squat, dumbbells at the sides: a fixed long stance, back heel up,
 * straight down and up without stepping. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, blend, add, joints } from '../figure.js';
import { ghostPose, kneeInset, tracksInset } from '../figure-legs.js';

const FRONT = [140, 177];
const BACK = [62, 168]; // back foot on its ball
const legs = (front = leg(FRONT, 0, -1)) => ({ near: front, far: leg(BACK, 45, -1) });
const arms = (w) => ({ near: arm(w, -1), far: arm(add(w, [-3, -1]), -1) });
/** Arms long: the hands hang straight under the shoulders, beside the hips. */
const stance = (hip, lean, head) => {
  const p = { hip, lean, head, legs: legs(), arms: arms(hip) };
  const sh = joints(p).shoulder;
  return { ...p, arms: { near: arm(add(sh, [1, 54.4]), -1), far: arm(add(sh, [-2, 54.2]), -1) } };
};

const start = stance([104, 106], 4, -4);
const bottom = stance([100, 134], 8, -6);

export default {
  id: 'split-squat',
  short: 'Split squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'Take a long step forward and stay there: back heel up, feet hip-width apart like train tracks, a dumbbell at each side.',
  depth: 'back knee just above the floor',
  up: 'push the floor away through the front heel. Your feet stay where they are.',
  perSide: 'All reps on one leg, then switch.',
  mistake: { fault: 'Chest folds forward', fix: 'chest tall; must fold? go lighter', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 3])), far: dumbbell(add(j.far.wrist, [0, 3]), { faint: true }) }),
  cards: {
    setup: {
      pose: start,
      cues: [{ word: 'Heel\nup', part: 'heel', side: 'far', at: [6, 150] }, { word: 'Arms long,\nat sides', part: 'hands', at: [124, 70] }],
      // from above: the back foot steps straight back on its own hip-width track
      extra: () => tracksInset(4, 34),
    },
    start: {
      pose: start,
      say: 'Lower straight down over 2 s, like an elevator. Feet stay put.',
      cues: [{ word: 'Chest\ntall', part: 'chest', at: [146, 56] }, { word: 'Knee\ncan go\nforward', part: 'knee', at: [150, 96] }, { word: 'Front foot\nflat', part: 'foot', at: [128, 150] }],
      arrows: [{ a: [36, 52], b: [36, 96], label: 'down\n2 s', at: [46, 70] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 64, x1: 112, y: 177 },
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
      cues: [{ word: 'Drive\nfront heel', part: 'heel', at: [134, 150] }, { word: 'Stand\ntall', part: 'chest', at: [150, 64] }],
      arrows: [{ a: [36, 104], b: [36, 56], label: 'up\n1 s', at: [46, 76] }],
    },
    mistake: {
      behind: () => ghostPose(bottom),
      pose: { hip: [92, 128], lean: 48, upper: 56, head: -30, legs: legs(), arms: arms([128, 146]) },
    },
  },
};

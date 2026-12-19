/**
 * Goblet squat: one dumbbell held upright against the chest, cupped under
 * its top head, squatting down between the heels. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, blend, add } from '../figure.js';

const FEET = { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) };
const pose = (hip, lean, wrist, more = {}) => ({ hip, lean, head: 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, -1]), 1) } });

const start = pose([101, 99], 2, [117, 55]);
const bottom = pose([80, 140], 30, [122, 100], { head: -22 });
// the bell hangs below the hands, upright, its bottom head near the chest
const bell = (w, faint) => dumbbell(add(w, [2, 14]), { deg: 90, faint });

export default {
  id: 'goblet-squat',
  short: 'Goblet squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'Stand the dumbbell on end. Cup the top head in both hands, hold it against your chest. Feet a bit wider than shoulders.',
  depth: 'thighs level with the floor or lower, heels down',
  up: 'push through your whole foot and stand tall, the bell still on your chest.',
  mistake: { fault: 'Chest drops, back rounds', fix: 'elbows down, chest up', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: bell(j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: start,
      cues: [{ word: 'Bell on\nyour chest', part: 'hands', at: [134, 46] }, { word: 'Feet a bit\npast shoulders', part: 'foot', at: [128, 122] }],
      // front view of the grip: both hands cup the top head
      extra: () => [
        { k: 'rect', x: 4, y: 34, w: 70, h: 76, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
        ...dumbbell([39, 74], { deg: 90 }),
        { k: 'rect', x: 24, y: 64, w: 12, h: 10, rx: 4, c: 'body' },
        { k: 'rect', x: 42, y: 64, w: 12, h: 10, rx: 4, c: 'body' },
        { k: 'text', at: [39, 46], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
        { k: 'text', at: [39, 104], s: 'cup the top', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
      ],
    },
    start: {
      pose: start,
      say: 'Sit down between your heels over 2 s. Keep the bell on your chest.',
      cues: [{ word: 'Chest\nup', part: 'chest', at: [146, 72] }, { word: 'Heels\ndown', part: 'heel', at: [150, 150] }],
      arrows: [{ a: [40, 56], b: [40, 104], label: 'down\n2 s', at: [50, 72] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 132, y: 140 },
      cues: [
        { word: 'Elbows\ninside knees', part: 'elbow', at: [112, 50] },
        { word: 'Heels\ndown', part: 'heel', at: [150, 156] },
        { word: 'Hips\nback', part: 'hips', at: [8, 100] },
      ],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Push the\nwhole foot', part: 'foot', at: [134, 150] }, { word: 'Chest\nup', part: 'chest', at: [146, 64] }],
      arrows: [{ a: [40, 110], b: [40, 60], label: 'up\n1 s', at: [50, 80] }],
    },
    mistake: {
      pose: pose([84, 132], 46, [134, 128], { upper: 68, head: -30 }),
    },
  },
};

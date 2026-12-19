/**
 * Goblet squat: one dumbbell held upright against the chest, both palms
 * cupped under its top plate (the SelectTech dial fully clicked in first),
 * squatting down between the heels. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, blend, add } from '../figure.js';
import { kneeInset, cupInset } from '../figure-legs.js';

const FEET = { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) };
const pose = (hip, lean, wrist, more = {}) => ({ hip, lean, head: 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, -1]), 1) } });

const start = pose([102, 98], 1, [117, 58]);
// the goblet squat's point: an upright chest, elbows between the knees
const bottom = pose([84, 141], 18, [118, 92], { head: -10 });
// held upright, both palms cupped under the top plate (dial fully clicked in so the
// plates are locked): the hands sit just under the bell's top head
const bell = (w, faint) => dumbbell(add(w, [2, 11]), { deg: 90, faint });

export default {
  id: 'goblet-squat',
  short: 'Goblet squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'Dial fully clicked in. Bell upright on your chest, palms cupped under the top plate. Feet a bit wider than shoulders, toes out.',
  depth: 'as deep as you can with heels down and back flat (aim for thighs level), knees following your toes',
  up: 'push through your whole foot and stand tall, the bell still on your chest.',
  mistake: { fault: 'Chest drops, back rounds', fix: 'chest up, elbows down; drops? go lighter', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: bell(j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: start,
      cues: [{ word: 'Palms under\ntop plate', part: 'hands', at: [140, 100] }, { word: 'Toes turned\nout a little', part: 'foot', at: [116, 146] }],
      // front view of the grip: the bell upright, both palms cupped under its top plate
      extra: () => cupInset(4, 34),
    },
    start: {
      pose: start,
      say: 'Big breath, brace your belly, then sit down between your heels over 2 s. Bell stays on your chest.',
      cues: [{ word: 'Big breath,\nbrace', part: 'chest', at: [124, 92] }, { word: 'Heels\ndown', part: 'heel', at: [150, 150] }],
      arrows: [{ a: [40, 56], b: [40, 104], label: 'down\n2 s', at: [50, 72] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 132, y: 140 },
      cues: [
        { word: 'Elbows\ninside knees', part: 'elbow', at: [112, 50] },
        { word: 'Heels\ndown', part: 'heel', at: [150, 156] },
        { word: 'Chest\nup', part: 'chest', at: [142, 96] },
      ],
      // from the front: knees out over the toes, not caving in
      extra: () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: 'knees follow toes' }),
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

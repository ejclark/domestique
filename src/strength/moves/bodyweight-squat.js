/**
 * Bodyweight squat: feet about shoulder width, arms out in front for
 * balance, sit down with the weight over the middle of the foot. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg, arm, blend, add } from '../figure.js';
import { ghostPose, kneeInset } from '../figure-legs.js';

const FEET = { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) };
const pose = (hip, lean, wrist, more = {}) => ({ hip, lean, head: 0, legs: FEET, ...more, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-1, -1]), 1) } });

const start = pose([102, 97.3], 2, [157.6, 58.7]);
const bottom = pose([84, 142.4], 35, [165.5, 109], { head: -22 });

export default {
  id: 'bodyweight-squat',
  short: 'Squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  grip: 'Arms straight out in front of you.',
  setup: 'Feet about shoulder width apart, toes turned out a little. Reach your arms out in front for balance.',
  depth: 'as deep as you can with heels down and back flat (aim for thighs level), knees following your toes',
  up: 'push through your whole foot and stand tall.',
  mistake: { fault: 'Heels come up', fix: 'weight mid-foot; heels lift? go shallower', parts: ['heel'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards: {
    setup: {
      pose: start,
      cues: [{ word: 'Arms out\nfor balance', part: 'hands', at: [118, 96] }, { word: 'Toes turned\nout a little', part: 'foot', at: [116, 146] }],
    },
    start: {
      pose: start,
      say: 'Big breath, brace your belly, then sit down over 2 s, whole foot on the floor, chest up.',
      cues: [{ word: 'Big breath,\nbrace', part: 'chest', at: [124, 100] }, { word: 'Heels\ndown', part: 'heel', at: [150, 150] }],
      arrows: [{ a: [40, 56], b: [40, 104], label: 'down\n2 s', at: [50, 72] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 132, y: 140 },
      cues: [{ word: 'Knees follow\nyour toes', part: 'knee', at: [100, 52] }, { word: 'Heels\ndown', part: 'heel', at: [150, 156] }],
      // from the front: knees out over the toes, not caving in
      extra: () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: 'knees follow toes' }),
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Push the\nwhole foot', part: 'foot', at: [134, 150] }, { word: 'Stand\ntall', part: 'chest', at: [140, 110] }],
      arrows: [{ a: [40, 110], b: [40, 60], label: 'up\n1 s', at: [50, 80] }],
    },
    mistake: {
      behind: () => ghostPose(bottom),
      pose: { ...pose([92, 140], 18, [158, 113.4], { head: -14 }), legs: { near: leg([112, 168], 40, -1), far: leg([108, 168], 40, -1) } },
    },
  },
};

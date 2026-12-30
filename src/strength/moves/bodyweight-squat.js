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
    },
    start: {
      pose: start,
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 132, y: 140 },
      // from the front: knees out over the toes, not caving in
      extra: () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: 'knees follow toes' }),
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
    },
    mistake: {
      behind: () => ghostPose(bottom),
      pose: { ...pose([92, 140], 18, [158, 113.4], { head: -14 }), legs: { near: leg([112, 168], 40, -1), far: leg([108, 168], 40, -1) } },
    },
  },
};

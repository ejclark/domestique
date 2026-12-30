/**
 * Glute bridge, bodyweight: on your back on the floor, knees bent, feet
 * flat, hips drive up until knees, hips and shoulders line up. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { leg, arm, blend, add, sub, mul } from '../figure.js';
import { ghostPose } from '../figure-legs.js';

const FEET = { near: leg([128, 177], 0, -1), far: leg([124, 177], 0, -1) };
const ARMS = { near: arm([100, 176], -1), far: arm([99.5, 175.5], -1) };
const lie = (hip, lean, more = {}) => ({ hip, lean, head: 18, legs: FEET, arms: ARMS, ...more });

const top = lie([92, 154], -109.5);
const low = lie([94.7, 169], -91.2, { head: 3 });

export default {
  id: 'glute-bridge',
  short: 'Glute bridge',
  starts: 'bottom',
  muscles: ['glutes'],
  tempo: { down: 2, up: 1 },
  depth: 'knees, hips and shoulders in one line, not arched past it',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, squeeze your glutes.',
  mistake: { fault: 'Pushing through the toes', fix: 'heels down; toes push? feet closer', parts: ['heel'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards: {
    setup: {
      pose: low,
    },
    start: {
      pose: low,
    },
    top: {
      pose: top,
      depthAt: { x0: 80, x1: 106, y: 146 },
      // knees, hips and shoulders on one line
      extra: (j) => [{ k: 'line', pts: [add(j.shoulder, mul(sub(j.near.knee, j.shoulder), -0.12)), add(j.shoulder, mul(sub(j.near.knee, j.shoulder), 1.1))], w: 2, c: 'cyan', dash: [5, 3] }],
    },
    down: {
      pose: blend(top, low, 0.45),
      ghost: 'top',
    },
    mistake: {
      behind: () => ghostPose(top),
      pose: lie([92, 152], -107, { legs: { near: leg([134, 169], 40, -1), far: leg([130, 169], 40, -1) } }),
    },
  },
};

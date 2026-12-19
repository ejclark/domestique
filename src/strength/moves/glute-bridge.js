/**
 * Glute bridge, bodyweight: on your back on the floor, knees bent, feet
 * flat, hips drive up until knees, hips and shoulders line up. Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues, not
 * trial results (no source in sources.js covers form).
 */
import { leg, arm, blend } from '../figure.js';
import { ghostPose } from '../figure-legs.js';

const FEET = { near: leg([128, 177], 0, -1), far: leg([124, 177], 0, -1) };
const ARMS = { near: arm([99, 176], -1), far: arm([95, 176], -1) };
const lie = (hip, lean, more = {}) => ({ hip, lean, head: 18, legs: FEET, arms: ARMS, ...more });

const top = lie([92, 154], -109.5);
const low = lie([94.7, 169], -91.2, { head: 3 });

export default {
  id: 'glute-bridge',
  short: 'Glute bridge',
  muscles: ['glutes'],
  tempo: { down: 2, up: 1 },
  setup: 'Lie on your back, knees bent, feet flat about a hand\'s length from your glutes, arms on the floor by your sides.',
  depth: 'hips just off the floor',
  up: 'drive through your heels until knees, hips and shoulders line up. Squeeze your glutes.',
  mistake: { fault: 'Pushing through the toes', fix: 'heels down, drive through heels', parts: ['heel'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards: {
    setup: {
      pose: low,
      cues: [{ word: 'Feet flat,\nnear glutes', part: 'foot', at: [128, 110] }, { word: 'Arms on\nthe floor', part: 'hands', at: [40, 120] }],
    },
    start: {
      pose: top,
      say: 'Lower your hips over 2 s until they almost touch the floor.',
      cues: [{ word: 'Ribs\ndown', part: 'chest', at: [30, 96] }, { word: 'Heels\ndown', part: 'heel', at: [156, 140] }],
      arrows: [{ a: [150, 70], b: [150, 116], label: 'down\n2 s', at: [156, 84] }],
    },
    bottom: {
      pose: low,
      depthAt: { x0: 76, x1: 112, y: 182 },
      cues: [{ word: 'Hips just\noff the floor', part: 'hips', at: [70, 110] }, { word: 'Heels\ndown', part: 'heel', at: [156, 140] }],
    },
    up: {
      pose: blend(top, low, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze\nglutes', part: 'glutes', at: [64, 106] }, { word: 'Drive\nheels', part: 'heel', at: [156, 140] }],
      arrows: [{ a: [150, 118], b: [150, 72], label: 'up\n1 s', at: [156, 88] }],
    },
    mistake: {
      behind: () => ghostPose(top),
      pose: lie([92, 152], -107, { legs: { near: leg([134, 169], 40, -1), far: leg([130, 169], 40, -1) } }),
    },
  },
};

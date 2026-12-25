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
  setup: 'Lie on your back, knees bent, feet flat about a hand\'s length from your glutes, arms on the floor by your sides.',
  depth: 'knees, hips and shoulders in one line, not arched past it',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, squeeze your glutes.',
  down: 'lower your hips until they almost touch the floor.',
  mistake: { fault: 'Pushing through the toes', fix: 'heels down; toes push? feet closer', parts: ['heel'] },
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
      pose: low,
      say: 'Hips just off the floor, heels dug in, arms flat by your sides.',
      cues: [{ word: 'Hips just\noff the floor', part: 'hips', at: [70, 110] }, { word: 'Heels\ndown', part: 'heel', at: [156, 140] }],
    },
    top: {
      pose: top,
      depthAt: { x0: 80, x1: 106, y: 146 },
      // knees, hips and shoulders on one line
      extra: (j) => [{ k: 'line', pts: [add(j.shoulder, mul(sub(j.near.knee, j.shoulder), -0.12)), add(j.shoulder, mul(sub(j.near.knee, j.shoulder), 1.1))], w: 2, c: 'cyan', dash: [5, 3] }],
      cues: [{ word: 'Ribs down,\ndon\'t arch', part: 'chest', at: [10, 92] }, { word: 'Squeeze\nglutes', part: 'glutes', at: [72, 60] }, { word: 'Heels\ndown', part: 'heel', at: [156, 140] }],
      arrows: [{ a: [150, 118], b: [150, 72], label: 'up\n1 s', at: [194, 88], anchor: 'end' }],
    },
    down: {
      pose: blend(top, low, 0.45),
      ghost: 'top',
      cues: [{ word: 'Slow,\nunder control', part: 'hips', at: [56, 96] }, { word: 'Heels\ndown', part: 'heel', at: [156, 140] }],
      arrows: [{ a: [150, 70], b: [150, 116], label: 'down\n2 s', at: [194, 84], anchor: 'end' }],
    },
    mistake: {
      behind: () => ghostPose(top),
      pose: lie([92, 152], -107, { legs: { near: leg([134, 169], 40, -1), far: leg([130, 169], 40, -1) } }),
    },
  },
};

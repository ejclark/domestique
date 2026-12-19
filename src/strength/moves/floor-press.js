/**
 * Dumbbell floor press: lying on the floor, knees bent and feet flat; the
 * floor stops the elbows, so the upper arms rest on it at the bottom. Move
 * file format: docs/strength-moves.md. Cues are standard coaching cues,
 * not trial results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, blend, add, FLOOR } from '../figure.js';
import { lyingFloor } from '../figure-presses.js';

const DEPTH = [5, -2];
const lying = (near, bend = -1) => {
  const p = lyingFloor(near, add(near, DEPTH));
  return { ...p, arms: { near: arm(near, bend), far: arm(add(near, DEPTH), bend) } };
};
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const start = lying([118, 119]);
const bottom = lying([91, 148.5]);
// impact marks under the elbow: the bounce
const bounce = (j) => [-1, 0, 1].map((s) => ({ k: 'line', pts: [add(j.near.elbow, [s * 7, 9]), add(j.near.elbow, [s * 12, 15])], w: 2.5, c: 'amber' }))
  .map((p) => ({ ...p, pts: p.pts.map(([x, y]) => [x, Math.min(y, FLOOR + 6)]) }));

export default {
  id: 'floor-press',
  short: 'Floor press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the floor, knees bent, dumbbells standing on your thighs. Lie back with them tucked at your chest, then press them up.',
  depth: 'upper arms rest on the floor; pause a beat there',
  up: 'press up until the dumbbells are over your shoulders, wrists straight.',
  finish: 'Lower them to your chest, then roll up to sitting with them on your thighs.',
  mistake: { fault: 'Elbows bounce off floor', fix: 'touch lightly, pause, press', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : pair(j)),
  cards: {
    setup: {
      // sitting on the floor, dumbbells standing on the thighs
      pose: {
        face: -1, hip: [70, 169.5], lean: 28, head: -10,
        legs: { near: leg([16, 177], 0, 1), far: leg([22, 177], 0, 1) },
        arms: { near: arm([52, 136], 1), far: arm([57, 133], 1) },
      },
      cues: [{ word: 'Dumbbells\non thighs', part: 'hands', at: [6, 70] }, { word: 'Knees\nbent', part: 'knee', at: [6, 112] }],
      arrows: [{ a: [112, 92], b: [156, 150], bow: -20, label: 'lie\nback', at: [160, 100] }],
    },
    start: {
      pose: start,
      say: 'Lower over 2 s, elbows about 45° from your body.',
      cues: [{ word: 'Over your\nshoulders', part: 'hands', at: [118, 48] }, { word: 'Feet\nflat', part: 'foot', at: [6, 104] }],
      arrows: [{ a: [152, 100], b: [152, 146], label: 'down\n2 s', at: [160, 116] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 72, x1: 112, y: 148.5 },
      cues: [{ word: 'Upper arm\non the floor', part: 'elbow', at: [110, 80] }, { word: 'Wrist over\nelbow', part: 'hands', at: [28, 56] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Wrists\nstraight', part: 'hands', at: [118, 56] }, { word: 'Feet\nflat', part: 'foot', at: [6, 104] }],
      arrows: [{ a: [152, 148], b: [152, 102], label: 'up\n1 s', at: [160, 120] }],
    },
    mistake: {
      pose: bottom,
      extra: (j) => bounce(j),
    },
  },
};

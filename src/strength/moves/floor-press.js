/**
 * Dumbbell floor press: lying on the floor, knees bent and feet flat; the
 * floor stops the elbows, so the upper arms rest on it at the bottom. Move
 * file format: docs/strength-moves.md. Cues are standard coaching cues,
 * not trial results (no source in sources.js covers form).
 *
 * Set up in two steps: sit with the dumbbells on the thighs, then lie
 * back with them on the chest.
 */
import { dumbbell, leg, arm, blend, add, FLOOR } from '../figure.js';
import { lyingFloor, overShoulder } from '../figure-presses.js';

const DEPTH = [5, -2];
const lying = (near, bend = -1) => {
  const p = lyingFloor(near, add(near, DEPTH));
  return { ...p, arms: { near: arm(near, bend), far: arm(add(near, DEPTH), bend) } };
};
const pair = (j) => ({
  near: dumbbell(j.near.wrist, { deg: -28, scale: 0.8 }),
  far: dumbbell(j.far.wrist, { deg: -28, scale: 0.8, faint: true }),
});
const top = overShoulder(lying([0, 0]));
const start = { ...lying(top), arms: { near: arm(top, -1), far: arm(add(top, [4, 0]), -1) } };
const bottom = lying([91, 148.5]);
const onChest = lying([100, 140]);
// sitting on the floor, dumbbells standing on the thighs
const sitting = {
  face: -1, hip: [70, 169.5], lean: 28, head: -10,
  legs: { near: leg([24, 177], 180, 1), far: leg([30, 177], 180, 1) },
  arms: { near: arm([52, 136], 1), far: arm([57, 133], 1) },
};
// impact marks under the elbow: the bounce
const bounce = (j) => [-1, 0, 1].map((s) => ({ k: 'line', pts: [add(j.near.elbow, [s * 7, 9]), add(j.near.elbow, [s * 12, 15])], w: 2.5, c: 'amber' }))
  .map((p) => ({ ...p, pts: p.pts.map(([x, y]) => [x, Math.min(y, FLOOR + 6)]) }));

export default {
  id: 'floor-press',
  bail: 'press',
  short: 'Floor press',
  muscles: ['chest'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the floor, knees bent, dumbbells standing on your thighs. Lie back with them tucked at your chest, then press them up.',
  depth: 'upper arms rest on the floor; pause a beat there',
  up: 'press up to straight arms, the dumbbells over your shoulders.',
  finish: 'Lower them to your chest, then roll up to sitting with them on your thighs. Not stuck? Never drop them: it breaks the dials.',
  mistake: { fault: 'Elbows bounce off floor', fix: 'touch lightly, pause, press', parts: ['elbow'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(j.near.wrist, { deg: 90 }), far: dumbbell(j.far.wrist, { deg: 90, faint: true }) }
    : pair(j)),
  cards: {
    setup: {
      pose: sitting,
      frames: [
        { pose: sitting, say: 'Sit, dumbbells on thighs' },
        { pose: onChest, say: 'Lie back with them on chest' },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight over your shoulders, feet flat. Lower over 2 s, elbows about 45° from your body.',
      cues: [{ word: 'Straight arms,\nover shoulders', part: 'hands', at: [6, 50] }, { word: 'Feet\nflat', part: 'foot', at: [6, 104] }],
      arrows: [{ a: [152, 100], b: [152, 146], label: 'down\n2 s', at: [160, 116] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 72, x1: 112, y: 148.5 },
      inset: { above: 45, wrong: 90, at: [124, 34], label: 'elbows ~45°' },
      cues: [{ word: 'Upper arm\non the floor', part: 'elbow', at: [6, 92] }, { word: 'Wrist over\nelbow', part: 'hands', at: [6, 50] }],
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Press to\nstraight arms', part: 'hands', at: [6, 50] }, { word: 'Feet\nflat', part: 'foot', at: [6, 104] }],
      arrows: [{ a: [152, 148], b: [152, 102], label: 'up\n1 s', at: [160, 120] }],
    },
    finish: {
      pose: onChest,
      title: 'Finish safely',
      cues: [{ word: 'Dumbbells\nto chest', part: 'hands', at: [6, 50] }, { word: 'Knees\nbent', part: 'knee', at: [6, 104] }],
      arrows: [{ a: [150, 140], b: [100, 92], bow: 14, label: 'roll up\nto sit', at: [128, 70] }],
    },
    mistake: {
      pose: bottom,
      extra: (j) => bounce(j),
    },
  },
};

/**
 * EZ-bar skull crusher (lying triceps extension) on a flat bench: upper
 * arms stay still and point up, the elbows bend so the bar comes down to
 * just above the forehead. Move file format: docs/strength-moves.md. Cues
 * are standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { bench, leg, arm, add, ezEnd, ezFront } from '../figure.js';
import { triceps, lime } from '../figure-presses.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near, more = {}) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(add(near, [3, -2]), -1) }, ...more });
const start = lying([131, 75]);
const bottom = lying([153, 106]);
// front view of the grip: hands on the inner angles of the bar
const grip = () => {
  const p = ezFront(157, 68, 68, { hands: false });
  for (const s of [-1, 1]) p.push({ k: 'rect', x: 157 + s * 34 * 0.12 - 5, y: 62, w: 10, h: 12, rx: 4, c: 'body' });
  return [{ k: 'rect', x: 118, y: 34, w: 78, h: 62, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, ...p,
    { k: 'text', at: [157, 48], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
    { k: 'text', at: [157, 91], s: 'inner angles', size: 9, c: 'cyan', anchor: 'middle', weight: 800 }];
};

export default {
  id: 'skull-crusher',
  short: 'Skull crusher',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit on the end, bar on your thighs, hands on the inner angles. Lie back and press the bar up over your shoulders.',
  depth: 'bar just past your forehead, elbows still pointing up',
  up: 'straighten your elbows only; the upper arms stay still.',
  finish: 'Bring the bar down to your chest, then sit up with it on your thighs.',
  mistake: { fault: 'Elbows drift toward feet', fix: 'upper arms stay still', parts: ['elbow'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: ezEnd(j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: {
        face: -1, hip: [76, 130], lean: 10, head: 0,
        legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
        arms: { near: arm([48, 116], 1), far: arm([52, 112], 1) },
      },
      cues: [{ word: 'Bar on\nthighs', part: 'hands', at: [6, 60] }, { word: 'Feet\nflat', part: 'foot', at: [6, 150] }],
      extra: () => grip(),
      arrows: [{ a: [104, 104], b: [150, 128], bow: -10, label: 'lie\nback', at: [160, 112] }],
    },
    start: {
      pose: start,
      say: 'Bend only the elbows; lower the bar over 2 s.',
      cues: [{ word: 'Arms over\nshoulders', part: 'hands', at: [40, 56] }, { word: 'Feet\nflat', part: 'foot', at: [56, 164] }],
      arrows: [{ a: [150, 64], b: [176, 100], bow: -10, label: 'down\n2 s', at: [154, 46] }],
      extra: lime(triceps),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 134, x1: 180, y: 106 },
      cues: [{ word: 'Elbows\npoint up', part: 'elbow', at: [40, 60] }, { word: 'Upper arms\nstill', part: 'shoulder', at: [96, 164] }],
      extra: lime(triceps),
    },
    up: {
      // halfway up: the elbow stays where it was, only the forearm turns
      pose: lying([150, 87]),
      ghost: 'bottom',
      cues: [{ word: 'Only the\nelbows move', part: 'elbow', at: [30, 56] }, { word: 'Feet\nflat', part: 'foot', at: [56, 164] }],
      arrows: [{ a: [178, 102], b: [154, 66], bow: 10, label: 'up\n1 s', at: [160, 46] }],
      extra: lime(triceps),
    },
    mistake: {
      // the upper arms swing toward the hips: a press, not a triceps lift
      pose: lying([118, 82]),
      ghost: 'bottom',
    },
  },
};

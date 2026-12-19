/**
 * Push-up: hands on the floor under the shoulders, on the toes, the body
 * one straight line from head to heels; lower the chest to a fist above
 * the floor. The line pivots at the toes. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, blend, add, mul, rad, ghost } from '../figure.js';

const ANKLE = [12, 164];
const HANDS = [132, 176];
const FEET = { near: leg(ANKLE, 76, -1), far: leg(add(ANKLE, [4, 0]), 76, -1) }; // on the toes, heels up
/** A straight body from the ankle at angle deg from vertical; hip 79 units along. */
const plank = (deg, more = {}) => {
  const d = [Math.sin(rad(deg)), -Math.cos(rad(deg))];
  return { hip: add(ANKLE, mul(d, 79)), lean: deg, head: -4, legs: FEET, arms: { near: arm(HANDS, 1), far: arm(add(HANDS, [4, -2]), 1) }, ...more };
};

const top = plank(70.7);
/** Set-up step 1: on all fours, knees under the hips, hands under the shoulders. */
const fours = { hip: [80, 134], lean: 75, head: -4, legs: { near: leg([40, 176], 180, -1), far: leg([44, 176], 180, -1) }, arms: { near: arm([128, 176], 1), far: arm([132, 174], 1) } };
const low = plank(85.3);

export default {
  id: 'push-up',
  short: 'Push-up',
  muscles: ['chest', 'triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'On all fours, hands a bit wider than your shoulders. Step back onto your toes, body in one line. Too hard? Do them on your knees.',
  depth: 'chest about a fist above the floor, body still straight',
  up: 'push the floor away until your arms are straight. Hips rise with your chest.',
  mistake: { fault: 'Hips sag to the floor', fix: 'glutes tight; hips sag? drop to knees', parts: ['hips'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: () => ({ near: [], far: [] }),
  cards: {
    setup: {
      frames: [
        { pose: fours, say: 'Hands under shoulders, knees down' },
        { pose: top, say: 'Step back onto toes, one line' },
      ],
    },
    start: {
      pose: top,
      say: 'Lower over 2 s, elbows angled back about 45° toward your hips, not straight out to the sides.',
      cues: [{ word: 'Body\nstraight', part: 'hips', at: [8, 72] }, { word: 'Arms\nstraight', part: 'elbow', at: [150, 62] }],
      arrows: [{ a: [186, 90], b: [186, 134], label: 'down\n2 s', at: [196, 152], anchor: 'end' }],
    },
    bottom: {
      pose: low,
      depthAt: { x0: 110, x1: 160, y: 170 },
      cues: [
        { word: 'Hips stay\nin line', part: 'hips', at: [8, 100] },
        { word: 'Elbows\nback', part: 'elbow', at: [44, 52] },
      ],
      inset: { above: 45, wrong: 90, at: [124, 36], label: 'elbows ~45°' },
    },
    up: {
      pose: blend(top, low, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Push the\nfloor away', part: 'hands', at: [140, 62] }, { word: 'Rise in\none piece', part: 'hips', at: [8, 86] }],
      arrows: [{ a: [186, 134], b: [186, 90], label: 'up\n1 s', at: [196, 152], anchor: 'end' }],
    },
    mistake: {
      // the hips drop below the line; ghost: the straight line
      behind: () => ghost([{ k: 'line', pts: [ANKLE, add(ANKLE, mul([Math.sin(rad(70.7)), -Math.cos(rad(70.7))], 127))], w: 4, c: 'ghost', dash: [5, 4] }]),
      pose: { ...top, hip: [86, 160], lean: 41, upper: 59 },
    },
  },
};

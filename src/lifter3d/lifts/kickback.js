/** One-arm kickback: left knee and hand on the flat bench, the right upper arm held level by the ribs; only the forearm swings, back and up until the arm is straight. */
import { legTo, flat, reachTo, openHand, spin, limb, swung } from './kit.js';
import { facing, planted } from '../rig.js';
import { mix, clamp } from '../maths.js';

// Built facing -x and turned round at the end, so the working right arm is near a camera at +z. The stance is the one-arm row's (row.js).
const MID = -0.17, LEAN = -78, HIPS = [-0.06, 0.921, MID];
export default {
  id: 'kickback', starts: 'bottom', faces: 'head', near: 'R', still: ['feet', 'hips'],
  beat: { down: 1.9, turn: 0.25, up: 1.15, top: 0.55 },
  bench: { incline: 0, seat: 0 }, kg: 2, gear: [{ kind: 'bell', hand: 'R', lb: 10, r: 0.048 }], muscles: ['triceps'], lights: 'R',
  wrong: 'His elbow drops away from his ribs.',
  /** The forearm's own weight arm: most when the arm is straight back. */
  work: (s) => { const j = s.joints.R; return clamp(Math.hypot(j.wrist[0] - j.elbow[0], j.wrist[2] - j.elbow[2]) / 0.262); },
  pose(k, { push, wrong = 0 }) {
    // the upper arm gives a degree or two as the weight swings, and settles level
    const upper = -87 - 1.5 * k + 1.5 * push + 42 * wrong, fore = mix(5, -81, k) + 40 * wrong * k, out = 14 + 9 * wrong;
    const chest = facing(LEAN + 0.8 * push, { twist: mix(-0.6, -1.4, k) });
    return spin({
      hips: HIPS, pelvis: facing(LEAN - 2, { twist: -0.4 }), chest, head: facing(LEAN + 6),
      blades: { back: 0, up: 0 },
      arms: {
        R: { ...limb(swung('R', upper, out), swung('R', fore, mix(5, 7, k) + 9 * wrong + 7 * Math.sin(Math.PI * k) ** 1.5), { handle: swung('R', fore - 90, 0).map((v, i) => v + swung('R', 0, 90)[i] * mix(0.05, 0.22, k)), cock: 5 }), blade: { back: 9 + 3 * k, up: -3 } },
        L: { ...reachTo([-0.63, 0.476, MID + 0.19], [0.6, 0, 0.5], openHand([-1, 0.03, -0.12], [0.04, -1, -0.11], -0.09)), blade: { back: -4, up: 2 } },
      },
      legs: {
        L: { ankle: [0.37, 0.457, MID + 0.1], pole: [-1, -0.2, 0], foot: planted('L', 0, 145) },
        R: legTo('R', flat('R', 0.225, 0.36, 16)),
      },
    }, 180);
  },
  sourced: [
    'upper arm along the ribs and still, forearm hanging at the start, arm straight at the end (ace-kickback, peloton-kickback, mayo-kickback)',
    'back flat, body still, palm in (ace-kickback, peloton-kickback)',
  ],
  ours: [
    'upper arm within six degrees of level, a short stop with the arm straight, where it is hardest',
    'the weight swings a hand wider in the middle so it passes outside the thigh',
    'a thumb that starts ahead ends pointing at the floor: the palm keeps facing him',
  ],
};

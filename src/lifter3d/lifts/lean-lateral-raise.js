/** Lean-away lateral raise: the right hand holds a door frame, the body is one tilted line away from it, the left arm goes out till it is square with the body. */
import { raised } from './family-arms.js';
import { legTo, flat, reachTo, openHand } from './kit.js';
import { facing } from '../rig.js';
import { mix, clamp } from '../maths.js';
import { fingers } from './hands.js';

const FRAME = { x: -0.02, z: -0.452 }, LEAN = 17;
export default {
  id: 'lean-lateral-raise', starts: 'bottom', near: 'L', sideways: true, still: ['feet', 'hips'],
  beat: { down: 2.2, turn: 0.2, up: 1.25, top: 0.25 },
  bench: null, kg: 4, gear: [{ kind: 'bell', hand: 'L', lb: 10, r: 0.048 }, { kind: 'frame', ...FRAME }], muscles: ['shoulders'], lights: 'L',
  /** How far out from the shoulder the hand is: the weight's own lever. */
  work: (s) => { const j = s.joints.L; return clamp(Math.hypot(j.wrist[0] - j.shoulder[0], j.wrist[2] - j.shoulder[2]) / 0.5); },
  wrong: 'His arm goes past shoulder height.',
  pose(k, { push, wrong = 0 }) {
    const up = mix(6, 74 + 33 * wrong, k), lean = LEAN - 0.8 * push * k; // he gives a hair back toward the frame as the weight pulls him out
    const left = raised('L', { up, ahead: mix(18, 16, k), bend: 14, droop: mix(20, 42, k) + 6 * push * k, thumb: mix(0, 7, k) }, { blade: { back: mix(3, 1, k), up: mix(-5, 5, Math.max((up - 22) / 52, 0) ** 1.2) }, even: 0.75 * (1 - k) });
    const right = { ...reachTo([FRAME.x - 0.034, 1.345, FRAME.z + 0.04], [0.8, 0.5, 0], openHand([0.02, 0.06, -1], [1, 0, 0.02], 0.2)), blade: { back: -4, up: -2 } };
    const legs = { L: legTo('L', { ...flat('L', 0, 0, 10) }, { apart: 0.1 }), R: legTo('R', flat('R', 0, 0.115, 6), { apart: 0.02 }) };
    return { hips: [0.005, 0.894, 0.185], pelvis: facing(-1, { roll: 12 }), chest: facing(1 + 0.6 * push, { roll: lean }), head: facing(1, { roll: lean - 7 }), legs, arms: { L: left, R: right } };
  },
  /** The holding hand hooks round the far side of the frame. */
  hands: (rig, solved) => fingers(rig, solved, 'R', { bend: [62, 34, 12], near: 0.9, thumb: 0.1 }),
  camera: { side: [-0.55, 0.12, 1], three: [-0.9, 0.25, 0.45] },
  sourced: [
    'the arm stops about square with the body, a little before the hand is level with the shoulder (kolber-impingement, scj-shoulder-mods, ace-lateral-raise)',
    'the small elbow bend stays the same, the body a still plank, neck long (coratella-raises, ace-lateral-raise, lifetime-raise, hk-band-raise)',
  ],
  ours: [
    'he leans about 15 degrees on a long arm, feet a short step from the frame; the outside knee is softer, because the hip on that side is lower',
    'the head comes half way back to upright',
    'the sheet\'s lean is to the side, so it is read that way (sideways)',
  ],
};

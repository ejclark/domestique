/** One-leg calf raise off the edge of a plate: only the ankle moves, the whole straight body goes up and down on it. */
import { limb, swung, way } from './kit.js';
import { facing, planted } from '../rig.js';
import { mix, clamp, add } from '../maths.js';
import { PLATE, plateAt, calfLeg, onWall, palmsOnWall } from './family-core.js';

const WALL = -0.54, OUT = 0.03, HIP = -0.021; // the wall; the standing foot, out from the middle line; the hip joint, behind the ball of the foot
export default {
  id: 'calf-raise', starts: 'bottom', stands: true, ground: PLATE.top, near: 'L', lights: 'L', still: [],
  beat: { down: 2.2, turn: 0.3, up: 1.2, top: 0.6 },
  bench: null, kg: 9, muscles: ['calves'],
  gear: [{ kind: 'bell', hand: 'L' }, { kind: 'plate', at: plateAt(0.03) }, { kind: 'wall', x: WALL }, { kind: 'toes', height: PLATE.top }],
  work: (s, k) => clamp(0.45 + 0.55 * k),
  wrong: 'His knee bends to push him up.',
  pose(k, { push, breath, wrong = 0 }) {
    // he leans a touch into the toes at the bottom and comes tall as he rises; the ribs give to the push and fill again while he waits
    const out = 1 - breath, pelvis = facing(mix(-3.6, -2.2, k), { roll: mix(2.6, 0.8, k) }), chest = facing(mix(-3.9, -2, k) + 1.2 * push - 1.6 * out, { twist: 2 * push });
    const { leg, hips } = calfLeg('L', k, pelvis, { out: OUT, hipX: HIP, hipsZ: -0.01, knee: 8 + 34 * wrong });
    // the free foot tucked behind the working ankle, carried up with him and a little late
    const free = { ankle: add(hips, [0.19 + 0.012 * k, -0.63 + 0.014 * k - 0.012 * push, -0.035]), pole: way('R', 1, -0.15, 0.12), foot: planted('R', 4, 62 - 4 * k) };
    return { hips, pelvis, chest, head: facing(-2.5 * out - 1.5 * (1 - k)), blades: { back: 3 - 1.5 * out, up: -1 - 2 * out - 1.5 * push },
      legs: { L: leg, R: free },
      arms: { L: limb(swung('L', -1 - 1.8 * push, 11 - k), swung('L', 7 - 2.5 * push, 8 - k), { handle: [1, 0, 0] }), R: onWall('R', WALL, 1.42, 0.24) } };
  },
  hands: palmsOnWall('R'),
  camera: { three: [0.72, 0.28, 0.8], front: [1, 0.12, 0.0001] },
  sourced: [
    'the heel sinks below the ball of the foot: the stretched half built the most calf (calf-range-trial, ace-heel-raise)',
    'the plate is 34 mm high, so the heel stops just off the mat (plate-edge-maker, plate-edge-log)',
    'as high as he can at the top (ace-heel-raise, nsca-calf, aaos-calf)',
    'the knee keeps one small bend, 8 degrees; a bent knee lets the big calf muscle go slack (calf-standing-seated, nsca-calf)',
    'the body goes straight up, no rocking (nsca-calf, ace-calf-wall)',
  ],
  ours: [
    'the heel tips 8 degrees under level and 36 over it; his toes stay flat on the plate and the shoe bends at the ball',
    'his middle stays over the front of the foot, about 2 cm ahead of the ball, the whole way',
    'one palm flat on a wall 54 cm ahead of the ball of the foot, a little under shoulder height, fingers up, elbow soft; it stays put while he rises. The free foot is tucked behind the working ankle',
    'half a second at the top and a third at the bottom, so there is no bounce',
    'ribs, head and shoulders give 1 to 3 degrees as he pushes and breathes',
  ],
};

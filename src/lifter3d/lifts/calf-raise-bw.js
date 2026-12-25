/** Calf raise on both feet off the edge of a plate, no weight, fingertips of both hands on a wall. */
import { facing, mix, clamp, SIDES } from './kit.js';
import { PLATE, plateAt, calfLeg, onWall } from './family-core.js';

const WALL = -0.43, OUT = 0.07, HIP = 0.001; // the wall; each foot out from the middle line, close together on the round plate; the hip joints, behind the balls of the feet
export default {
  id: 'calf-raise-bw', starts: 'bottom', stands: true, ground: PLATE.top, still: [],
  beat: { down: 2.2, turn: 0.3, up: 1.1, top: 0.6 },
  bench: null, kg: 0, muscles: ['calves'],
  gear: [{ kind: 'plate', at: plateAt() }, { kind: 'wall', x: WALL }, { kind: 'toes', height: PLATE.top }],
  track: (s) => s.joints.hips,
  work: (s, k) => clamp(0.4 + 0.5 * k),
  pose(k, { push }) {
    const pelvis = facing(mix(-3.6, -2.4, k)), both = Object.fromEntries(SIDES.map((s) => [s, calfLeg(s, k, pelvis, { out: OUT, hipX: HIP, toes: 4 })]));
    return { hips: both.L.hips, pelvis, chest: facing(mix(-3.4, -2.4, k) + 0.8 * push), head: facing(-1), blades: { back: 1, up: 0 },
      legs: { L: both.L.leg, R: both.R.leg },
      arms: Object.fromEntries(SIDES.map((s) => [s, onWall(s, WALL, 1.34, 0.2, { tilt: 62 })])) };
  },
  camera: { three: [0.72, 0.28, 0.8], front: [1, 0.12, 0.0001] },
  sourced: [
    'the heels sink below the balls of the feet: the stretched half built the most calf (calf-range-trial, ace-heel-raise)',
    'as high as he can at the top (ace-heel-raise, nsca-calf, aaos-calf)',
    'the knees keep one small bend, 8 degrees (calf-standing-seated, nsca-calf); the body goes straight up (nsca-calf, ace-calf-wall)',
  ],
  ours: [
    'feet 14 cm apart, since the plate\'s edge curves away',
    'heels tip 8 degrees under level and 36 over it; the toes stay flat and the shoes bend at the ball',
    'fingertips of both hands on the wall at chest height, elbows down; the tips stay put while he rises',
  ],
};

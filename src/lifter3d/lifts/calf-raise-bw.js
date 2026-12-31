/** Calf raise on both feet off the edge of a plate, no weight, both palms on a wall. */
import { facing, SIDES } from '../rig.js';
import { mix, clamp } from '../maths.js';
import { PLATE, plateAt, calfLeg, onWall, palmsOnWall } from './family-core.js';

const WALL = -0.55, OUT = 0.07, HIP = -0.018; // the wall; each foot out from the middle line, close together on the round plate; the hip joints, behind the balls of the feet
export default {
  id: 'calf-raise-bw', starts: 'bottom', stands: true, ground: PLATE.top, still: [],
  beat: { down: 2.2, turn: 0.3, up: 1.1, top: 0.6 },
  bench: null, kg: 0, muscles: ['calves'],
  gear: [{ kind: 'plate', at: plateAt() }, { kind: 'wall', x: WALL }, { kind: 'toes', height: PLATE.top }],
  track: (s) => s.joints.hips,
  work: (s, k) => clamp(0.4 + 0.5 * k),
  wrong: 'His knees bend to push him up.',
  pose(k, { push, breath, wrong = 0 }) {
    const out = 1 - breath, pelvis = facing(mix(-3.6, -2.2, k)), both = Object.fromEntries(SIDES.map((s) => [s, calfLeg(s, k, pelvis, { out: OUT, hipX: HIP, toes: 4, knee: 8 + 34 * wrong })]));
    return { hips: both.L.hips, pelvis, chest: facing(mix(-3.8, -1.8, k) + 1.2 * push - 1.6 * out), head: facing(-2.5 * out - 1.5 * (1 - k)), blades: { back: 1 - 1.5 * out, up: -2 * out - push },
      legs: { L: both.L.leg, R: both.R.leg },
      arms: Object.fromEntries(SIDES.map((s) => [s, onWall(s, WALL, s === 'L' ? 1.42 : 1.435, 0.225)])) };
  },
  hands: palmsOnWall('L', 'R'),
  camera: { three: [0.72, 0.28, 0.8], front: [1, 0.12, 0.0001] },
  sourced: [
    'the heels sink below the balls of the feet: the stretched half built the most calf (calf-range-trial, ace-heel-raise)',
    'as high as he can at the top (ace-heel-raise, nsca-calf, aaos-calf)',
    'the knees keep one small bend, 8 degrees (calf-standing-seated, nsca-calf); the body goes straight up (nsca-calf, ace-calf-wall)',
  ],
  ours: [
    'feet 14 cm apart, since the plate\'s edge curves away',
    'heels tip 8 degrees under level and 36 over it; the toes stay flat and the shoes bend at the ball',
    'both palms flat on the wall a little under shoulder height, fingers up, elbows down and soft; the palms stay put while he rises',
    'ribs, head and shoulders give 1 to 3 degrees as he pushes and breathes',
  ],
};

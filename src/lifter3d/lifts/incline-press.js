/** Incline dumbbell press: back pad at 30 degrees, the weight goes straight up over the shoulders. */
import { SIDES, facing } from '../rig.js';
import { pressing, footing, leaning, pinned, breath, levered } from './family-presses.js';
import { mix } from '../maths.js';

const SET = { incline: 30, seat: 10 }, LEAN = 60;
const PRESS = { open: 50, dip: 7, turn: 9, lean: LEAN };
export default {
  id: 'incline-press', starts: 'top', still: ['feet', 'hips'],
  camera: { three: [-0.5, 0.3, 0.84] },
  beat: { down: 2.1, turn: 0.12, up: 1.35, top: 0.5 },
  bench: SET, kg: 14, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['chest'],
  rest: leaning(SET, 0.007),
  work: (s) => levered(s),
  cameraWrong: { front: [-1, 0.55, 0.0001] }, // where wide elbows show
  wrong: 'His elbows go straight out to the sides, a T.',
  pose(k, { push, wrong = 0 }) {
    const b = breath(k, push);
    return {
      hips: [-0.08, 0.53, 0], pelvis: facing(LEAN - 5), chest: facing(LEAN + 1.5 - b), head: facing(LEAN + 12.5), blades: pinned(k),
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, k, { ...PRESS, open: mix(PRESS.open, 88, wrong) })])), legs: footing(-0.48, 0.27),
    };
  },
  sourced: [
    'Pad at 30 degrees, of the 30 to 45 that all do (incline-angle, incline-lauver, incline-growth); feet flat, back and head on the pad (ace-incline-press, nasm-incline).',
    'Elbows about halfway from the ribs at the bottom, wrists over elbows (nasm-incline, floor-press-clinic, ace-incline-press).',
    'The weight ends straight above the shoulder joint, not over the face (peloton-incline, jmu-incline).',
  ],
  ours: [
    '50 degrees at the bottom, the elbow 7 degrees behind the back, palms turned in 9: inside the ranges the sources give in words.',
    'The elbow leads and the forearm leans in at most 9 degrees from the front, so the dumbbells close in a shallow arc.',
    'The blades stay back and give about 5 degrees at the top; the ribs lift a degree on the way down.',
  ],
};

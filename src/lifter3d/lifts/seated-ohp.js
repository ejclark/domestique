/** Seated dumbbell shoulder press: back on the pad, from beside the shoulders to straight arms overhead. */
import { SIDES, facing } from '../rig.js';
import { pressing, footing, leaning, breath, levered, reaching } from './family-presses.js';
import { mix } from '../maths.js';

const SET = { incline: 85, seat: 10 }, LEAN = 3;
const PRESS = { open: 44, dip: -30, turn: 14, lean: LEAN, out: 5, apart: 0.025, inward: 5, sweep: 0.35 };
export default {
  id: 'seated-ohp', starts: 'bottom', still: ['feet', 'hips'],
  camera: { three: [-0.9, 0.2, 0.46] },
  beat: { down: 2.1, turn: 0.2, up: 1.4, top: 0.35 },
  bench: SET, kg: 11, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['shoulders'],
  rest: leaning(SET, 0.0), once: true,
  work: (s) => levered(s),
  wrong: 'His low back arches off the pad.',
  pose(k, { push, wrong = 0 }) {
    const low = 1 - k, b = breath(low, push);
    return {
      hips: [-0.08, 0.53, 0], pelvis: facing(LEAN - 3 - 14 * wrong), chest: facing(LEAN + 2 - b + 1.5 * push + 10 * wrong), head: facing(mix(LEAN + 1, LEAN - 7, k * k) + 3 * push), blades: reaching(k),
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, low, PRESS)])), legs: footing(-0.47),
    };
  },
  sourced: [],
  ours: [
    "Set-up (85 degree pad, seat a notch up), dumbbells from the shoulders to straight arms over them: the app's own words (moves/seated-ohp.js). No technique sheet yet.",
    'Upper arms start about 44 degrees from the ribs and 30 in front of the body, in line with the shoulder blade; forearms stay upright.',
    'The blades turn up 14 degrees with the arms; the head comes forward between them only once the weights are past the forehead.',
  ],
};

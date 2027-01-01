/** Standing dumbbell shoulder press: from beside the jaw to straight arms overhead, ribs down, hips and knees still. */
import { flat, legTo, hipsAt, hipOver } from './kit.js';
import { SIDES, facing } from '../rig.js';
import { smooth, mix } from '../maths.js';
import { pressing, braced, levered, reaching } from './family-presses.js';

const PRESS = { open: 38, dip: -27, turn: 14, lean: 1, out: 5, apart: 0.025, inward: 5, sweep: 0.35 };
export default {
  id: 'ohp', starts: 'bottom', stands: true, still: ['feet'],
  beat: { down: 2.2, turn: 0.25, up: 1.4, top: 0.4 },
  bench: null, kg: 11, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['shoulders'],
  work: (s) => levered(s),
  wrong: 'He leans back to get the weight up.',
  pose(k, { push, breath, wrong = 0 }) {
    // with the weights in front of him he stands a degree or two back; under them he is straight. The head waits behind the weights and comes through once they are past the forehead
    const low = 1 - k, { fill, give } = braced(low, push, breath), pelvis = facing(mix(0.5, -1.5, k) + 0.5 * push + 9 * wrong), b = reaching(k), past = smooth(0.36, 0.95, k);
    return {
      hips: hipsAt(hipOver([wrong * -0.035, 0.0715], mix(4.8, 6, k) + 0.4 * push, 5.5), pelvis), pelvis,
      chest: facing(mix(2.6, 0, k) + 0.9 * fill - 0.8 * give + 0.7 * push + 17 * wrong), head: facing(mix(4.5, -7, past) + 1.5 * push * (1 - past)),
      blades: { back: b.back, up: b.up - 2.2 * give + 0.8 * fill },
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, low, PRESS)])), legs: Object.fromEntries(SIDES.map((s) => [s, legTo(s, flat(s, 0, 0.125, 10))])),
    };
  },
  sourced: [],
  ours: [
    "Dumbbells from the shoulders to straight arms over them, hips and knees still: the app's own words (moves/ohp.js). No technique sheet yet.",
    'The handles start level with the jaw, the elbows a hand below the shoulders and in front of them, 38 degrees from the ribs; forearms stay upright.',
    'With the weights in front of him his trunk is 3 degrees further back than under them, so he and they stay over the middle of his feet. The ribs stay down: the back bends under 5 degrees.',
    'The head stays back while the weights pass the face and comes forward between the arms once they are over the forehead.',
    'The shoulders sink a few millimetres as the weights land and lift with the push.',
  ],
};

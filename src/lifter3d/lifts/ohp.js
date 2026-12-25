/** Standing dumbbell shoulder press: from beside the shoulders to straight arms overhead, hips and knees still. */
import { SIDES, flat, legTo, hipsAt, hipOver } from './kit.js';
import { pressing, breath, levered, reaching, facing, mix } from './family-presses.js';

const PRESS = { open: 62, dip: -27, turn: 14, lean: 1, out: 5, apart: 0.01, inward: 5, sweep: 0.35 };
export default {
  id: 'ohp', starts: 'bottom', stands: true, still: ['feet'],
  beat: { down: 2.1, turn: 0.2, up: 1.4, top: 0.35 },
  bench: null, kg: 11, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['shoulders'],
  work: (s) => levered(s),
  pose(k, { push }) {
    // with the weights in front of him he stands a degree back; under them, he is straight
    const low = 1 - k, b = breath(low, push), pelvis = facing(mix(1, -2, k));
    return {
      hips: hipsAt(hipOver([0, 0.0715], mix(3, 5, k), mix(6, 5.5, k)), pelvis), pelvis, chest: facing(mix(4.5, 1, k) - b), head: facing(mix(5, -5, k * k)), blades: reaching(k),
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, low, PRESS)])), legs: Object.fromEntries(SIDES.map((s) => [s, legTo(s, flat(s, 0, 0.14, 12))])),
    };
  },
  sourced: [],
  ours: [
    "Dumbbells from the shoulders to straight arms over them, hips and knees still: the app's own words (moves/ohp.js). No technique sheet yet.",
    'Upper arms start about 60 degrees from the ribs and 27 in front of the body; forearms stay upright.',
    'With the weights in front of him his trunk is 3 degrees further back than under them, so he and they stay over the middle of his feet.',
  ],
};

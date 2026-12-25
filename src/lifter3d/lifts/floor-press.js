/** Dumbbell floor press: on his back on the floor, knees bent; the floor stops the upper arms and he waits there a beat. */
import { SIDES } from './kit.js';
import { pressing, footing, lyingOn, pinned, breath, levered, facing } from './family-presses.js';

const PRESS = { open: 50, dip: 8, turn: 14, sweep: 0.3, under: 2, inward: 7 };
export default {
  id: 'floor-press', starts: 'top', still: ['feet', 'hips'],
  beat: { down: 2.0, turn: 0.45, up: 1.35, top: 0.45 },
  bench: null, kg: 14, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['chest'],
  rest: lyingOn(0, 1, 0.006), once: true,
  work: (s) => levered(s),
  pose(k, { push }) {
    const b = breath(k, push);
    return {
      hips: [0.1, 0.1, 0], pelvis: facing(87), chest: facing(94 - 1.2 * b), head: facing(97), blades: pinned(k, { back: 9 }),
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, k, PRESS)])), legs: footing(-0.42, 0.17, 12, 0.1),
    };
  },
  sourced: [],
  ours: [
    "Knees bent, upper arms rest on the floor for a beat, straight arms over the shoulders: the app's own words (moves/floor-press.js). No technique sheet yet.",
    'Elbows 50 degrees from the ribs, as on the bench press; the floor stops them 8 degrees behind the back. The rest there is 0.45 seconds, with no bounce.',
  ],
};

/** Dumbbell floor press: on his back on the floor, knees bent; the floor stops the upper arms and he waits there a beat. */
import { SIDES, facing } from '../rig.js';
import { mix } from '../maths.js';
import { pressing, footing, lyingOn, pinned, braced, onBack, levered } from './family-presses.js';

const PRESS = { open: 50, dip: 9.5, turn: 14, sweep: 0.3, under: 2, inward: 7 };
const FLOOR = { pelvis: 83, chest: 90 };
export default {
  id: 'floor-press', starts: 'top', still: ['feet', 'hips'],
  beat: { down: 2.0, turn: 0.7, up: 1.35, top: 0.45 },
  bench: null, kg: 14, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['chest'],
  rest: lyingOn(0, 1, 0.006), once: true,
  work: (s) => levered(s),
  wrong: 'His elbows go straight out to the sides, a T.',
  pose(k, { push, breath, wrong = 0 }) {
    const { fill, give } = braced(k, push, breath), b = pinned(k, { back: 9 });
    return {
      hips: [0.1, 0.1, 0], ...onBack(fill, FLOOR), head: facing(99.5 - 0.8 * push), blades: { back: b.back + 1.5 * give, up: b.up + 1.5 * fill - 1.5 * give },
      arms: Object.fromEntries(SIDES.map((s) => [s, pressing(s, k, { ...PRESS, open: mix(PRESS.open, 86, wrong) })])), legs: footing(-0.42, 0.17, 12, 0.1),
    };
  },
  sourced: [],
  ours: [
    "Knees bent, upper arms rest on the floor for a beat, straight arms over the shoulders: the app's own words (moves/floor-press.js). No technique sheet yet.",
    'Elbows 50 degrees from the ribs, as on the bench press; the floor stops them. The rest there is 0.7 seconds, with no bounce.',
  ],
};

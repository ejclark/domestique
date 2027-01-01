/** EZ-bar floor press: on his back on the floor, hands just past the shoulders; the floor stops the upper arms and he waits there a beat. */
import { SIDES, facing } from '../rig.js';
import { pressingBar, footing, lyingOn, pinned, braced, onBack, levered } from './family-presses.js';

const FLOOR = { pelvis: 83, chest: 90 };
const PRESS = { low: { x: -0.18, y: -0.043 }, topX: 0, wide: 0.305, way: (q) => 1 - 0.45 * (1 - q) - 0.55 * (1 - q) ** 2 };
export default {
  id: 'ez-floor-press', starts: 'top', still: ['feet', 'hips'],
  beat: { down: 2.0, turn: 0.7, up: 1.35, top: 0.45 },
  bench: null, kg: 20, gear: [{ kind: 'bar', hand: 'both' }], muscles: ['chest', 'triceps'],
  rest: lyingOn(0, 1, 0.006), once: true,
  work: (s) => levered(s),
  wrong: 'His elbows go straight out to the sides, a T.',
  pose(k, { push, breath, wrong = 0 }) {
    const { fill, give } = braced(k, push, breath), b = pinned(k, { back: 9 });
    return {
      hips: [0.1, 0.1, 0], ...onBack(fill, FLOOR), head: facing(99.5 - 0.8 * push), blades: { back: b.back + 1.5 * give, up: b.up + 1.5 * fill - 1.5 * give },
      arms: Object.fromEntries(SIDES.map((s) => [s, pressingBar(s, k, { ...PRESS, low: { ...PRESS.low, x: PRESS.low.x + 0.165 * wrong } })])), legs: footing(-0.42, 0.17, 12, 0.1),
    };
  },
  camera: {},
  sourced: [],
  ours: [
    "Hands on the straight part just past the shoulders, elbows about 45 degrees from the body, upper arms rest on the floor for a beat, straight arms over the shoulders: the app's own words (moves/ez-floor-press.js). No technique sheet yet.",
    'The hands never slide on the bar, so the forearms lean in a little from the front at the bottom, as they do on any bar; from the side they stay upright.',
  ],
};

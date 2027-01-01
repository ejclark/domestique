/** Standing EZ-bar overhead press: from under the chin, up close past the face, to straight arms over the shoulders. */
import { flat, legTo, hipsAt, hipOver } from './kit.js';
import { SIDES, facing } from '../rig.js';
import { smooth, mix } from '../maths.js';
import { pressingBar, braced, levered, reaching } from './family-presses.js';

// the bar goes straight up in front of the face and only comes back over the shoulders once it is past the forehead
const PRESS = { low: { x: -0.14, y: -0.203 }, topX: -0.005, wide: 0.305, way: (q) => smooth(0.3, 1.02, q) };
export default {
  id: 'ez-ohp', starts: 'bottom', stands: true, still: ['feet'],
  beat: { down: 2.2, turn: 0.25, up: 1.4, top: 0.4 },
  bench: null, kg: 14, gear: [{ kind: 'bar', hand: 'both' }], muscles: ['shoulders'],
  work: (s) => levered(s),
  wrong: 'He leans back to get the weight up.',
  pose(k, { push, breath, wrong = 0 }) {
    const low = 1 - k, { fill, give } = braced(low, push, breath), pelvis = facing(mix(0.5, -1.5, k) + 0.5 * push + 9 * wrong), b = reaching(k), past = smooth(0.42, 0.98, k), by = smooth(0, 0.16, k) * (1 - past);
    return {
      hips: hipsAt(hipOver([wrong * -0.035, 0.0715], mix(4.4, 6, k) + 0.4 * push, 5.5), pelvis), pelvis,
      chest: facing(mix(3, 0, k) + 0.9 * fill - 0.8 * give + 0.7 * push + 17 * wrong), head: facing(mix(10, -7, past) + 3 * by),
      blades: { back: b.back, up: b.up - 2 * give + 0.8 * fill },
      arms: Object.fromEntries(SIDES.map((s) => [s, pressingBar(s, low, PRESS)])), legs: Object.fromEntries(SIDES.map((s) => [s, legTo(s, flat(s, 0, 0.125, 10))])),
    };
  },
  camera: {},
  sourced: [],
  ours: [
    "Hands just wider than the shoulders, forearms upright, chin back to let the bar by, straight arms over the shoulders, hips still: the app's own words (moves/ez-ohp.js). No technique sheet yet.",
    'With forearms upright this body holds the bar at the chin, not on the collarbones.',
    'The bar moves back over the shoulders only above the forehead; then the head comes through.',
  ],
};

/** EZ-bar hip thrust: the dumbbell thrust with a padded bar across the crease of the hips, hands just outside the hips only to steady it. */
import { hug, onBar, backOnEdge, onPelvis, nest, brace, ACROSS, EDGE } from './family-hinges.js';
import { SIDES, sign, facing } from '../rig.js';
import { mix, smooth, add, mul, sub, unit, turn, cross, dot, len } from '../maths.js';
import { legTo, flat } from './kit.js';

const FEET = EDGE[0] - 0.7, HANDS = 0.275, PAD = { r: 0.045, half: 0.17 }; // the ankles' place, each hand off the bar's middle, the pad round the bar
const FOLD = (k) => mix(74, 8, k), spot = (k, clear) => nest(FOLD(k), clear, mix(-0.095, -0.012, k));
const lies = (solved, k, clear) => { const q = solved.bones[0].q, axis = turn(q, [1, 0, 0]); return { at: onPelvis(solved, spot(k, clear)), axis, side: cross(turn(q, [0, 0, 1]), axis) }; };
/** How far a point is from the bar and the pad round its middle. */
const offBar = (p, { at, axis }) => { const v = sub(p, at), n = unit(axis), a = Math.abs(dot(v, n)), h = len(sub(v, mul(n, dot(v, n)))); return h - (a < PAD.half ? PAD.r : 0.0145); };
let room                       = () => 0.2; // how far out it lies, found from the body's own skin the first time a pose is asked for
function thrust(k, clear, push, breath, body, wrong = 0) {
  const arch = wrong * smooth(0.5, 1, k), b = brace(breath, push * (1 - k * 0.6), 1.2), lean = mix(47, 90, k), pelvis = facing(lean + mix(-2, -1, k) + b.give * 0.6 - 14 * arch), chest = facing(lean + mix(1, 1.5, k) + b.ribs - 1 - b.give * 0.5 + 10 * arch), head = facing(lean - mix(27, 33, k) + 10 * arch - b.give + b.ribs), trunk = { pelvis, chest, blades: { back: 6 - b.give, up: -3 + b.ribs } };
  const { hips } = backOnEdge(body, trunk), bar = add(hips, turn(pelvis, spot(k, clear))), arms        = {}, legs        = {};
  for (const s of SIDES) {
    arms[s] = onBar(s, bar, HANDS, turn(pelvis, [sign(s) * 0.7, 0, -0.5]));
    legs[s] = legTo(s, flat(s, FEET, 0.14, s === 'L' ? 10 : 12), { ahead: 0.6, up: 1, apart: 0.14 });
  }
  return { hips, ...trunk, head, arms, legs };
}
export default {
  id: 'ez-hip-thrust', starts: 'bottom', still: ['feet'], turned: ACROSS,
  beat: { down: 2.3, turn: 0.2, up: 1.4, top: 0.7 },
  bench: { incline: 0, seat: 0 }, kg: 20, muscles: ['glutes', 'hamstrings'],
  gear: [{ kind: 'bar', lies: true, at: (s, k) => lies(s, k, room(k)) }, { kind: 'towel', at: (s, k) => ({ ...lies(s, k, room(k)), long: PAD.half * 2, r: PAD.r }) }],
  work: (s, k) => mix(0.55, 1, smooth(0, 1, k)),
  wrong: 'His low back arches to get his hips higher.',
  pose(k, { push = 0, breath = 1, body, wrong = 0 }) {
    room = hug(body, 'ez-hip-thrust', (h, c) => thrust(h, c, 0, 1, body), (p, s, h, c) => offBar(p, lies(s, h, c)), { gap: -0.006, from: 0.06, to: 0.34, bones: /leg|root|pelvis|fold|spine0[2345]/ });
    return thrust(k, room(k), push, breath, body, wrong);
  },
  camera: { side: [1, 0.1, 0.0001], three: [0.8, 0.35, 0.72], front: [-0.0001, 0.3, 1], back: [0.8, 0.35, -0.72] },
  sourced: [
    'Shoulders, hips and knees make a flat table at the top, shins upright, knees about a right angle: scj-hip-thrust, hk-hip-thrust',
    'The upper back pivots on the edge and does not slide, the low back stays flat, chin a little tucked with the eyes over the knees: hk-hip-thrust, healthline-hip-thrust',
    'The hips fold about 80 degrees at the bottom and open to straight; in the lab they moved through about 75: brazil-hip-thrust',
    'The bar lies on a thick pad in the crease of the hips: scj-hip-thrust, hk-hip-thrust',
  ],
  ours: [
    'Hands 55 centimetres apart on the straight ends of the bar, just outside the hips, palms down, elbows out over the bench and never in it',
    'The pad gives six millimetres where it presses on him; how deep it sits is worked out from this body\'s own skin (nest, hug)',
    'A touch slower than the dumbbell one, as the weight is more; a pause at the top, chosen by eye',
  ],
};

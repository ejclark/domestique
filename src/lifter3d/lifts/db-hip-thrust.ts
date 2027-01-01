/** Dumbbell hip thrust: the upper back turns on the long edge of the bench, the feet stay put, the hips carry one dumbbell, in the crease on a folded towel, from just off the floor to level. */
import { hug, offBell, backOnEdge, layHand, onPelvis, nest, drape, brace, HEAD, ACROSS, EDGE } from './family-hinges.ts';
import { SIDES, sign, facing } from '../rig.ts';
import { mix, smooth, add, mul, turn } from '../maths.ts';
import { legTo, flat } from './kit.ts';
import { fingers } from './hands.ts';

const FEET = EDGE[0] - 0.7; // the ankles' place
const FOLD = (k) => mix(74, 8, k), CLOTH = 0.022; // how far the hips are bent, and how thick the towel is
const spot = (k, clear) => nest(FOLD(k), clear, mix(-0.09, -0.012, k));
const lies = (solved, k, clear) => ({ at: onPelvis(solved, spot(k, clear)), axis: turn(solved.bones[0].q, [1, 0, 0]) });
let room: (...a: any[]) => any = () => 0.2, towel; // how far out it lies, found from the body's own skin the first time a pose is asked for
function thrust(k, clear, push, breath, body, wrong = 0) {
  const arch = wrong * smooth(0.5, 1, k); // only near the top, where he looks for more height
  const b = brace(breath, push * (1 - k * 0.6)), lean = mix(47, 90, k), pelvis = facing(lean + mix(-2, -1, k) + b.give * 0.6 - 14 * arch), chest = facing(lean + mix(1, 1.5, k) + b.ribs - 1 - b.give * 0.5 + 10 * arch), head = facing(lean - mix(27, 33, k) + 10 * arch - b.give + b.ribs), blades = { back: 6 - b.give, up: -3 + b.ribs }, trunk = { pelvis, chest, blades };
  const { hips, shoulders } = backOnEdge(body, trunk), W = (v) => turn(pelvis, v), bell = add(hips, W(spot(k, clear))), arms: Loose = {}, legs: Loose = {};
  for (const s of SIDES) {
    const o = sign(s);
    // the palm lies on the round edge of the end plate, on the side toward him, so hand and forearm are one line
    arms[s] = layHand(body.rig, s, shoulders[s], (n) => add(add(bell, W([o * 0.116, 0, 0])), mul(n, -(HEAD.r + 0.004))), W([-o * 0.1, -0.8, 0.5]), W([-o * 0.1, -0.6, -0.8]), W([o * 0.75, -0.1, -0.7]), { most: 8 });
    legs[s] = legTo(s, flat(s, FEET, 0.14, s === 'L' ? 10 : 12), { ahead: 0.6, up: 1, apart: 0.14 });
  }
  return { hips, ...trunk, head, arms, legs };
}
export default {
  id: 'db-hip-thrust', starts: 'bottom', still: ['feet'], turned: ACROSS,
  beat: { down: 2.2, turn: 0.2, up: 1.3, top: 0.7 },
  bench: { incline: 0, seat: 0 }, kg: 11, muscles: ['glutes', 'hamstrings'],
  gear: [{ kind: 'cloth', color: 0x42567d, at: (s, k) => towel(s, k) }, { kind: 'bell', lies: true, r: HEAD.r, at: (s, k) => lies(s, k, room(k)) }],
  work: (s, k) => mix(0.55, 1, smooth(0, 1, k)),
  wrong: 'His low back arches to get his hips higher.',
  pose(k, { push = 0, breath = 1, body, wrong = 0 }) {
    room = hug(body, 'db-hip-thrust', (h, c) => thrust(h, c, 0, 1, body), (p, s, h, c) => offBell(p, lies(s, h, c)), { gap: CLOTH - 0.01, from: 0.08, to: 0.36, bones: /leg|root|pelvis|fold|spine0[2345]/ });
    towel = drape(body, 'db-hip-thrust', (h) => thrust(h, room(h), 0, 1, body), (h) => spot(h, room(h)), { r: HEAD.r, thick: CLOTH, reach: [36, 40] });
    return thrust(k, room(k), push, breath, body, wrong);
  },
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, { bend: [24, 30, 18], near: 0.9, thumb: 0.05 }), solved),
  camera: { side: [1, 0.1, 0.0001], three: [0.8, 0.35, 0.72], front: [-0.0001, 0.3, 1], back: [0.8, 0.35, -0.72] },
  sourced: [
    'Shoulders, hips and knees make a flat table at the top, shins upright, knees about a right angle: scj-hip-thrust, hk-hip-thrust',
    'The upper back pivots on the edge and does not slide, the low back stays flat, chin a little tucked with the eyes over the knees: hk-hip-thrust, healthline-hip-thrust',
    'The hips fold about 80 degrees at the bottom and open to straight; in the lab they moved through about 75: brazil-hip-thrust',
    'The dumbbell lies on a towel in the crease of the hips: puregym-db-thrust, healthline-hip-thrust',
  ],
  ours: [
    'The same bit of back stays over the edge all rep, and his skin rests on the pad at every moment (backOnEdge)',
    'The dumbbell nests on the line halfway between belly and thighs, as deep in the crease as this body\'s skin lets it (nest, hug). At the bottom the thighs close under it and its middle can come no nearer than 11 cm up from the hip joints: the sheet\'s handDownTorso, written for a flat drawing, reads 0.83 there and holds from a quarter of the way up',
    'A palm on each end plate, on the side toward him, the forearm and hand one line, the fingers round the plate\'s edge',
    'A pause at the top, chosen by eye',
  ],
};

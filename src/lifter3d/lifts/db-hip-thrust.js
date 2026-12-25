/** Dumbbell hip thrust: the upper back turns on the long edge of the bench, the feet stay put, the hips carry one dumbbell from just off the floor to level. */
import { SIDES, sign, facing, mix, smooth, add, sub, mul, unit, legTo, flat, hug, offBell, backOnEdge, layHand, onPelvis, ACROSS, EDGE } from './family-hinges.js';
import { turn } from '../maths.js';

const FEET = EDGE[0] - 0.7; // the ankles' place
/** The middle of the dumbbell in the pelvis's own terms: in the crease between belly and thighs, a little higher up him when the thighs close on it. */
const crease = (k, clear) => [0, mix(0.182, 0.015, Math.sin((Math.PI / 2) * k) ** 1.15), clear];
const lies = (solved, k, clear) => ({ at: onPelvis(solved, crease(k, clear)), axis: turn(solved.bones[0].q, [1, 0, 0]) });
let room = () => 0.22; // how far out it lies, found from the body's own skin the first time a pose is asked for
function thrust(k, clear, push, body) {
  const lean = mix(45, 90, k), pelvis = facing(lean + mix(-3, -1, k) + 1.5 * push * k), chest = facing(lean + mix(1, 2, k)), head = facing(lean - mix(30, 34, k)), blades = { back: 6, up: -3 }, trunk = { pelvis, chest, blades };
  const { hips, shoulders } = backOnEdge(body, trunk), W = (v) => turn(pelvis, v), bell = add(hips, W(crease(k, clear))), arms = {}, legs = {};
  for (const s of SIDES) {
    const o = sign(s);
    arms[s] = layHand(body.rig, s, shoulders[s], (n) => add(add(bell, W([o * 0.11, 0, 0])), mul(n, -0.096)), W([-o * 0.15, -0.9, -0.5]), W([0, -0.4, -1]), W([o * 0.6, 0, -0.8]));
    legs[s] = legTo(s, flat(s, FEET, 0.14, s === 'L' ? 10 : 12), { ahead: 0.6, up: 1, apart: 0.14 });
  }
  return { hips, ...trunk, head, arms, legs };
}
export default {
  id: 'db-hip-thrust', starts: 'bottom', still: ['feet'], turned: ACROSS,
  beat: { down: 2.2, turn: 0.2, up: 1.3, top: 0.7 },
  bench: { incline: 0, seat: 0 }, kg: 11, gear: [{ kind: 'towel', at: (s, k) => { const w = lies(s, k, room(k)); return { ...w, at: add(w.at, mul(unit(sub(s.joints.hips, w.at)), 0.088)), long: 0.33, r: 0.024 }; } }, { kind: 'bell', lies: true, at: (s, k) => lies(s, k, room(k)) }], muscles: ['glutes', 'hamstrings'],
  work: (s, k) => mix(0.55, 1, smooth(0, 1, k)),
  pose(k, { push = 0, body }) {
    room = hug(body, 'db-hip-thrust', (h, c) => thrust(h, c, 0, body), (p, s, h, c) => offBell(p, lies(s, h, c)), { gap: 0.012, from: 0.1, to: 0.4, bones: /leg|root|pelvis|spine0[345]/ });
    return thrust(k, room(k), push, body);
  },
  camera: { side: [1, 0.1, 0.0001], three: [0.8, 0.35, 0.72], front: [-0.0001, 0.3, 1], back: [0.8, 0.35, -0.72] },
  sourced: [
    'Shoulders, hips and knees make a flat table at the top, shins upright, knees about a right angle: scj-hip-thrust, hk-hip-thrust',
    'The upper back pivots on the edge and does not slide, the low back stays flat, chin a little tucked with the eyes over the knees: hk-hip-thrust, healthline-hip-thrust',
    'The hips fold about 80 degrees at the bottom and open to straight; in the lab they moved through about 75: brazil-hip-thrust',
    'The dumbbell lies on a towel in the crease of the hips: puregym-db-thrust, healthline-hip-thrust',
  ],
  ours: [
    'The same bit of back stays over the edge all rep, and his skin rests on the pad at every moment (backOnEdge)',
    'The dumbbell nests where belly and thighs meet. A real body is thick there, so at the bottom that place is higher up him than on the flat drawing: the sheet\'s handDownTorso was written for the drawing and reads a miss',
    'Hands lie over the end plates, elbows low by the ribs, wrists bent under 30 degrees',
    'A pause at the top, chosen by eye',
  ],
};

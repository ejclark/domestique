/** Leg extension on the bench's leg lever: he sits back against the pad, the thighs lie still, only the shins swing up. */
import { way, reachTo, openHand } from './kit.ts';
import { facing, SIDES, sign } from '../rig.ts';
import { mix, clamp, rad } from '../maths.ts';
import { fingers } from './hands.ts';
import { legBy, leverOn, settledAt } from './family-core.ts';
import { pads, BENCH } from '../bench.ts';

const SET = { incline: 75, seat: 10 }, LEAN = 90 - SET.incline, P = pads(SET);
const RISE = 6; // the thighs rise this much from hip to knee: the seat's 10 degrees less the leg's own taper
const lever = leverOn({ down: 0.77, off: 0.073, from: [-0.312, 0.16] });
const HOLD = 0.07; // the hands take the edges of the seat, just in front of the hips
/** Fingers down the side of the seat and in under it. */
const ROUND = { bend: [81, 8, 4], near: 0.9, thumb: 0.2 };
function sitting(k, push, hips, fill = 1) {
  const pelvis = facing(LEAN - 2), legs: Loose = {}, arms: Loose = {};
  for (const s of SIDES) {
    const o = sign(s) * 0.03, dir = 180 - RISE + mix(95, 8, k), shin = [Math.cos(rad(dir)), Math.sin(rad(dir)), 0]; // turned down from the thigh's own line by the bend of the knee
    legs[s] = legBy(s, hips, pelvis, [-Math.cos(rad(RISE)), Math.sin(rad(RISE)), o], [shin[0], shin[1], o * 0.3], [shin[1], -shin[0], sign(s) * 0.1], mix(5, -5, k));
    arms[s] = reachTo([HOLD, 0.45, sign(s) * 0.201], way(s, -0.9, -0.1, 0.45), openHand(way(s, 0.06, -1, -0.1), way(s, 0, 0.1, -1), 0.45));
  }
  return { hips, pelvis, chest: facing(LEAN + 1 + 1.3 * push - 0.9 * fill), head: facing(LEAN - 7 - 3 * push), blades: { back: 5 + 4 * push, up: 1.5 * fill - 3.5 * push }, legs, arms };
}
const on = (pad) => (p) => { const v = [p[0] - pad.from[0], p[1] - pad.from[1]], a = v[0] * pad.along[0] + v[1] * pad.along[1]; return a > 0 && a < pad.long && Math.abs(p[2]) < BENCH.wide / 2; };
const seat = (body) => settledAt(body, 'leg-extension', (h) => sitting(0, 0, h), [
  { bones: /root|pelvis|upperleg/, from: P.seat.from, up: P.seat.up, inside: on(P.seat), sunk: 0.018 },
  { bones: /spine|root|pelvis|clavicle|shoulder/, from: P.back.from, up: P.back.up, inside: on(P.back), slide: P.seat.along, sunk: 0.012 },
], [-0.06, 0.54, 0]);
export default {
  id: 'leg-extension', starts: 'bottom', still: ['hips'],
  beat: { down: 2.3, turn: 0.25, up: 1.3, top: 0.4 },
  bench: SET, kg: 10, muscles: ['quads'],
  gear: [{ kind: 'lever', at: lever }, { kind: 'toes' }],
  track: (s) => [...lever(s).roller, 0],
  work: (s, k) => clamp(0.4 + 0.58 * k),
  pose: (k, { push, breath, body }) => sitting(k, push, seat(body), breath),
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, ROUND), solved),
  camera: {},
  sourced: [
    'starts deep, the knee bent 95 degrees: the deep part built the most muscle (leg-extension-range, stretch-growth)',
    'stops a hair short of straight, 8 degrees (leg-extension-course, grady-leg-extension)',
    'leaning back lets the front thigh muscle that crosses the hip work while it is long; upright still works (leg-extension-hip-angle)',
    'hips and thighs still on the seat, back on the pad, hands holding on (leg-extension-course, grady-leg-extension)',
  ],
  ours: [
    'the back pad on its 75 degree notch, so he sits upright with his back on it; the trial above leaned further back, which this gives up for a seat that reads as sitting',
    'the seat one notch up, 10 degrees: on a flat seat this high, a lifter this tall has the feet in the floor when the knees are at a right angle',
    'the knees reach about 12 cm past the short seat, the lever turns exactly about them, and the roller stays at one place just over the feet',
    'the green grows toward the top, where a hanging weight pulls hardest (our reading of a swinging lever, in the sheet)',
  ],
};

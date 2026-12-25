/** Lying leg curl on the bench's leg lever: face down, hips pressed into the pad, only the shins turn about the knees. */
import { spin, facing, mix, clamp, rad, way, reachTo, openHand, SIDES, sign } from './kit.js';
import { legBy, leverOn, restingAt } from './family-core.js';
import { pads, BENCH } from '../bench.js';

const HIP = -0.045; // the hips along the bench before he is turned round: the kneecaps end up just off the pad
const lever = leverOn({ side: -1, faces: -1, down: 0.8, off: 0.091 });
/** Built with his head toward -x, then turned to the head end of the bench. */
function lying(k, push, h) {
  const pelvis = facing(-90 + 1.2 * push), hips = [HIP, h, 0], legs = {}, arms = {}, slope = 2.5; // the thighs run down a little to the knees
  for (const s of SIDES) {
    const o = sign(s) * 0.022, bend = mix(10, 101, k) - slope, c = Math.cos(rad(bend)), n = Math.sin(rad(bend));
    legs[s] = legBy(s, hips, pelvis, [Math.cos(rad(slope)), -Math.sin(rad(slope)), o], [c, n, o * 0.4], [n, -c, sign(s) * 0.06], mix(2, 14, k));
    arms[s] = reachTo([HIP - 0.69, 0.342, sign(s) * 0.217], way(s, -0.1, -1, 0.5), openHand(way(s, 0.75, -0.3, -1), way(s, 0, 1, -0.05), 0.12));
  }
  return spin({ hips, pelvis, chest: facing(-90 - 0.8 * push), head: facing(-97, { twist: -72 }), blades: { back: 2, up: 4 + 2 * push }, legs, arms }, 180);
}
const top = pads({}).back, height = (body) => restingAt(body, 'leg-curl', (h) => lying(0, 0, h), { bones: /spine|root|pelvis|upperleg/, from: top.from, inside: (p) => Math.abs(p[2]) < BENCH.wide / 2 && p[0] > -0.35 });
export default {
  id: 'leg-curl', starts: 'bottom', faces: 'head', still: ['hips'],
  beat: { down: 2.2, turn: 0.2, up: 1.3, top: 0.35 },
  bench: { incline: 0, seat: 0 }, kg: 10, muscles: ['hamstrings'],
  gear: [{ kind: 'lever', at: lever }, { kind: 'toes' }],
  track: (s) => [...lever(s).roller, 0],
  work: (s, k) => clamp(0.95 - 0.5 * k * k),
  pose: (k, { push, body }) => lying(k, push, height(body)),
  camera: { three: [-0.72, 0.42, 0.8], front: [-1, 0.75, 0.0001] },
  sourced: [
    'hips and belly stay pressed down, the back flat: lifting them lets the lower back help (nasm-leg-curl, ace-leg-curl, leg-extension-course)',
    'from just short of straight, 10 degrees, to the shins a little past upright, 101 (ace-leg-curl, nasm-leg-curl)',
    'the roller sits above the heels and the kneecaps are just off the end of the pad (leg-attachment)',
  ],
  ours: [
    'the lever turns exactly about the knees, so the roller never slides on the leg',
    'cheek on the pad, looking to the side; hands under the edges of the pad beside the head, palms up, thumbs along the side',
    'feet about square to the shins, a little more pointed at the top; how the feet point changes nothing (the sheet)',
    'a plate hugs the lever on each side, between the calves',
  ],
};

/** Lying leg curl on the bench's leg lever: face down, hips pressed into the pad, only the shins turn about the knees. */
import { spin } from './kit.ts';
import { facing, SIDES, sign, solve } from '../rig.ts';
import { mix, clamp, rad, add } from '../maths.ts';
import { layHand } from './family-hinges.ts';
import { fingers } from './hands.ts';
import { legBy, leverOn, restingAt } from './family-core.ts';
import { pads, BENCH } from '../bench.ts';

const HIP = -0.045; // the hips along the bench before he is turned round: the kneecaps end up just off the pad
const lever = leverOn({ side: -1, faces: -1, down: 0.8, off: 0.091 });
/** Where the roots of his fingers lie on the front end of the pad: along it from the middle of the bench, and off its middle line. */
const EDGE = -(BENCH.gap / 2 + BENCH.back) - 0.004, OUT = 0.098, GRIP = { bend: [36, 50, 8], near: 0.95, thumb: 0, flat: -44, beside: -38 };
/** Built with his head toward -x, then turned to the head end of the bench. He pulls himself down on the pad as he curls: shoulders draw back a little, ribs fill before it. */
function lying(k, push, h, breath, body) {
  const pelvis = facing(-90 + 1.2 * push), hips = [HIP, h, 0], legs: Loose = {}, arms: Loose = {}, slope = 2.5; // the thighs run down a little to the knees
  for (const s of SIDES) {
    const o = sign(s) * 0.022, bend = mix(10, 101, k) - slope, c = Math.cos(rad(bend)), n = Math.sin(rad(bend));
    legs[s] = legBy(s, hips, pelvis, [Math.cos(rad(slope)), -Math.sin(rad(slope)), o], [c, n, o * 0.4], [n, -c, sign(s) * 0.06], mix(2, 14, k));
  }
  const trunk = { hips, pelvis, chest: facing(-90 + 1.4 * breath - 1.6 * push), head: facing(-91 + 1.2 * breath - 1.5 * push, { twist: -62 }), blades: { back: 3 + 3 * push, up: 20 - 3 * push }, legs };
  const still = { wrist: (S) => add(S, [-0.4, 0, 0]), pole: [0, 1, 0] }, at = solve(body.rig, { ...trunk, arms: { L: still, R: still } }).joints;
  for (const s of SIDES) arms[s] = layHand(body.rig, s, at[s].shoulder, [EDGE, BENCH.top, sign(s) * OUT], [-1, 0, -sign(s) * 0.5], [0, -1, 0], [0.1, -0.35, sign(s)], { most: 30, skin: 0.025 });
  return spin({ ...trunk, arms }, 180);
}
const top = pads({}).back, height = (body) => restingAt(body, 'leg-curl', (h) => lying(0, 0, h, 1, body), { bones: /spine|root|pelvis|upperleg/, from: top.from, inside: (p) => Math.abs(p[2]) < BENCH.wide / 2 && p[0] > -0.35 });
export default {
  id: 'leg-curl', starts: 'bottom', faces: 'head', still: ['hips'],
  beat: { down: 2.2, turn: 0.2, up: 1.3, top: 0.35 },
  bench: { incline: 0, seat: 0 }, kg: 10, muscles: ['hamstrings'],
  gear: [{ kind: 'lever', at: lever }, { kind: 'toes' }],
  track: (s) => [...lever(s).roller, 0],
  work: (s, k) => clamp(0.95 - 0.5 * k * k),
  pose: (k, { push, breath, body }) => lying(k, push, height(body), breath, body),
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, GRIP), solved),
  camera: { three: [-0.72, 0.42, 0.8], front: [-1, 0.75, 0.0001] },
  sourced: [
    'hips and belly stay pressed down, the back flat: lifting them lets the lower back help (nasm-leg-curl, ace-leg-curl, leg-extension-course)',
    'from just short of straight, 10 degrees, to the shins a little past upright, 101 (ace-leg-curl, nasm-leg-curl)',
    'the roller sits above the heels and the kneecaps are just off the end of the pad (leg-attachment)',
  ],
  ours: [
    'the lever turns exactly about the knees, so the roller never slides on the leg',
    'cheek on the pad, the neck in line with the back; hands over the front end of the pad past the top of his head, fingers hooked round its edge, elbows out',
    'he holds on harder as he curls: the shoulders draw back three degrees, and the ribs fill before the hard way',
    'feet about square to the shins, a little more pointed at the top; how the feet point changes nothing (the sheet)',
    'a plate hugs the lever on each side, between the calves',
  ],
};

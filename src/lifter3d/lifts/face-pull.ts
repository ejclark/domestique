/** Band face pull: elbows go out and back at shoulder height, hands toward the face, then the hands turn up beside the ears. */
import { limb, way, flat, legTo, hipsAt } from './kit.ts';
import { facing, SIDES } from '../rig.ts';
import { mix, clamp, add, mul, dot, rad } from '../maths.ts';
import { glide, handled, through, braced } from './family-pulls.ts';

const POST = [-1.5, 1.55, 0], KNOT = [POST[0] + 0.058, POST[1], 0], PEL = facing(1); // the band goes round a post at face height
export default {
  id: 'face-pull', starts: 'bottom', stands: true, still: ['feet', 'hips'],
  beat: { down: 2.4, turn: 0.2, up: 1.5, top: 0.45 },
  bench: null, kg: 0, muscles: ['rear-delts'],
  gear: [{ kind: 'post', x: POST[0], y: POST[1] }, ...handled('L', [KNOT]), ...handled('R', [KNOT])],
  work: (s, k) => clamp(0.3 + 0.7 * k),
  wrong: 'His elbows drop and it turns into a row.',
  pose(k, { push, breath, wrong = 0 }) {
    const arms: Loose = {}, legs: Loose = {}, open = mix(-3, 96, k), high = mix(4, -8, k) - 46 * wrong, lean = 3 + braced(k, { push: -push, breath }, { give: 1.6 });
    for (const s of SIDES) {
      const u = way(s, Math.cos(rad(open)) * Math.cos(rad(high)), Math.sin(rad(high)), Math.sin(rad(open)) * Math.cos(rad(high)));
      const f = through(way(s, 0.985, 0.2, -0.06), way(s, 0.74, 0.42, -0.42), way(s, 0.35 + 0.42 * wrong, 0.86 - 0.3 * wrong, -0.33 + 0.1 * wrong), k, 0.55);
      const out = way(s, 0, 0, 1);
      arms[s] = limb(u, f, { handle: add(out, mul(f, -0.8 * dot(out, f))) });
      legs[s] = legTo(s, flat(s, s === 'L' ? -0.16 : 0.15, 0.12, s === 'L' ? 6 : 16));
    }
    return { hips: hipsAt([0.02, 0.912], PEL), pelvis: PEL, chest: facing(lean), head: facing(lean * 0.5 - 1), blades: glide(k, { from: -10, to: 17, up: 0, down: -9 }), arms, legs };
  },
  camera: { three: [-0.55, 0.3, 0.9], front: [-0.85, 0.25, -0.62] },
  sourced: [
    'elbows at shoulder height all the way, ending out to the sides: youdas-strap-rows (effort), hk-face-pull, nsca-face-pull',
    'ends in an L, forearms up, hands beside the ears: hk-face-pull, nsca-face-pull (coaching)',
    'band at face height, body upright and still: hk-face-pull, nasm-face-pull, nsca-face-pull (coaching)',
  ],
  ours: [
    'on the way the forearms keep pointing along the band; the turn up comes in the last half',
    'forearms stop 22 degrees short of upright toward the band that pulls on them, and lean in, so the fists end beside the ears and not over the head',
    'one foot ahead, trunk 2 to 4 degrees back against the pull; elbows finish 8 degrees under the shoulders, the blades drawn down so he never shrugs',
  ],
};

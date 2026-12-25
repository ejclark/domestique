/** Band face pull: elbows go out and back at shoulder height, hands toward the face, then the hands turn up beside the ears. */
import { facing, limb, way, flat, legTo, hipsAt, mix, clamp, SIDES, add, mul, dot, rad } from './kit.js';
import { glide, handled, through } from './family-pulls.js';

const POST = [-1.5, 1.55, 0], KNOT = [POST[0] + 0.058, POST[1], 0], PEL = facing(1); // the band goes round a post at face height
export default {
  id: 'face-pull', starts: 'bottom', stands: true, still: ['feet', 'hips'],
  beat: { down: 2.4, turn: 0.2, up: 1.5, top: 0.45 },
  bench: null, kg: 0, muscles: ['rear-delts'],
  gear: [{ kind: 'post', x: POST[0], y: POST[1] }, ...handled('L', [KNOT]), ...handled('R', [KNOT])],
  work: (s, k) => clamp(0.3 + 0.7 * k),
  pose(k, { push }) {
    const arms = {}, legs = {}, open = mix(-3, 101, k), high = mix(5, -5, k);
    for (const s of SIDES) {
      const u = way(s, Math.cos(rad(open)) * Math.cos(rad(high)), Math.sin(rad(high)), Math.sin(rad(open)) * Math.cos(rad(high)));
      const f = through(way(s, 0.985, 0.2, -0.06), way(s, 0.74, 0.42, -0.42), way(s, 0.3, 0.95, -0.02), k, 0.55);
      const out = way(s, 0, 0, 1);
      arms[s] = limb(u, f, { handle: add(out, mul(f, -0.8 * dot(out, f))) });
      legs[s] = legTo(s, flat(s, s === 'L' ? -0.16 : 0.15, 0.12, s === 'L' ? 6 : 16));
    }
    return { hips: hipsAt([0.02, 0.912], PEL), pelvis: PEL, chest: facing(3 + 0.8 * k - 0.7 * push), head: facing(1), blades: glide(k, { from: -10, to: 17, up: 2, down: -3 }), arms, legs };
  },
  camera: { three: [-0.55, 0.3, 0.9], front: [-0.85, 0.25, -0.62] },
  sourced: [
    'elbows at shoulder height all the way, ending out to the sides: youdas-strap-rows (effort), hk-face-pull, nsca-face-pull',
    'ends in an L, forearms up, hands beside the ears: hk-face-pull, nsca-face-pull (coaching)',
    'band at face height, body upright and still: hk-face-pull, nasm-face-pull, nsca-face-pull (coaching)',
  ],
  ours: [
    'on the way the forearms keep pointing along the band; the turn up comes in the last half',
    'forearms stop 17 degrees short of upright, tipped toward the band that pulls on them',
    'one foot ahead, trunk 2 degrees back against the pull; elbows finish 5 degrees under the shoulders',
  ],
};

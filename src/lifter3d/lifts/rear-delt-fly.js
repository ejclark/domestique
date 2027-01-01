/** Rear-delt fly, chest on the back pad at 45 degrees: light dumbbells swing wide on long arms until the arms are level with the back. */
import { limb, onBall, legTo, spin, way } from './kit.js';
import { facing, SIDES } from '../rig.js';
import { mix, clamp, add, mul, rad, dot } from '../maths.js';
import { glide, lieOn, braced } from './family-pulls.js';

const BENCH = { incline: 45, seat: 0 }, LEAN = -47, R = 0.058;
export default {
  id: 'rear-delt-fly', starts: 'bottom', faces: 'head', near: 'R', still: ['feet', 'hips'], once: true,
  beat: { down: 2.3, turn: 0.2, up: 1.3, top: 0.3 },
  bench: BENCH, rest: lieOn(BENCH, 0.014), kg: 6, gear: [{ kind: 'toes' }, { kind: 'bell', hand: 'L', r: R }, { kind: 'bell', hand: 'R', r: R }], muscles: ['rear-delts'],
  wrong: 'His chest comes up off the pad to swing the weight.',
  /** How far the weight hangs out to the side of the shoulder. */
  work: (s) => { const j = s.joints.R; return clamp(0.15 + 0.85 * Math.abs(j.wrist[2] - j.shoulder[2]) / 0.5); },
  pose(k, { push, breath, wrong = 0 }) {
    // The arm goes round in the plane from straight down to straight out: up is the way the weight must go, out is the side.
    const arms        = {}, legs        = {}, wide = mix(5, 94, k), soft = 17, lean = LEAN + braced(k, { push: -push, breath }, { give: 1.5 }) + 16 * wrong;
    for (const s of SIDES) {
      const dir = (d, ahead) => way(s, Math.sin(rad(ahead)), -Math.cos(rad(d)) * Math.cos(rad(ahead)), Math.sin(rad(d)) * Math.cos(rad(ahead)));
      const u = dir(wide, mix(-3, 4, k)), f = dir(wide - soft * mix(0.45, 0.8, k), mix(9, 12, k));
      const fwd = way(s, 1, 0, 0); // palms face each other hanging, the floor when the arms are out: the handle runs along the way he faces
      arms[s] = limb(u, f, { handle: mul(add(fwd, mul(f, -dot(fwd, f))), -1) });
      legs[s] = legTo(s, onBall(s, 0.2, 0.37, 30, { toes: 25, height: 0 }), { apart: 0.12 });
    }
    return spin({ hips: [-0.205, 0.835, 0], pelvis: facing(LEAN + 8 * wrong), chest: facing(lean), head: facing(lean - 13), blades: glide(k, { from: -10, to: 10, up: 0, down: -2 }), arms, legs }, 180);
  },
  sourced: [
    'arms go straight out from the shoulders, not back to the hips: youdas-strap-rows (effort), ace-incline-fly (coaching)',
    'the small elbow bend stays the same all the way: youdas-strap-rows, reverse-fly-study (effort)',
    'ends level with the back, chest on the pad: ace-incline-fly (coaching)',
  ],
  ours: [
    'the chest lifts a degree or so with the weights and the breath, the head in line with the spine',
    'he lies and stands as in the chest-supported row, so the bench stays put between them',
    'the weights swing in an upright plane through the shoulders, a hand ahead of them, so they end beside the ears',
    'shoulder blades move less than in a row (10 degrees each way): the arm does the work',
  ],
};

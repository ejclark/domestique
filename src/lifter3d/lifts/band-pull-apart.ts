/** Band pull-apart: long arms open from straight ahead to a T at chest height, until the band touches the chest. Hands hold the tube, its ends hang. */
import { limb, way, flat, legTo, hipsAt, hipOver } from './kit.ts';
import { facing, SIDES } from '../rig.ts';
import { mix, clamp, rad } from '../maths.ts';
import { glide, early, tail, braced } from './family-pulls.ts';

const PEL = facing(-2);
/** The band from fist to fist; once it would go into the chest it lies on it. */
const acrossChest = ({ grip: { L, R } }) => ({ points: [L.at, ...[0.075, 0.03, -0.03, -0.075].map((z) => [Math.min(L.at[0], Math.abs(z) > 0.05 ? -0.141 : -0.1425), L.at[1], z]), R.at] });
export default {
  id: 'band-pull-apart', starts: 'bottom', stands: true, still: ['feet', 'hips'],
  beat: { down: 2.4, turn: 0.2, up: 1.45, top: 0.4 },
  bench: null, kg: 0, muscles: ['rear-delts'],
  gear: [{ kind: 'band', at: acrossChest }, { kind: 'band', at: tail('L') }, { kind: 'band', at: tail('R') }],
  track: (s) => s.grip.L.at,
  work: (s, k) => clamp(0.3 + 0.7 * k),
  wrong: 'His elbows bend and it turns into a row.',
  pose(k, { push, breath, wrong = 0 }) {
    const arms: Loose = {}, legs: Loose = {}, open = mix(8, 81, mix(k, early(k), 0.25)), drop = mix(9, 8, k), lean = 1.4 + braced(k, { push: -push, breath }, { give: 2 });
    for (const s of SIDES) {
      const u = (d, low) => way(s, Math.cos(rad(d)) * Math.cos(rad(low)), -Math.sin(rad(low)), Math.sin(rad(d)) * Math.cos(rad(low)));
      const fore = open - 10 - 36 * wrong, f = u(fore, drop - 3); // wrong: the elbows bend and go back, as in a row
      arms[s] = limb(u(open + 14 * wrong, drop), f, { handle: way(s, -Math.sin(rad(fore)), 0, Math.cos(rad(fore))) });
      legs[s] = legTo(s, flat(s, 0, 0.13, 10));
    }
    return { hips: hipsAt(hipOver([0, 0.0715], 4, 6), PEL), pelvis: PEL, chest: facing(lean), head: facing(lean * 0.5 - 1.5), blades: glide(k, { from: -8, to: 18, up: 0, down: -5 }), arms, legs };
  },
  camera: { three: [-0.8, 0.45, 0.65] },
  sourced: [
    'palms down, hands at chest height all the way: fukunaga-pull-apart (effort), columbia-pull-apart',
    'long arms, the small elbow bend never changes: youdas-strap-rows (effort), columbia-pull-apart, catalyst-pull-apart',
    'ends when the band touches the chest, arms nearly in a T: columbia-pull-apart, catalyst-pull-apart (coaching)',
  ],
  ours: [
    'hands start a third wider than the shoulders, so the tube stretches about three times, not five',
    'shoulder blades close 8 degrees ahead to 18 back and settle 5 down, a little before the arms arrive',
    'the ribs lift 2 degrees as the arms open, and sink back as they close',
    'he holds the tube, so its ends hang from the fists',
  ],
};

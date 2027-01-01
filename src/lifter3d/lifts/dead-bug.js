/** Dead bug on the floor: the left leg and the right arm reach out long and come back; everything else, the lower back first, stays still. */
import { way, limb, openHand } from './kit.js';
import { facing, SIDES, sign } from '../rig.js';
import { mix, clamp, rad, smooth } from '../maths.js';
import { fingers } from './hands.js';
import { legBy, restingAt } from './family-core.js';

const HIPS = 0;
function reaching(k, breath, y, wrong = 0) {
  const pelvis = facing(84.8 + 0.8 * k - 15 * wrong), hips = [HIPS, y + 0.012 * wrong, 0], leg        = {}, arm        = {};
  for (const s of SIDES) {
    // the leg: the thigh goes down and the knee opens with it, a little later
    const go = s === 'L' ? k ** 1.03 : 0, thigh = 90 + 76 * go, bend = mix(90, 8, smooth(0.02, 1, go ** 1.15)), o = sign(s) * mix(-0.02, 0.03, go);
    const t = [Math.cos(rad(thigh)), Math.sin(rad(thigh)), o], d = thigh + bend, shin = [Math.cos(rad(d)), Math.sin(rad(d)), o];
    leg[s] = legBy(s, hips, pelvis, t, shin, [shin[1], -shin[0], sign(s) * 0.08], mix(16, 6, go));
    // the arm: straight up, then back past the head in one long arc; the other one wavers a degree to keep balance
    const back = s === 'R' ? k ** 0.97 : 0, u = 90 - 66 * back - (s === 'L' ? 1.2 * k : 0), out = mix(0.05, 0.16, back), e = mix(9, 7, back);
    const dir = (a, w) => [Math.cos(rad(a)), Math.sin(rad(a)), sign(s) * w], fore = dir(u - e, out - 0.06);
    arm[s] = { ...limb(dir(u, out), fore), ...openHand(fore, way(s, Math.sin(rad(u)) * 0.35, -Math.cos(rad(u)) * 0.35, -1), 0.14), level: undefined, blade: { up: 26 * back } };
  }
  return { hips, pelvis, chest: facing(90 + 0.1 * (1 - breath) + 7 * wrong), head: facing(99.3 + 0.3 * k), blades: { back: -2, up: 0 }, legs: leg, arms: arm };
}
const lying = (body) => restingAt(body, 'on-the-floor-still', (y) => reaching(0, 1, y), { bones: /spine|root|pelvis|clavicle|shoulder01/, from: [0, 0, 0], sunk: 0.008, start: 0.14 });
/** An empty hand with nothing to do: half open, fingers side by side. */
const LOOSE = { bend: [[11, 18, 10], [13, 20, 11], [15, 22, 12], [17, 25, 13]], near: 1, fan: 3, thumb: 0.35 };
export default {
  id: 'dead-bug', starts: 'top', still: ['hips'],
  beat: { down: 2.9, turn: 0.4, up: 1.9, top: 0.4 },
  bench: null, kg: 0, muscles: ['core'], gear: [{ kind: 'toes' }],
  track: (s) => s.joints.L.ankle,
  work: (s, k) => clamp(0.35 + 0.55 * k),
  wrong: 'His low back lifts off the floor.',
  pose: (k, { breath, body, wrong = 0 }) => reaching(k, breath, lying(body), wrong),
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, LOOSE), solved),
  camera: { front: [-1, 0.5, 0.0001] },
  sourced: [
    'the lower back stays down the whole way; that is the exercise (nasm-dead-bug, ace-dead-bug)',
    'the leg reaches out long and stops above the floor, 14 degrees over level, while the opposite arm reaches back past the head (nasm-dead-bug, ace-dead-bug)',
    'the other arm and leg stay put, knee over the hip (nasm-dead-bug, ace-dead-bug)',
  ],
  ours: [
    'the arm and the leg set off together, about two and a half seconds out; the knee opens a little after the thigh starts down',
    'the shoulder blade glides up with the reaching arm; the standing arm gives a degree',
    'one pair a rep, left leg and right arm; the other pair is the same turned over',
  ],
};

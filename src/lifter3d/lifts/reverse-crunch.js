/** Reverse crunch on the floor: the belly rolls the pelvis up toward the ribs, one piece of the back after the other; the legs only come along. */
import { facing, SIDES, sign } from '../rig.js';
import { mix, clamp, rad, smooth } from '../maths.js';
import { fingers } from './hands.js';
import { legBy, restingAt, hipsUnder, armDown } from './family-core.js';

const NECK = 0.5; // the base of the neck along the floor: it stays put
// how the bend is shared up the back: near the pelvis first, then piece by piece higher
const LOW = [0.25, 0.68, 0.94, 1, 1], ALL = [0.1, 0.36, 0.64, 0.88, 1];
const legsOf = (hips, pelvis, turned, bend) => Object.fromEntries(SIDES.map((s) => {
  const a = 90 - turned, t = [Math.cos(rad(a)), Math.sin(rad(a)), -sign(s) * 0.04], d = a + bend, shin = [Math.cos(rad(d)), Math.sin(rad(d)), -sign(s) * 0.05]; // a: the thigh's way off the floor; the shin folds back from it
  return [s, legBy(s, hips, pelvis, t, shin, [shin[1], -shin[0], sign(s) * 0.05], 24)];
}));
function curled(k, push, body, y, wrong = 0) {
  // the pelvis leads, the thighs follow it
  const roll = 46.5 * k ** 0.92 * (1 - wrong), pelvis = facing(84 + roll), chest = facing(89 + 3.2 * k ** 1.3 - 0.8 * push), base = { pelvis, chest, head: facing(98.5 + 0.7 * push), curve: LOW.map((v, i) => mix(v, ALL[i], k)), blades: { back: 0, up: -2 - 2 * push } };
  const arms = Object.fromEntries(SIDES.map((s) => [s, armDown(s, NECK - 0.6, 0.275, { y: 0.042 })]));
  const legs0 = legsOf([0, 0, 0], pelvis, 0, 90), hips = hipsUnder(body, [NECK, y, 0], { ...base, arms, legs: legs0 });
  return { ...base, hips, arms, legs: legsOf(hips, pelvis, mix(2, 33, k ** 1.1), mix(90, 99, k)) };
}
const lying = (body) => restingAt(body, 'on-the-floor', (y) => curled(0, 0, body, y), { bones: /spine|root|pelvis|clavicle|shoulder01/, from: [0, 0, 0], sunk: 0.006, start: 0.14 });
/** Fingers side by side, flat on the floor. */
const FLAT = { bend: [3, 9, 6], near: 0.75, thumb: 0.15 };
export default {
  id: 'reverse-crunch', starts: 'bottom', still: [],
  beat: { down: 2.4, turn: 0.2, up: 1.3, top: 0.45 },
  bench: null, kg: 0, muscles: ['core'], gear: [{ kind: 'toes' }],
  track: (s) => s.joints.hips,
  work: (s, k) => clamp(0.35 + 0.6 * smooth(0, 0.7, k)),
  wrong: 'His hips stay down and only his legs come over.',
  pose: (k, { push, body, wrong }) => curled(k, push, body, lying(body), wrong),
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, FLAT), solved),
  camera: { front: [-1, 0.45, 0.0001] },
  sourced: [
    'the pelvis curls toward the ribs and the lower back rounds 38 degrees; head and shoulders stay down (ace-reverse-crunch, healthline-reverse-crunch, goodrx-reverse-crunch)',
    'the knee bend stays about 90 (9 degrees more at the top) and the knees stop over the hips on the way down, so nothing swings (ace-reverse-crunch, healthline-reverse-crunch)',
  ],
  ours: [
    'the hips clear the floor by about 12 cm, a fist and a thumb, and the knees come in over the chest; the base of the neck does not move',
    'the back peels off from the bottom up; the thighs trail the pelvis a little',
    'arms along the floor, palms down, a light press; his head tips back a little to rest on the floor',
  ],
};

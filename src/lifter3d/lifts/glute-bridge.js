/** Glute bridge on the floor: feet and shoulders stay down, the hips rise from just off the floor until knees, hips and shoulders are one straight slope. */
import { flat, onBall, legTo } from './kit.js';
import { facing, SIDES } from '../rig.js';
import { mix, smooth } from '../maths.js';
import { hipsUnder, armDown } from './family-core.js';
import { brace } from './family-hinges.js';
import { fingers } from './hands.js';

const NECK = 0.5, FEET = NECK - 0.845; // the base of the neck and the ankles along the floor: both stay put
function bridge(k, push, breath, body, wrong = 0) {
  const b = brace(breath, push * (1 - k)), lean = mix(94, 117.5, k);
  const trunk = { pelvis: facing(lean + 1 + 1.5 * k), chest: facing(lean - 6 * k + 0.8 * b.ribs - 1 - 0.6 * b.give), head: facing(mix(96, 79, k ** 0.9) + 0.7 * push), blades: { back: mix(2, 9, k), up: -4 - 2 * push } };
  const arms        = {}, legs        = {};
  for (const s of SIDES) { arms[s] = armDown(s, NECK - 0.6, 0.275, { y: 0.05 }); legs[s] = legTo(s, wrong ? onBall(s, FEET - 0.134, 0.135, 24 * wrong * k, { toes: s === 'L' ? 8 : 10 }) : flat(s, FEET, 0.135, s === 'L' ? 8 : 10), { ahead: 0.5, up: 1, apart: 0.05 }); }
  return { ...trunk, hips: hipsUnder(body, [NECK, 0.1, 0], { ...trunk, arms, legs }), arms, legs };
}
export default {
  id: 'glute-bridge', starts: 'bottom', still: ['feet'],
  beat: { down: 2.2, turn: 0.2, up: 1.2, top: 0.8 },
  bench: null, kg: 0, muscles: ['glutes'], gear: [{ kind: 'toes' }],
  rest: [{ bones: /spine0[123]|clavicle|shoulder01|neck/, from: [0, 0, 0], up: [0, 1, 0], sunk: 0.008 }], // his shoulders and upper back on the floor
  track: (s) => s.joints.hips,
  work: (s, k) => mix(0.4, 1, smooth(0, 1, k)),
  wrong: 'His heels lift and he pushes with his toes.',
  pose: (k, { push = 0, breath = 1, body, wrong = 0 }) => bridge(k, push, breath, body, wrong),
  hands: (rig, solved) => SIDES.reduce((b, s) => fingers(rig, b, s, { bend: [4, 10, 6], near: 0.8, thumb: 0.1, flat: -20 }), solved),
  camera: { front: [-1, 0.45, 0.0001] },
  sourced: [
    'at the top knees, hips and shoulders are one straight slope and the back does not arch (ace-glute-bridge, nasm-floor-bridge)',
    'feet flat right under the knees, so the shins are upright at the top; heels pressed down (nasm-floor-bridge, bridge-review)',
    'the hips come down until they almost touch the floor (ace-glute-bridge)',
  ],
  ours: [
    'the slope is 23 degrees on this body: its shins are long, so its knees stand higher than the drawing\'s',
    'the base of the neck stays put; the upper back rolls up off the floor onto the shoulders, and the head stays down',
    'arms along the floor, palms down, a light press; a pause at the top, chosen by eye',
  ],
};

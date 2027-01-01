/** Seated band row: sitting tall on the floor, band round the middle of both shoes; elbows go back past the ribs, forearms in line with the band. */
import { handle, meets } from './where.ts';
import { limb, swung, way } from './kit.ts';
import { facing, planted, SIDES, sign } from '../rig.ts';
import { mix, clamp, add, mul, dot } from '../maths.ts';
import { glide, early, braced } from './family-pulls.ts';

const HEEL = -0.842, OUT = 0.105; // the ankles, along the floor and out from the middle
const FLOOR = { bones: /root|pelvis|upperleg|fold/, from: [0, 0, 0], up: [0, 1, 0], sunk: 0.004 };
/** Where the band crosses each sole: outside edge, then inside edge. */
const sole = (s) => [0.052, -0.045].map((o) => [HEEL - 0.088, 0.162, sign(s) * (OUT + o)]);
export default {
  id: 'band-row', starts: 'bottom', still: ['feet', 'hips'], once: true,
  beat: { down: 2.2, turn: 0.2, up: 1.25, top: 0.4 },
  bench: null, rest: [FLOOR], kg: 0, muscles: ['back'],
  gear: [
    ...SIDES.flatMap((s) => handle(s, sole(s)[0])),
    { kind: 'band', at: ({ grip: { L, R } }) => ({ points: [meets(L, sole('L')[0]), ...sole('L'), ...sole('R').reverse(), meets(R, sole('R')[0])], slack: 0.9 }) },
  ],
  work: (s, k) => clamp(0.35 + 0.65 * k),
  wrong: 'He rocks back to drag the band.',
  pose(k, { push, breath, wrong = 0 }) {
    const arms: Loose = {}, legs: Loose = {}, swing = mix(67, -33 + 10 * wrong, mix(k, early(k), 0.2)), lean = mix(-2, 1, k) + braced(k, { push: -push, breath }, { give: 2 }) + 14 * wrong;
    for (const s of SIDES) {
      const f = swung(s, mix(74, 93, k), mix(-6, -9, k)), down = way(s, 0, -1, 0);
      arms[s] = limb(swung(s, swing, mix(3, 14, k)), f, { handle: add(down, mul(f, -dot(down, f))) });
      legs[s] = { ankle: [HEEL, 0.074, sign(s) * OUT], pole: [0, 1, sign(s) * 0.12], foot: planted(s, 6, -76) };
    }
    return { hips: [0, 0.12, 0], pelvis: facing(4 + 7 * wrong), chest: facing(lean), head: facing(lean * 0.5 - 0.5), blades: glide(k, { from: -13, to: 17, up: 1, down: -4 }), arms, legs };
  },
  camera: { front: [-0.95, 0.5, -0.45] },
  sourced: [
    'sits tall and still, knees a little bent: ace-machine-row, mayo-band-row (coaching)',
    'elbows close to the sides, just past the body: vasconcelos-row-angle (effort), ace-machine-row, lifetime-row',
  ],
  ours: [
    'hands end beside the lower ribs with the forearms about level',
    'the trunk goes from 2 or 3 degrees toward the feet to 2 back against the band, breath included; shoulder blades reach 13 degrees forward and come 17 back',
    'band crosses both soles at the middle of the shoes, handles upright, palms facing',
  ],
};

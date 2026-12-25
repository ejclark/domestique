/** Seated band row: sitting tall on the floor, band round the middle of both shoes; elbows go back past the ribs, forearms in line with the band. */
import { facing, limb, swung, planted, mix, clamp, SIDES, sign, add, mul, dot, way } from './kit.js';
import { glide, early } from './family-pulls.js';

const HEEL = -0.835, OUT = 0.105; // the ankles, along the floor and out from the middle
const FLOOR = { bones: /root|pelvis|upperleg01/, from: [0, 0, 0], up: [0, 1, 0], sunk: 0.004 };
/** Where the band crosses each sole: outside edge, then inside edge. */
const sole = (s) => [0.052, -0.045].map((o) => [HEEL - 0.088, 0.162, sign(s) * (OUT + o)]);
export default {
  id: 'band-row', starts: 'bottom', still: ['feet', 'hips'], once: true,
  beat: { down: 2.2, turn: 0.2, up: 1.25, top: 0.4 },
  bench: null, rest: [FLOOR], kg: 0, muscles: ['back'],
  gear: [
    ...SIDES.map((s) => ({ kind: 'towel', at: ({ grip }) => ({ at: grip[s].at, axis: grip[s].axis, long: 0.125, r: 0.0145 }) })),
    { kind: 'band', at: ({ grip: { L, R } }) => ({ points: [L.at, ...sole('L'), ...sole('R').reverse(), R.at], slack: 0.9 }) },
  ],
  work: (s, k) => clamp(0.35 + 0.65 * k),
  pose(k, { push }) {
    const arms = {}, legs = {}, swing = mix(67, -22, mix(k, early(k), 0.2));
    for (const s of SIDES) {
      const f = swung(s, mix(74, 90, k), mix(-6, -7, k)), down = way(s, 0, -1, 0);
      arms[s] = limb(swung(s, swing, mix(3, 15, k)), f, { handle: add(down, mul(f, -dot(down, f))) });
      legs[s] = { ankle: [HEEL, 0.074, sign(s) * OUT], pole: [0, 1, sign(s) * 0.12], foot: planted(s, 6, -76) };
    }
    return { hips: [0, 0.12, 0], pelvis: facing(4), chest: facing(mix(-3, 1, k) + 0.5 * push), head: facing(mix(-3, 0, k)), blades: glide(k, { from: -13, to: 17, up: 1, down: -4 }), arms, legs };
  },
  camera: { front: [-0.95, 0.5, -0.45] },
  sourced: [
    'sits tall and still, knees a little bent: ace-machine-row, mayo-band-row (coaching)',
    'elbows close to the sides, just past the body: vasconcelos-row-angle (effort), ace-machine-row, lifetime-row',
  ],
  ours: [
    'hands end beside the lower ribs with the forearms level, in line with the band',
    'the trunk gives 2 degrees over the rep; shoulder blades reach 13 degrees forward and come 17 back',
    'band crosses both soles at the middle of the shoes, handles upright, palms facing',
  ],
};

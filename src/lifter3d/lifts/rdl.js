/** Dumbbell Romanian deadlift: the hips go back over the heels, the back stays one flat piece, the dumbbells slide down the front of the legs. */
import { SIDES, facing, mix, smooth, fold, shinsFront, rope, hug, offBell, legTo, flat, hipsAt, hipOver, SOLE } from './family-hinges.js';

const ANKLE = [0, SOLE];
function pose(k, clear, push = 0) {
  const f = fold(k), hip = hipOver(ANKLE, f.shin, f.thigh), arms = {}, legs = {};
  const pelvis = facing(-(f.lean + 1.5 * k - 1.5 * push * (1 - k))), chest = facing(-(f.lean - 2 * k - push)), head = facing(-(f.lean - mix(0, 9, smooth(0.1, 1, k))));
  for (const s of SIDES) { arms[s] = rope(s, (y) => shinsFront(y, hip, ANKLE, f.shin), { clear, out: 0.186, pole: [0.9, 0, 0.35] }); legs[s] = legTo(s, flat(s, 0, 0.125, s === 'L' ? 9 : 12)); }
  return { hips: hipsAt(hip, pelvis), pelvis, chest, head, blades: { back: mix(9, 3, k), up: mix(-6, -4, k) }, arms, legs };
}
export default {
  id: 'rdl', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.2, turn: 0.2, up: 1.4, top: 0.45 },
  bench: null, kg: 22, gear: [{ kind: 'bell', hand: 'L' }, { kind: 'bell', hand: 'R' }], muscles: ['hamstrings', 'glutes'],
  work: (s) => { const j = s.joints; return Math.min(Math.abs(j.neck[0] - j.hips[0]) / 0.42, 1); },
  pose(k, { push = 0, body }) {
    const clear = hug(body, 'rdl', pose, (p, s) => Math.min(offBell(p, s.grip.L), offBell(p, s.grip.R)));
    return pose(k, clear(k), push);
  },
  camera: {},
  sourced: [
    'Knees keep a small bend (14 to 26 degrees here), the hips do the traveling, the back stays flat, stand tall with no lean back: ace-rdl, nasm-db-rdl',
    'The hips fold about 95 degrees at the bottom; filmed trained men averaged 80 with a wide spread: lee-rdl-2018',
    'Shins end close to upright: ace-rdl, nfpt-kickstand. Hands stop between the knees and the middle of the shins: ace-rdl, nasm-db-rdl',
  ],
  ours: [
    'The dumbbells slide under a centimetre and a half off the legs, worked out from this body\'s own skin (hug)',
    'The knees unlock and the hips go first, the trunk tips after; coming up the chest leads and the hips come through last',
    'Handles turned about 17 degrees so the little finger ends lie beside the thighs; shoulder blades set down and a little back',
    'Eyes on the floor ahead, so the neck opens about 7 degrees at the bottom',
  ],
};

/** EZ-bar Romanian deadlift: the dumbbell hinge with one bar, hands on its outer bends just outside the legs, sliding down thighs and shins. */
import { SIDES, facing, mix, smooth, fold, shinsFront, rope, hug, offBar, ezBar, SLOPE, legTo, flat, hipsAt, hipOver, SOLE } from './family-hinges.js';

const ANKLE = [0, SOLE];
function pose(k, clear, push = 0) {
  const f = fold(k, { low: { knee: 27, lean: 70 } }), hip = hipOver(ANKLE, f.shin, f.thigh), arms = {}, legs = {};
  const pelvis = facing(-(f.lean + 1.5 * k - 1.5 * push * (1 - k))), chest = facing(-(f.lean - 2 * k - push)), head = facing(-(f.lean - mix(0, 9, smooth(0.1, 1, k))));
  for (const s of SIDES) { arms[s] = rope(s, (y) => shinsFront(y, hip, ANKLE, f.shin), { clear, out: 0.205, pole: [0.9, 0, 0.35], handle: [0, -SLOPE, 1] }); legs[s] = legTo(s, flat(s, 0, 0.115, s === 'L' ? 9 : 12)); }
  return { hips: hipsAt(hip, pelvis), pelvis, chest, head, blades: { back: mix(9, 3, k), up: mix(-6, -4, k) }, arms, legs };
}
export default {
  id: 'ez-rdl', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.3, turn: 0.2, up: 1.5, top: 0.45 },
  bench: null, kg: 25, gear: [{ kind: 'bar', at: (s) => ezBar(s) }], muscles: ['hamstrings', 'glutes'],
  work: (s) => { const j = s.joints; return Math.min(Math.abs(j.neck[0] - j.hips[0]) / 0.42, 1); },
  pose(k, { push = 0, body }) {
    const clear = hug(body, 'ez-rdl', pose, (p, s) => offBar(p, ezBar(s)), { from: -0.06 });
    return pose(k, clear(k), push);
  },
  camera: {}, sourced: [], ours: [],
};

/** EZ-bar Romanian deadlift: the dumbbell hinge with one bar, hands on its outer bends just outside the legs, sliding down thighs and shins. */
import { fold, hinged, shinsFront, rope, hug, offBar, ezBar, SLOPE, rounded } from './family-hinges.ts';
import { SIDES } from '../rig.ts';
import { legTo, flat, hipsAt, hipOver, SOLE } from './kit.ts';
import { smooth } from '../maths.ts';

const ANKLE = [0, SOLE];
function pose(k, clear, push = 0, breath = 1, wrong = 0) {
  const f = fold(k, { low: { knee: 26, lean: 79 } }), hip = hipOver(ANKLE, f.shin, f.thigh), arms: Loose = {}, legs: Loose = {};
  const trunk = { ...hinged(f.lean, k, { push, breath }) }, bent = wrong * smooth(0, 0.6, k); if (bent) Object.assign(trunk, rounded(trunk, bent));
  for (const s of SIDES) { arms[s] = rope(s, (y) => shinsFront(y, hip, ANKLE, f.shin), { clear, out: 0.205, pole: [1, 0, 0.12], handle: [0, -SLOPE, 1] }); legs[s] = legTo(s, flat(s, 0, 0.115, s === 'L' ? 9 : 12)); }
  return { hips: hipsAt(hip, trunk.pelvis), ...trunk, arms, legs };
}
export default {
  id: 'ez-rdl', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.3, turn: 0.2, up: 1.5, top: 0.45 },
  bench: null, kg: 25, gear: [{ kind: 'bar', at: (s) => ezBar(s) }], muscles: ['hamstrings', 'glutes'],
  work: (s) => { const j = s.joints; return Math.min(Math.abs(j.neck[0] - j.hips[0]) / 0.42, 1); },
  wrong: 'His back rounds to get lower.',
  pose(k, { push = 0, breath = 1, body, wrong = 0 }) {
    const clear = hug(body, 'ez-rdl', pose, (p, s) => offBar(p, ezBar(s)), { from: -0.06 });
    return pose(k, clear(k), push, breath, wrong);
  },
  camera: {}, 
  sourced: [
    'Knees keep a small bend, the hips do the traveling, the back stays flat, stand tall with no lean back; hands stop between the knees and the middle of the shins: ace-rdl, nasm-bar-rdl',
    'The hips fold further than the 80 degrees filmed trained men averaged, inside their wide spread: lee-rdl-2018',
  ],
  ours: [
    'One hinge for bar and dumbbells (hinged): blades drawn down and back, the chest a few degrees prouder than the hips, ribs full before the way down',
    'Hands on the outer bends of the bar, 41 centimetres apart, just outside the legs; the bar slides about a centimetre off the skin, worked out from this body (hug)',
  ],
};

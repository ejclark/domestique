/** Dumbbell Romanian deadlift: the hips go back over the heels, the back stays one flat piece, the dumbbells slide down the front of the legs. */
import { fold, hinged, shinsFront, rope, hug, offBell, HEAD } from './family-hinges.ts';
import { SIDES, facing } from '../rig.ts';
import { legTo, flat, hipsAt, hipOver, SOLE } from './kit.ts';

const ANKLE = [0, SOLE];
/** Degrees his back bends in the mistake, from his hips to between his shoulders. */
const ROUND = 62;
/** The mistake: his hips and knees do what they do in a good rep, and the back itself bends: the pelvis tips less, the chest and the head hang over, the shoulder blades let go. */
const rounded = (trunk, lean, r) => ({ ...trunk, pelvis: facing(-(lean - r * 0.45)), chest: facing(-(lean + r * 0.55)), head: facing(-(lean + r * 0.75)), curve: [0.16, 0.4, 0.62, 0.84, 1], blades: { back: -4, up: 0 } });
/** wrong: 0..1 into the mistake. */
function pose(k, clear, push = 0, breath = 1, wrong = 0) {
  const f = fold(k, { low: { shin: -6, knee: 25, lean: 80 } }), hip = hipOver(ANKLE, f.shin, f.thigh), arms: Loose = {}, legs: Loose = {};
  const flatBack = hinged(f.lean, k, { push, breath }), r = ROUND * wrong * Math.min(1, k * 1.25), trunk = r ? rounded(flatBack, f.lean, r) : flatBack;
  for (const s of SIDES) { arms[s] = rope(s, (y) => shinsFront(y, hip, ANKLE, f.shin), { clear, out: 0.222, handle: [0.8, 0, 1], pole: [1, 0, 0.12] }); legs[s] = legTo(s, flat(s, 0, 0.125, s === 'L' ? 9 : 12)); }
  return { hips: hipsAt(hip, trunk.pelvis), ...trunk, arms, legs };
}
export default {
  id: 'rdl', starts: 'top', stands: true, still: ['feet'],
  beat: { down: 2.2, turn: 0.2, up: 1.4, top: 0.45 },
  bench: null, kg: 22, gear: [{ kind: 'bell', hand: 'L', r: HEAD.r }, { kind: 'bell', hand: 'R', r: HEAD.r }], muscles: ['hamstrings', 'glutes'],
  work: (s) => { const j = s.joints; return Math.min(Math.abs(j.neck[0] - j.hips[0]) / 0.42, 1); },
  wrong: 'His back rounds to reach down.',
  pose(k, { push = 0, breath = 1, body, wrong = 0 }) {
    const clear = hug(body, 'rdl', pose, (p, s) => Math.min(offBell(p, s.grip.L), offBell(p, s.grip.R)));
    return pose(k, clear(k), push, breath, wrong);
  },
  camera: {},
  sourced: [
    'Knees keep a small bend (17 to 25 degrees here), the hips do the traveling, the back stays flat, stand tall with no lean back: ace-rdl, nasm-db-rdl',
    'The hips fold about 110 degrees at the bottom; filmed trained men averaged 80 with a wide spread: lee-rdl-2018',
    'Shins end close to upright: ace-rdl, nfpt-kickstand. Hands stop between the knees and the middle of the shins: ace-rdl, nasm-db-rdl',
  ],
  ours: [
    'The dumbbells slide under a centimetre and a half off the legs, worked out from this body\'s own skin (hug)',
    'Arms hang nearly straight, elbows turned back. The hips go 27 centimetres behind the heels\' line and the shins tip back a few degrees, so the weight stays over the middle of the feet',
    'The knees unlock and the hips go first, the trunk tips after; coming up the chest leads and the hips come through last',
    'Handles turned about 39 degrees so the little finger ends lie beside the thighs; shoulder blades drawn down and back all rep, the chest a few degrees prouder than the hips, so the upper back never rounds',
    'Eyes on the floor ahead, so the neck opens about 10 degrees at the bottom',
  ],
};

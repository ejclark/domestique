/**
 * The goblet hold that works on a dialed dumbbell. Its plates are thin and wide, so there is no thick head to cup: the palms go
 * side by side under the top one, heels together, the fingers hook over its front edge, the thumbs over its sides, and the near edge rests on his breastbone.
 * Fitted to his skin and the plates (tools/lifter3d/cup.mts): hands and arms touch metal, none goes in. Ours, no source: Eric's own words for his
 * weights were that only one hand fits on the handle and that the palms get about half under the plates.
 */
import { add, sub, mul, turn, rad } from './maths.ts';
import { SIDES, sign } from './rig.ts';
import { fingers } from './lifts/hands.ts';
import { SLOTS } from './dial-stack.ts';

/** In the chest's own terms, from the middle between his shoulders. bell: up and ahead, lean: its top back toward him, degrees. hand: how far to the side, along the fingers and under the plate the wrist sits, which way the fingers point (in: toward the middle), tilt, elbow: which way it points. */
export const CUP = { bell: [-0.12, 0.2135] as [number, number], lean: 6, side: 0.0334, along: 0.0188, under: 0.0382, turn: 18.5, tilt: 9.4, elbow: [1.0221, -0.6025, -1.1293], bend: [37.1, 56.7, 49.2], thumb: [1, 0, 1], flat: 31.8, beside: 16.6 };
/** Where the dumbbell and each hand go for a chest turned like this, from the middle between the shoulders. */
export function cupAt(chest, c = CUP) {
  const own = (o, u, a) => turn(chest, [o, u, a]), l = rad(c.lean), f = rad(c.turn), t = rad(c.tilt), axis = own(0, Math.cos(l), -Math.sin(l)), ahead = own(0, Math.sin(l), Math.cos(l)), at = own(0, ...c.bell);
  const hand = (s) => {
    const o = sign(s), out = own(o, 0, 0), flat = add(mul(ahead, Math.cos(f)), mul(out, Math.sin(f))), across = add(mul(out, Math.cos(f)), mul(ahead, -Math.sin(f)));
    return { wrist: add(add(at, mul(axis, SLOTS[0].at - c.under)), add(mul(across, c.side), mul(flat, c.along))), point: add(mul(flat, Math.cos(t)), mul(axis, Math.sin(t))), palm: add(mul(axis, Math.cos(t)), mul(flat, -Math.sin(t))), pole: own(o * c.elbow[0], c.elbow[1], c.elbow[2]) };
  };
  return { at, axis, L: hand('L'), R: hand('R') };
}
/** The goblet squat held this way; any other lift as it is. */
export function dialCup(lift, c = CUP) {
  if (lift.id !== 'goblet-squat') return lift;
  return { ...lift,
    pose(k, clock) {
      const p = lift.pose(k, clock), cup = cupAt(p.chest, c), arms = Object.fromEntries(SIDES.map((s) => { const h = cup[s]; return [s, { ...p.arms[s], wrist: (S) => add(add(S, turn(p.chest, [-sign(s) * WIDE, 0, 0])), h.wrist), pole: h.pole, handle: null, level: 1, curl: 0.2, hand: { point: h.point, palm: h.palm } }]; }));
      return { ...p, arms };
    },
    gear: lift.gear.map((g) => (g.kind === 'bell' ? { ...g, r: SLOTS[0].r, at: (s) => { const { chest } = s, cup = cupAt(chest, c), J = s.joints, m = mul(add(J.L.wrist, J.R.wrist), 0.5), h = mul(add(cup.L.wrist, cup.R.wrist), 0.5); return { at: add(m, sub(cup.at, h)), axis: cup.axis }; } } : g)),
    hands: (rig, solved) => ({ ...SIDES.reduce((b, s) => fingers(rig, b, s, { bend: c.bend, near: 1, thumb: c.thumb, flat: c.flat, beside: c.beside }), solved), chest: solved.bones[rig.at.spine01].q }),
  };
}
/** Half his shoulders' width, joint to joint. */
const WIDE = 0.2125;

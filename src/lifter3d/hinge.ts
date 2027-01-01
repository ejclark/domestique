/**
 * Which way a knee or an elbow opens while the limb is nearly straight. The plane through hip, knee and ankle tells it well while the joint is
 * bent, and hardly at all near straight: there a centimetre to the side turns the whole plane, and his thigh and shin (or his arm) roll with it.
 * A real hinge is part of the bone above it: it keeps the way it had when last well bent.
 */
import { add, mul, unit, sub, lerp, smooth, swing, turn, qinv } from './maths.ts';
import { SIDES } from './rig.ts';

/** Degrees of bend: from `sure` up the joint tells its own way, under `lost` it only keeps what it had. */
export const TOLD = { lost: 20, sure: 40 };
const LIMBS = { legs: { up: 'hip', mid: 'knee', bend: 'kneeBend', on: 'root' }, arms: { up: 'shoulder', mid: 'elbow', bend: 'elbowBend', on: 'spine01' } };

/** Along one rep: for each joint, how bent it is and which way its hinge lies, in the terms of the part it hangs on. solved(k) must be the pose with nothing steadied. */
function along(rig, solved, n = 30) {
  const at = Array.from({ length: n + 1 }, (_, i) => solved(i / n)), out: Loose = {};
  for (const [limbs, j] of Object.entries(LIMBS)) for (const s of SIDES) {
    const rows = at.map((x, i) => { const own = qinv(x.bones[rig.at[j.on]].q); return { k: i / n, bend: x.off[s][j.bend], u: turn(own, unit(sub(x.joints[s][j.mid], x.joints[s][j.up]))), n: turn(own, x.hinge[s][j.mid]) }; });
    const ends = []; // the places where it goes from well bent to nearly straight, or back
    for (let i = 0; i < n; i++) { const [a, b] = [rows[i], rows[i + 1]], in_ = a.bend >= TOLD.sure; if (in_ === b.bend >= TOLD.sure) continue; const t = (TOLD.sure - a.bend) / (b.bend - a.bend); ends.push({ k: a.k + (b.k - a.k) * t, before: in_, u: unit(lerp(a.u, b.u, t)), n: unit(lerp(a.n, b.n, t)) }); }
    out[limbs + s] = ends;
  }
  return out;
}
/** The way kept from the nearest place where it was well bent, carried along with the bone; between two such places, from one to the other. */
function kept(ends, k, u) {
  const carry = (e) => turn(swing(e.u, u), e.n), a = ends.filter((e) => e.before && e.k <= k).pop(), b = ends.find((e) => !e.before && e.k >= k);
  if (a && b) return unit(lerp(carry(a), carry(b), smooth(a.k, b.k, k)));
  const one = a ?? b ?? ends[0]; return one ? carry(one) : null; // never well bent in this lift: nothing to keep, it stays as the lift's file has it
}
/**
 * steady(solvedAt) -> (pose, k, { off, late: how far behind the right hand is }) the same pose with its hinges kept. solvedAt(k, off): the bare pose, off 0 done right, 1 the lift's mistake.
 */
export function steady(rig, solvedAt) {
  const found: Loose = {}, rep = (off) => (found[off] ??= along(rig, (k) => solvedAt(k, off)));
  return (pose, k, { off = 0, late = 0 }: { off?: number; late?: number } = {}) => {
    const out = { ...pose };
    for (const limbs of Object.keys(LIMBS)) out[limbs] = Object.fromEntries(SIDES.map((s) => {
      const at = limbs === 'arms' && s === 'R' ? Math.max(k - late, 0) : k;
      const hinge = (told, bend, u, on) => {
        const sure = smooth(TOLD.lost, TOLD.sure, bend); if (sure === 1) return told;
        const own = turn(qinv(on), unit(u)), [right, wrong] = [off < 1 ? kept(rep(0)[limbs + s], at, own) : null, off > 0 ? kept(rep(1)[limbs + s], at, own) : null], keep = right && wrong ? unit(lerp(right, wrong, off)) : wrong ?? right;
        return keep ? unit(add(mul(told, sure), mul(turn(on, keep), 1 - sure))) : told;
      };
      return [s, { ...pose[limbs][s], hinge }];
    }));
    return out;
  };
}

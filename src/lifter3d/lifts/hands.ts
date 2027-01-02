/** Hands that hold something other than a handle: fingers side by side and bent by the joint, put on after the rig has solved the body. */
import { add, sub, turn, qmul, about, slerp, NONE, dot, unit, len } from '../maths.ts';
import { sign } from '../rig.ts';

/**
 * Bend a hand's fingers. bend: degrees at the three joints, the same for all four or one list a finger; near 0..1: how closely the
 * fingers lie side by side; thumb 0..1: how far it comes across the palm; flat: degrees the thumb swings from in front of the palm to beside it, for a hand
 * that lies on something; beside: degrees it is turned in to lie along the first finger. Answers the solved body with new finger bones.
 */
export function fingers(rig, solved, s, { bend = [20, 30, 15], near = 0.8, thumb = 0.35, fan = 0, flat = 0, beside = 0 }: { bend?: any; near?: number; thumb?: number|number[]; fan?: number; flat?: number; beside?: number } = {}) {
  const { hand } = rig[s], o = sign(s), W = solved.bones[rig.at[`wrist.${s}`]], H = W.q, bones = [...solved.bones];
  for (let n = 1; n <= 5; n++) {
    let at = add(W.p, turn(H, sub(rig.head(`finger${n}-1.${s}`), rig.head(`wrist.${s}`)))), all = 0;
    for (let k = 1; k <= 3; k++) {
      const name = `finger${n}-${k}.${s}`; let q;
      if (n === 1) q = qmul(H, qmul(qmul(about(hand.palm, o * beside), about(hand.point, o * flat)), slerp(NONE, hand.thumb[k - 1], Array.isArray(thumb) ? thumb[k - 1] : thumb)));
      else { all += (Array.isArray(bend[0]) ? bend[n - 2] : bend)[k - 1]; q = qmul(H, qmul(about(hand.row, o * all), qmul(about(hand.palm, o * fan * (n - 3.5)), slerp(NONE, hand.close[n - 2], near)))); }
      bones[rig.at[name]] = { p: at, q };
      if (k < 3) at = add(at, turn(q, sub(rig.head(`finger${n}-${k + 1}.${s}`), rig.head(name))));
    }
  }
  return { ...solved, bones };
}
/** Where a fingertip is. */
export const tip = (rig, solved, s, n) => { const i = rig.at[`finger${n}-3.${s}`], b = rig.bones[i]; return add(solved.bones[i].p, turn(solved.bones[i].q, sub(b.tail, b.head))); };
void dot; void unit; void len;

/**
 * How far each joint of a person goes, degrees, and what a solved pose asks of each. Numbers only, so a test can hold every lift to it.
 * `source` is an average out of a table, so a trained person or a joint pressed by a load goes past it: `ours` is what we add, and why.
 */
import { sub, mul, dot, cross, len, unit, square, turn, qmul, qinv, clamp, deg, between } from '../../src/lifter3d/maths.ts';

export const FROM = {
  cdc: 'CDC Normal Joint Range of Motion Study, men 20 to 44, means: https://archive.cdc.gov/www_cdc_gov/ncbddd/jointrom/index.html',
  dva: 'Australian Department of Veterans\' Affairs, Table 3.5.1, average ranges',
};
const LOAD = 'his own weight or the bar presses the joint further than the free swing the table measured';
const limit = (joint, way, source, from, ours = 0, why = '') => ({ joint, way, source, from, ours, why, most: source + ours });
/** Every limit: the larger of the two tables' values, plus our own named allowance. */
export const JOINTS = {
  shoulderUp: limit('shoulder', 'lifts', 168.8, 'cdc', 8, 'the table is without a load; a weight held overhead brings the arm nearly upright'),
  shoulderBack: limit('shoulder', 'goes behind him', 40, 'dva', 10, 'read against the ribs, so the blade sliding back is in it'),
  shoulderAcross: limit('shoulder', 'crosses in front', 30, 'dva', 15, 'the table has the arm hanging; held in front it crosses further'),
  shoulderOut: limit('shoulder', 'turns out', 90, 'dva', 10, 'read against the ribs, so the blade tipping back is in it'),
  shoulderIn: limit('shoulder', 'turns in', 40, 'dva', 35, 'read against the ribs, so the blade tipping forward is in it, and what counts as not turned shifts a few degrees with the arm in the air; a press ending with the elbows pointing out asks about 65'),
  elbowBend: limit('elbow', 'folds', 144.6, 'cdc', 3.4, 'the weight folds it onto the muscle'),
  palmUp: limit('forearm', 'turns palm up', 85, 'cdc', 10, 'the wrist itself gives a little turn under a handle'),
  palmDown: limit('forearm', 'turns palm down', 76.9, 'cdc', 13, 'the wrist itself gives a little turn under a handle'),
  armOut: limit('straight arm', 'turns out', 90 + 85, 'dva', 0, 'shoulder and forearm together, dva and cdc'),
  armIn: limit('straight arm', 'turns in', 40 + 76.9, 'dva', 0, 'shoulder and forearm together, dva and cdc'),
  wristBack: limit('wrist', 'bends back', 60, 'dva', 20, LOAD),
  wristDown: limit('wrist', 'bends palm down', 70, 'dva'),
  wristThumb: limit('wrist', 'tips to the thumb', 20, 'dva', 10, 'the handle lies 18 degrees aslant in this hand, so holding it square to the forearm already reads 18'),
  wristLittle: limit('wrist', 'tips to the little finger', 30, 'dva', 5, 'read from the middle finger\'s knuckle, not from the line the table uses'),
  hipFold: limit('hip', 'folds', 130.4, 'cdc'),
  hipBack: limit('hip', 'opens behind him', 30, 'dva'),
  hipWide: limit('hip', 'goes out', 40, 'dva', 5, LOAD),
  hipAcross: limit('hip', 'goes across', 20, 'dva'),
  hipOut: limit('hip', 'turns out', 50, 'dva', 10, 'with the thigh folded and out to the side at once, what counts as not turned shifts by up to that'),
  hipIn: limit('hip', 'turns in', 40, 'dva', 10, 'the same'),
  kneeBend: limit('knee', 'folds', 137.7, 'cdc', 8.3, LOAD),
  ankleUp: limit('ankle', 'folds', 20, 'dva', 22, 'the table bends a hanging foot; standing on it with the knee ahead, a trained ankle gives about twice that'),
  ankleDown: limit('ankle', 'points', 54.6, 'cdc', 15.4, LOAD),
  ankleIn: limit('ankle', 'rolls to its outer edge', 30, 'dva'),
  ankleOut: limit('ankle', 'rolls to its inner edge', 20, 'dva'),
  spineBend: limit('back', 'rounds', 90, 'dva'),
  spineBack: limit('back', 'arches', 30, 'dva'),
  spineSide: limit('back', 'bends to a side', 30, 'dva'),
  spineTurn: limit('back', 'turns', 30, 'dva'),
  neckDown: limit('neck', 'bends down', 45, 'dva'),
  neckBack: limit('neck', 'bends back', 45, 'dva'),
  neckSide: limit('neck', 'bends to a side', 45, 'dva'),
  neckTurn: limit('neck', 'turns', 80, 'dva'),
};
/** What a lift asks on top of what a body can do: a wrist that holds a weight stays nearly straight, one that leans on something may bend. */
export const WRIST = { holding: 32, empty: 80 };

const DOWN = [0, -1, 0], AHEAD = [0, 0, 1], LEFT = [1, 0, 0], STRAIGHT = 30, sides = ['L', 'R'], signOf = (s) => (s === 'L' ? 1 : -1);
const tip = (a, b) => deg(Math.atan2(a, b)), lean = (v) => deg(Math.asin(clamp(v, -1, 1)));
/** The signed angle from a to b about the direction n. */
const around = (n, a, b) => tip(dot(cross(a, b), n), dot(a, b));
/** How far a joint opens sideways, off the way its hinge folds, degrees. */
const aside = (axis, above, below) => Math.abs(lean(dot(unit(below), axis)) - lean(dot(unit(above), axis)));
/** One trunk part against the one under it: how far its top goes ahead (+), to his left (+), and how far it is turned to his left (+). */
function part(under, over) {
  const q = qmul(qinv(under), over), up = turn(q, [0, 1, 0]), k = Math.hypot(q[1], q[3]) || 1, t = 2 * tip(q[1] / k, q[3] / k);
  return { ahead: tip(up[2], up[1]), side: lean(up[0]), turned: ((t + 540) % 360) - 180 };
}
/**
 * The turn of a limb's upper bone in its socket, + outward. Not turned means the way it would be if it had swung there straight from
 * hanging, its hinge still facing front. `fold` is the way the lower bone goes as the joint shuts, `was` that same way while hanging.
 */
function rolled(bone, fold, was, o) {
  const c = cross(DOWN, bone), d = dot(DOWN, bone); if (d < -0.9 || len(square(fold, bone)) < 1e-3) return null; // straight up there is no telling
  const zero = square([0, 1, 2].map((i) => was[i] + cross(c, was)[i] + cross(c, cross(c, was))[i] / (1 + d)), bone);
  return -o * around(bone, unit(zero), unit(square(fold, bone)));
}
type Trunk = { ahead: number, side: number, turned: number };
/** One side's arm and leg; null where a turn can't be told. */
type Limbs = { shoulder: { up: number, back: number, across: number, turnedOut: number|null }, arm: { turnedOut: number|null }, elbow: { bend: number, aside: number }, forearm: { palmUp: number }, wrist: { back: number, thumb: number, bend: number },
  hip: { fold: number, out: number, turnedOut: number|null }, knee: { bend: number, aside: number, toesOut: number|null }, ankle: { up: number, rollIn: number } };
/**
 * The joint angles of a solved pose, degrees, each in the terms of the part it hangs on, so it does not matter which way he lies or faces.
 * null where a turn can't be told: an arm straight up has no front. A nearly straight limb is read off its bones' own hinge (solved.hinge), never skipped:
 * a thigh and shin that rolled in at the top of a leg extension passed for as long as straight limbs were left out.
 * */
export function readJoints(rig, solved): { L: Limbs, R: Limbs, spine: Trunk, neck: Trunk } {
  const Q = (n) => solved.bones[rig.at[n]].q, hips = Q('root'), chest = Q('spine01'), out = { spine: part(hips, chest), neck: part(chest, Q('head')) } as ReturnType<typeof readJoints>; // both sides come just below
  for (const s of sides) {
    const o = signOf(s), j = solved.joints[s], arm = rig[s].hand, In = (q, v) => turn(qinv(q), v);
    const u = unit(In(chest, sub(j.elbow, j.shoulder))), f = unit(In(chest, sub(j.wrist, j.elbow))), bend = between(u, f), hinge = square(f, u);
    const H = solved.grip[s].q, fore = unit(sub(j.wrist, j.elbow)), inHand = In(H, fore), thumb = square(mul(turn(H, arm.row), -1), fore), shut = bend < STRAIGHT ? cross(solved.hinge[s].elbow, fore) : square(sub(j.shoulder, j.elbow), fore);
    const th = unit(In(hips, sub(j.knee, j.hip))), shin = In(hips, sub(j.ankle, j.knee)), knee = between(th, shin), up = unit(In(Q(`foot.${s}`), sub(j.knee, j.ankle)));
    const axis = solved.hinge[s], long = unit(sub(j.ankle, j.knee)), cap = cross(long, axis.knee), toes = turn(Q(`foot.${s}`), AHEAD); // cap: the way his kneecap faces
    out[s] = {
      shoulder: { up: between(u, DOWN), back: lean(-u[2]), across: lean(-o * u[0]), turnedOut: rolled(u, bend < STRAIGHT ? In(chest, cross(axis.elbow, sub(j.elbow, j.shoulder))) : hinge, AHEAD, o) },
      arm: { turnedOut: bend < STRAIGHT ? rolled(u, In(chest, thumb), AHEAD, o) : null }, // a straight arm turns in the shoulder and the forearm at once, and only the sum shows
      elbow: { bend, aside: aside(axis.elbow, sub(j.elbow, j.shoulder), sub(j.wrist, j.elbow)) },
      forearm: { palmUp: -o * around(fore, unit(shut), unit(thumb)) },
      wrist: { back: tip(dot(inHand, arm.palm), dot(inHand, arm.point)), thumb: lean(dot(inHand, arm.row)), bend: solved.off[s].wristBend },
      hip: { fold: tip(th[2], -th[1]), out: lean(o * th[0]), turnedOut: rolled(th, knee < STRAIGHT ? In(hips, cross(sub(j.knee, j.hip), axis.knee)) : mul(square(shin, th), -1), AHEAD, o) },
      knee: { bend: knee, aside: aside(axis.knee, sub(j.knee, j.hip), long), toesOut: len(square(toes, long)) < 0.2 ? null : o * around(long, unit(cap), unit(square(toes, long))) },
      ankle: { up: tip(up[2], up[1]), rollIn: lean(-o * up[0]) },
    };
  }
  return out;
}
/** Each limit's reading, off readJoints; the ones about one limb are asked for each side. */
const LIMB = {
  shoulderUp: (r) => r.shoulder.up, shoulderBack: (r) => r.shoulder.back, shoulderAcross: (r) => r.shoulder.across, shoulderOut: (r) => r.shoulder.turnedOut, shoulderIn: (r) => (r.shoulder.turnedOut === null ? null : -r.shoulder.turnedOut),
  elbowBend: (r) => r.elbow.bend, palmUp: (r) => r.forearm.palmUp, palmDown: (r) => (r.forearm.palmUp === null ? null : -r.forearm.palmUp),
  armOut: (r) => r.arm.turnedOut, armIn: (r) => (r.arm.turnedOut === null ? null : -r.arm.turnedOut),
  wristBack: (r) => r.wrist.back, wristDown: (r) => -r.wrist.back, wristThumb: (r) => r.wrist.thumb, wristLittle: (r) => -r.wrist.thumb,
  hipFold: (r) => r.hip.fold, hipBack: (r) => -r.hip.fold, hipWide: (r) => r.hip.out, hipAcross: (r) => -r.hip.out, hipOut: (r) => r.hip.turnedOut, hipIn: (r) => (r.hip.turnedOut === null ? null : -r.hip.turnedOut),
  kneeBend: (r) => r.knee.bend, ankleUp: (r) => r.ankle.up, ankleDown: (r) => -r.ankle.up, ankleIn: (r) => r.ankle.rollIn, ankleOut: (r) => -r.ankle.rollIn,
};
const TRUNK = {
  spineBend: (r) => r.spine.ahead, spineBack: (r) => -r.spine.ahead, spineSide: (r) => Math.abs(r.spine.side), spineTurn: (r) => Math.abs(r.spine.turned),
  neckDown: (r) => r.neck.ahead, neckBack: (r) => -r.neck.ahead, neckSide: (r) => Math.abs(r.neck.side), neckTurn: (r) => Math.abs(r.neck.turned),
};
/** Every limit beside its reading: [{ id, side, joint, way, reads, most }]. */
export function beside(joints) {
  const row = (id, side, reads) => ({ id, side, joint: JOINTS[id].joint, way: JOINTS[id].way, reads, most: JOINTS[id].most });
  return [...sides.flatMap((s) => Object.entries(LIMB).map(([id, f]) => row(id, s, f(joints[s])))), ...Object.entries(TRUNK).map(([id, f]) => row(id, '', f(joints)))].filter((r) => r.reads !== null);
}
/** What goes past where a person's joint goes: beside()'s rows with `by`, the worst first. */
export const overLimit = (joints) => beside(joints).filter((r) => r.reads > r.most).map((r) => ({ ...r, by: r.reads - r.most })).sort((a, b) => b.by - a.by);

/** Where a lift's gear is at a moment, as numbers: shared by the page that draws it and the check that measures it. */
import { add, sub, mul, unit, turn } from '../maths.js';

/**
 * The dumbbell you dial, with every plate on, as [radius, from, to] along the handle from the middle of the hand, metres (dial-stack.js of the gym). It keeps its
 * length at every weight and its first plates are the widest, so it takes far more room than a fixed one: a lift must clear his legs with this one.
 */
export const DIALED = [[0.103, 0.079, 0.094], [0.098, 0.106, 0.123], [0.092, 0.1345, 0.1475], [0.085, 0.159, 0.167], [0.077, 0.179, 0.184], [0.052, 0.19, 0.21]];
/** How deep a point is in that dumbbell's plates, metres; 0 or less: outside. */
export function inPlates(p, { at, axis }) {
  const v = sub(p, at), n = unit(axis), a = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], z = Math.abs(a); if (z < 0.079 || z > 0.21) return -1;
  const h = Math.hypot(v[0] - n[0] * a, v[1] - n[1] * a, v[2] - n[2] * a); let deep = -1; for (const [r, from, to] of DIALED) if (z >= from && z <= to) deep = Math.max(deep, r - h); return deep;
}
/** A hand holds a handle by its middle finger; the four fingers' middle is 11 mm toward the little one. Without it that finger sinks in the plate and he shows three. */
export function whereIs(g, solved, k) {
  if (typeof g.at === 'function') return g.at(solved, k);
  if (g.kind === 'toes') return { lift: (s, height) => ballUp(solved, s, height), feet: ['L', 'R'].flatMap((s) => [-0.065, 0.2].map((z) => add(solved.joints[s].ankle, solved.feet ? turn(solved.feet[s], [0, -0.0715, z]) : [0, 0, 0]))), hands: ['L', 'R'].map((s) => add(solved.joints[s].wrist, turn(solved.grip[s].q, HAND[s]))) };
  const { L, R } = solved.grip;
  if (g.kind === 'band') return { points: [L.at, R.at] };
  if (g.hand === 'both') return { at: mul(add(L.at, R.at), 0.5), axis: unit(sub(L.at, R.at)) };
  if (g.hand) return { at: add(solved.grip[g.hand].at, mul(unit(solved.grip[g.hand].axis), 0.011)), axis: solved.grip[g.hand].axis };
  return { at: g.at };
}
/** Where a handle's two straps meet the band, `reach` metres from the fist toward the band's next point: a band never goes through a palm. */
export const meets = (grip, to, reach = 0.115) => add(grip.at, mul(unit(sub(to, grip.at)), reach));
/** A band's handle in a fist: the tube he holds and the strap from its two ends round the hand. to: where the band goes next, a point or a function of the solved body. */
export const handle = (s, to) => { const next = (v) => (typeof to === 'function' ? to(v) : to); return [
  { kind: 'towel', at: ({ grip }) => ({ at: grip[s].at, axis: grip[s].axis, long: 0.125, r: 0.0145 }) },
  { kind: 'strap', at: (v) => { const g = v.grip[s], a = mul(unit(g.axis), 0.056); return { points: [add(g.at, a), meets(g, next(v)), sub(g.at, a)] }; } },
]; };
/** From a wrist to its fingertips at rest, metres. */
const HAND = { L: [0.064, -0.141, 0.161], R: [-0.064, -0.141, 0.161] };
/** How far a shoe bends at the ball of the foot, degrees: with the heel up, just enough that its tip lies on what is `height` high; with the heel sunk off an edge, back again; nothing once the foot is clear in the air. */
function ballUp(solved, s, height) {
  const q = solved.feet?.[s]; if (!q) return 0;
  const asin = (v) => (Math.asin(Math.min(Math.max(v, -1), 1)) * 180) / Math.PI, lift = asin(-turn(q, [0, 0, 1])[1]), ball = add(solved.joints[s].ankle, turn(q, [0, -0.0715, 0.135])), over = ball[1] - height;
  if (lift < 0) return Math.max(lift, -12) * Math.min(Math.max((0.03 - Math.abs(over)) / 0.015, 0), 1);
  return Math.max(lift - asin(Math.max(over, 0) / 0.061), 0); // 0.061 from the ball to the tip
}
/** Points on the outside of a piece of gear, for filling the picture and for finding what touches what. */
export function edges(g, w) {
  if (g.kind === 'bell') { const z = g.size ?? 1, r = (g.r ?? 0.082) * z, a = unit(w.axis), n = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => { const d = v[0] * a[0] + v[1] * a[1] + v[2] * a[2]; return sub(v, mul(a, d)); }); return [-0.15 * z, 0.15 * z].flatMap((e) => n.flatMap((v) => [-r, r].map((h) => add(add(w.at, mul(a, e)), mul(v, h))))); }
  if (g.kind === 'bar') return [-0.6, 0.6].map((e) => add(w.at, mul(w.axis, e)));
  if (g.kind === 'band' || g.kind === 'cloth') return w.points;
  if (g.kind === 'lever') return [[...w.pivot, 0.2], [...w.roller, 0.2], [...w.roller, -0.2]];
  if (g.kind === 'toes') return [...w.feet, ...w.hands]; // so the picture has room for feet and empty hands in the air
  if (g.kind === 'post') return [[g.x, 0, g.z ?? 0], [g.x, g.y + 0.2, g.z ?? 0]];
  if (g.kind === 'slope') return [[...g.from, g.wide / 2], [...g.from, -g.wide / 2], [...g.to, g.wide / 2], [g.post, 0, 0.2], [g.post, 0, -0.2]];
  if (g.kind === 'frame') return [[g.x ?? 0, 0, g.z], [g.x ?? 0, 1.75, g.z]];
  if (g.kind === 'plate') return [-0.225, 0.225].flatMap((d) => [[w.at[0] + d, 0, w.at[2]], [w.at[0], 0, w.at[2] + d]]);
  return [];
}

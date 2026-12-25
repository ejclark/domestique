/** Where a lift's gear is at a moment, as numbers: shared by the page that draws it and the check that measures it. */
import { add, sub, mul, unit, turn } from '../maths.js';

export function whereIs(g, solved, k) {
  if (typeof g.at === 'function') return g.at(solved, k);
  if (g.kind === 'toes') return { lift: (s, height) => ballUp(solved, s, height), feet: ['L', 'R'].flatMap((s) => [-0.065, 0.2].map((z) => add(solved.joints[s].ankle, solved.feet ? turn(solved.feet[s], [0, -0.0715, z]) : [0, 0, 0]))), hands: ['L', 'R'].map((s) => add(solved.joints[s].wrist, turn(solved.grip[s].q, HAND[s]))) };
  const { L, R } = solved.grip;
  if (g.kind === 'band') return { points: [L.at, R.at] };
  if (g.hand === 'both') return { at: mul(add(L.at, R.at), 0.5), axis: unit(sub(L.at, R.at)) };
  if (g.hand) return { at: solved.grip[g.hand].at, axis: solved.grip[g.hand].axis };
  return { at: g.at };
}
/** From a wrist to its fingertips at rest, metres. */
const HAND = { L: [0.064, -0.141, 0.161], R: [-0.064, -0.141, 0.161] };
/** How far a shoe bends at the ball of the foot, degrees: all of the heel's lift (or drop) while the ball is down on something `height` high, nothing once the foot is in the air. */
function ballUp(solved, s, height) {
  const q = solved.feet?.[s]; if (!q) return 0;
  const lift = (Math.asin(Math.min(Math.max(-turn(q, [0, 0, 1])[1], -1), 1)) * 180) / Math.PI, ball = add(solved.joints[s].ankle, turn(q, [0, -0.0715, 0.135]));
  return Math.max(lift, -12) * Math.min(Math.max((0.03 - Math.abs(ball[1] - height)) / 0.015, 0), 1);
}
/** Points on the outside of a piece of gear, for filling the picture and for finding what touches what. */
export function edges(g, w) {
  if (g.kind === 'bell') { const r = g.r ?? 0.082, a = unit(w.axis), n = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => { const d = v[0] * a[0] + v[1] * a[1] + v[2] * a[2]; return sub(v, mul(a, d)); }); return [-0.15, 0.15].flatMap((e) => n.flatMap((v) => [-r, r].map((h) => add(add(w.at, mul(a, e)), mul(v, h))))); }
  if (g.kind === 'bar') return [-0.6, 0.6].map((e) => add(w.at, mul(w.axis, e)));
  if (g.kind === 'band') return w.points;
  if (g.kind === 'lever') return [[...w.pivot, 0.2], [...w.roller, 0.2], [...w.roller, -0.2]];
  if (g.kind === 'toes') return [...w.feet, ...w.hands]; // so the picture has room for feet and empty hands in the air
  if (g.kind === 'plate') return [-0.225, 0.225].flatMap((d) => [[w.at[0] + d, 0, w.at[2]], [w.at[0], 0, w.at[2] + d]]);
  return [];
}

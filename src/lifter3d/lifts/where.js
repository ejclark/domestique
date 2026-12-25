/** Where a lift's gear is at a moment, as numbers: shared by the page that draws it and the check that measures it. */
import { add, sub, mul, unit } from '../maths.js';

/** A hand holds a handle by its middle finger; the four fingers' middle is 11 mm toward the little one. Without it that finger sinks in the plate and he shows three. */
export function whereIs(g, solved, k) {
  if (typeof g.at === 'function') return g.at(solved, k);
  const { L, R } = solved.grip;
  if (g.kind === 'band') return { points: [L.at, R.at] };
  if (g.hand === 'both') return { at: mul(add(L.at, R.at), 0.5), axis: unit(sub(L.at, R.at)) };
  if (g.hand) return { at: add(solved.grip[g.hand].at, mul(unit(solved.grip[g.hand].axis), 0.011)), axis: solved.grip[g.hand].axis };
  return { at: g.at };
}
/** Points on the outside of a piece of gear, for filling the picture and for finding what touches what. */
export function edges(g, w) {
  if (g.kind === 'bell') { const z = g.size ?? 1, r = (g.r ?? 0.082) * z, a = unit(w.axis), n = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v) => { const d = v[0] * a[0] + v[1] * a[1] + v[2] * a[2]; return sub(v, mul(a, d)); }); return [-0.15 * z, 0.15 * z].flatMap((e) => n.flatMap((v) => [-r, r].map((h) => add(add(w.at, mul(a, e)), mul(v, h))))); }
  if (g.kind === 'bar') return [-0.6, 0.6].map((e) => add(w.at, mul(w.axis, e)));
  if (g.kind === 'band') return w.points;
  if (g.kind === 'lever') return [[...w.pivot, 0.2], [...w.roller, 0.2], [...w.roller, -0.2]];
  if (g.kind === 'plate') return [-0.225, 0.225].flatMap((d) => [[w.at[0] + d, 0, w.at[2]], [w.at[0], 0, w.at[2] + d]]);
  return [];
}

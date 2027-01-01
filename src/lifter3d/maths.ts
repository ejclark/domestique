/** Small vector and turn (quaternion, [x, y, z, w]) helpers, so the rig runs in a test with no page and no three.js. */
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a) => mul(a, 1 / (len(a) || 1));
export const mix = (a, b, u) => a + (b - a) * u;
export const lerp = (a, b, u) => a.map((v, k) => mix(v, b[k], u));
export const clamp = (v, lo = 0, hi = 1) => Math.min(Math.max(v, lo), hi);
export const smooth = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const rad = (d) => (d * Math.PI) / 180;
export const deg = (r) => (r * 180) / Math.PI;
/** The angle between two directions, degrees. */
export const between = (a, b) => deg(Math.acos(clamp(dot(unit(a), unit(b)), -1, 1)));
/** The part of a that is square to the unit direction n. */
export const square = (a, n) => sub(a, mul(n, dot(a, n)));

export const NONE = [0, 0, 0, 1];
export const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const turn = (q, v) => { const t = mul(cross(q, v), 2); return add(add(v, mul(t, q[3])), cross(q, t)); };
export const about = (axis, d) => { const s = Math.sin(rad(d) / 2), n = unit(axis); return [n[0] * s, n[1] * s, n[2] * s, Math.cos(rad(d) / 2)]; };
export function slerp(a, b, u) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1; d = Math.min(Math.abs(d), 1);
  const t = Math.acos(d);
  const [p, q] = t < 1e-4 ? [1 - u, u * s] : [Math.sin((1 - u) * t) / Math.sin(t), (Math.sin(u * t) / Math.sin(t)) * s];
  const r = a.map((v, k) => v * p + b[k] * q), l = Math.hypot(...r);
  return r.map((v) => v / l);
}
/** The shortest turn that takes direction a to direction b. */
export function swing(a, b) {
  const [p, q] = [unit(a), unit(b)], d = dot(p, q);
  if (d < -0.99999) return about(Math.abs(p[0]) < 0.9 ? cross(p, [1, 0, 0]) : cross(p, [0, 1, 0]), 180);
  const c = cross(p, q), l = Math.hypot(...c, 1 + d);
  return [c[0] / l, c[1] / l, c[2] / l, (1 + d) / l];
}
/** The turn whose three axes are x, y, z (unit, square to each other). */
export function fromAxes(x, y, z) {
  const [a, e, i] = [x[0], y[1], z[2]], t = a + e + i;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  if (a > e && a > i) { const s = Math.sqrt(1 + a - e - i) * 2; return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  if (e > i) { const s = Math.sqrt(1 + e - a - i) * 2; return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  const s = Math.sqrt(1 + i - a - e) * 2; return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}
/** The turn that takes one pair of directions (first exact, second as near as it can) to another pair. */
export function align(d0, n0, d1, n1) {
  const f = (d, n) => { const a = unit(d), b = unit(square(n, a)); return fromAxes(a, b, cross(a, b)); };
  return qmul(f(d1, n1), qinv(f(d0, n0)));
}

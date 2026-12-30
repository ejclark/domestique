/**
 * The hand: every mark in the garage is drawn with one flat brush, always held at the same angle (docs/palette.md). That is what makes a mark and an
 * icon one family: a stroke is broad one way and thin the other, and both its ends are cut on the same slant. Chalk is work, paint is what is finished.
 * Points in, outlines out; no DOM, no color.
 *
 *   sweep(pts, nib)                 one stroke as polygons, all turned the same way, so that they fill as one shape
 *   path(polygons)                  the d of an svg path
 *   wideAt(way)                     how broad the brush is, 0..1, when it goes that way
 */

/** Degrees the flat brush is held at, and how thick it is for its width. */
export const HELD = -32, THICK = 0.5;
const rad = (d) => (d * Math.PI) / 180;
/** The brush's own shape round [0, 0]. @param {number} wide @param {number} [thick] @param {number} [held] */
export function nibOf(wide, thick = wide * THICK, held = HELD) {
  const [c, s] = [Math.cos(rad(held)), Math.sin(rad(held))], [a, b] = [wide / 2, thick / 2];
  return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
}
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
/** The outline round a few points (Andrew's monotone chain). */
export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const out = []; for (const q of list) { while (out.length > 1 && cross(out.at(-2), out.at(-1), q) <= 0) out.pop(); out.push(q); } out.pop(); return out; };
  return [...half(p), ...half([...p].reverse())];
}
/** One stroke of the brush along pts. */
export function sweep(pts, nib) {
  const at = (p) => nib.map((n) => [p[0] + n[0], p[1] + n[1]]);
  return pts.length < 2 ? [hull(at(pts[0]))] : pts.slice(1).map((q, i) => hull([...at(pts[i]), ...at(q)]));
}
/** The same roll of the dice each time: a mark that shimmered would look like a fault. */
export const dice = (seed) => { let h = seed | 0; return () => { h = (Math.imul(h ^ (h >>> 15), 1 | h) + 0x6d2b79f5) | 0; const t = Math.imul(h ^ (h >>> 7), 61 | h) ^ h; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const n2 = (v) => String(Math.round(v * 10) / 10);
export const path = (polygons) => polygons.map((p) => `M${p.map((q) => q.map(n2).join(' ')).join('L')}Z`).join('');
/** Points evenly along a line through pts, corners kept. */
export function along(pts, step) {
  const out = [pts[0]]; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = 1; k <= n; k++) out.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); }
  return out;
}
/** How broad the brush is when it goes that way, a share of its full width: held at one angle, it is broad across itself and thin along itself. @param {number[]} way */
export const wideAt = ([x, y]) => THICK + (1 - THICK) * Math.abs(Math.sin(Math.atan2(y, x) - rad(HELD)));

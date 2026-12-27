/**
 * The hand: every mark in the garage is drawn with one flat brush, always held at the same angle (docs/palette.md). That is what makes a mark, an icon and the line to
 * his elbow one family: a stroke is broad one way and thin the other, and both its ends are cut on the same slant. Chalk is work, paint is what is finished.
 * Points in, outlines out; no DOM, no color.
 *
 *   sweep(pts, nib)                 one stroke as polygons, all turned the same way, so that they fill as one shape
 *   path(polygons)                  the d of an svg path
 *   dust(x, y, w, h)                how much chalk lies at a dot of a stroke's picture: the one grain, in the room beside him (lifter3d/chalk.js) and on the page (chalk-line.js)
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
/** How broken its edges are: 1 as he liked it (Eric, Dec 27), 0 a clean band. All chalk, everywhere. */
export const ROUGH = 1;
/** The same roll of the dice each time: chalk that shimmered from picture to picture would look like a fault. */
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Soft noise, whole after `turn` along x. */
export function soft(x, y, turn) { const [i, k] = [Math.floor(x), Math.floor(y)], [u, v] = [x - i, y - k].map((t) => t * t * (3 - 2 * t)), at = (a, b) => hash(((a % turn) + turn) % turn, b); return (at(i, k) * (1 - u) + at(i + 1, k) * u) * (1 - v) + (at(i, k + 1) * (1 - u) + at(i + 1, k + 1) * u) * v; }
/** How much chalk is at a dot of a stroke's picture, 0..1: thick in the middle, broken at the edges, with the wall's grain showing through. */
export function dust(x, y, w = 512, h = 64) {
  const v = Math.abs((y + 0.5) / h - 0.5) * 2, row = y > h / 2 ? 3 : 90, edge = 0.84 + ROUGH * (0.16 * (soft(x / 21, row, Math.ceil(w / 21)) - 0.5) * 2 + 0.12 * (soft(x / 4, row + 9, w / 4) - 0.5) * 2), body = Math.max(0, Math.min(1, (edge - v) / 0.16));
  const wall = 0.6 * soft(x / 4.2, y / 3.1, Math.ceil(w / 4.2)) + 0.4 * hash(x, y), streak = soft(x / 60, y / 5, Math.ceil(w / 60)), left = wall * 0.75 + streak * 0.4;
  return body * Math.max(0, Math.min(1, (left - 0.16 - 0.26 * v * v) / 0.24));
}
/** How broad the brush is when it goes that way, a share of its full width: held at one angle, it is broad across itself and thin along itself. @param {number[]} way */
export const wideAt = ([x, y]) => THICK + (1 - THICK) * Math.abs(Math.sin(Math.atan2(y, x) - rad(HELD)));

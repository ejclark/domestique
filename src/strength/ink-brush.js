/**
 * The brush the ink look paints with: strokes with pressure, edged shapes, and
 * lines laid along a limb. Everything is a closed outline in figure.js
 * primitives, so the page and the PNG review frames draw it the same way.
 */
import { add, sub, unit } from './figure.js';
import { smooth } from './anatomy.js';

/** A brush stroke along pts: width(u) at each point, u 0..1, as a closed outline. */
export function brush(pts, width) {
  const n = pts.length;
  const L = [];
  const R = [];
  pts.forEach((p, i) => {
    const d = unit(sub(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]));
    const w = width(i / (n - 1)) / 2;
    L.push(add(p, [-d[1] * w, d[0] * w]));
    R.push(add(p, [d[1] * w, -d[0] * w]));
  });
  return [...L, ...R.reverse()];
}
/** Pressure of a stroke that lands, swells and lifts: thickest at peak. */
export const press = (w, peak = 0.35, tip = 0.08) => (u) => w * (tip + (1 - tip) * (u < peak ? Math.sin((u / peak) * Math.PI / 2) : Math.cos(((u - peak) / (1 - peak)) * Math.PI / 2)));

export const path = (pts, c, more = {}) => ({ k: 'poly', pts, c, ...more });
export const EDGE = 1.9;
/** A shape with a night edge under it, so near parts stand off what is behind them. */
export const edged = (pts, c) => [path(pts, c, { stroke: 'bg', sw: EDGE * 2, under: true })];
/** Shapes that are one body: a night edge round the whole, none inside. */
export const solid = (parts, c) => [...parts.map((p) => path(p, c, { stroke: 'bg', sw: EDGE * 2, under: true })), ...parts.map((p) => path(p, c, { stroke: c, sw: 0.4 }))]; // the thin stroke closes the hairline between neighbors
/** Ink strokes laid along a bone: rows of [from u, to u, offset from, offset to, width]. */
export const grain = (fr, rows, c = 'bg') => rows.map(([a, b, o, p, w, bow = 0]) => {
  const mid = fr.at((a + b) / 2, (o + p) / 2 + bow);
  return path(brush(smooth([fr.at(a, o), mid, fr.at(b, p)], 5), press(w)), c);
});

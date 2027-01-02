#!/usr/bin/env node
/**
 * The bones of a proven icon, for our brush to go over (docs/palette.md, "A new icon"): reads one svg of lines (Lucide, ISC license) and prints its strokes as points on
 * the 24 by 24 grid, fewer and rounder than they came, ready to be pasted into ICONS in marks.mts. Bones, not a drawing: most have to lose a stroke or two before a broad brush fits.
 *   node tools/palette/skeleton.mts <file.svg>
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const TAU = Math.PI * 2, round = (v) => Math.round(v * 10) / 10;
/** An svg arc as points (the way the svg standard turns ends into a middle and angles). */
function arc([x1, y1]: number[], rx: number, ry: number, turn: number, large: number, way: number, [x2, y2]: number[]) {
  const f = (turn * Math.PI) / 180, [c, s] = [Math.cos(f), Math.sin(f)], dx = (x1 - x2) / 2, dy = (y1 - y2) / 2, px = c * dx + s * dy, py = c * dy - s * dx;
  const grow = Math.max(1, Math.sqrt((px / rx) ** 2 + (py / ry) ** 2)); rx *= grow; ry *= grow;
  const k = (large === way ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) / (rx * rx * py * py + ry * ry * px * px))), mx = (k * rx * py) / ry, my = (-k * ry * px) / rx;
  const cx = c * mx - s * my + (x1 + x2) / 2, cy = s * mx + c * my + (y1 + y2) / 2, a = Math.atan2((py - my) / ry, (px - mx) / rx); let d = Math.atan2((-py - my) / ry, (-px - mx) / rx) - a;
  if (way && d < 0) d += TAU; if (!way && d > 0) d -= TAU;
  const n = Math.max(2, Math.ceil(Math.abs(d) / 0.35));
  return Array.from({ length: n }, (_, i) => { const t = a + (d * (i + 1)) / n, u = rx * Math.cos(t), v = ry * Math.sin(t); return [cx + c * u - s * v, cy + s * u + c * v]; });
}
const bend = (p, a, b, q) => Array.from({ length: 6 }, (_, i) => { const t = (i + 1) / 6, m = 1 - t; return [0, 1].map((k) => m ** 3 * p[k] + 3 * m * m * t * a[k] + 3 * m * t * t * b[k] + t ** 3 * q[k]); });
const V = '([-+]?(?:\\d*\\.\\d+|\\d+)(?:e[-+]?\\d+)?)', NUMBER = new RegExp(V, 'gi'), ARC = new RegExp([V, V, V, '([01])', '([01])', V, V].join('[\\s,]*'), 'gi');
/** The strokes of a path's d. */
export function strokesOf(d) {
  const out = []; let at = [0, 0], from = at, last = null, line = null;
  const start = (p) => { at = from = p; line = [p]; out.push(line); };
  for (const [, letter, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
    const up = letter.toUpperCase(), own = letter !== up, size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }[up];
    if (size === undefined) throw new Error(`This path uses ${letter}, which isn't read here.`);
    if (up === 'Z') { line.push(from); at = from; last = null; line = null; continue; }
    // an arc's two flags may stand without a space ("0 1 0-2" is "0 10-2"), so an arc is read by its seven places
    const n = up === 'A' ? [...rest.matchAll(ARC)].flatMap((m) => m.slice(1).map(Number)) : (rest.match(NUMBER) ?? []).map(Number);
    for (let i = 0; i + size <= n.length; i += size) {
      const v = n.slice(i, i + size), to = (k) => [v[k] + (own ? at[0] : 0), v[k + 1] + (own ? at[1] : 0)], back = at;
      if (up === 'M' && i === 0) { start(to(0)); continue; }
      if (!line) start(at);
      if (up === 'H') at = [v[0] + (own ? at[0] : 0), at[1]]; else if (up === 'V') at = [at[0], v[0] + (own ? at[1] : 0)]; else at = to(size - 2);
      if (up === 'A') line.push(...arc(back, v[0], v[1], v[2], v[3], v[4], at));
      else if ('CSQT'.includes(up)) { const first = 'ST'.includes(up) ? (last ? [2 * back[0] - last[0], 2 * back[1] - last[1]] : back) : [v[0] + (own ? back[0] : 0), v[1] + (own ? back[1] : 0)], second = 'QT'.includes(up) ? first : [v[size - 4] + (own ? back[0] : 0), v[size - 3] + (own ? back[1] : 0)]; line.push(...bend(back, first, second, at)); last = second; continue; }
      else line.push(at);
      last = null;
    }
  }
  return out;
}
/** Fewer points for the same line (Douglas and Peucker): within `off` of where it was. */
export function fewer(pts, off = 0.12) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); let far = 0, k = 0;
  pts.forEach((p, i) => { const q = l < 1e-6 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l; if (q > far) { far = q; k = i; } });
  return far <= off ? [a, b] : [...fewer(pts.slice(0, k + 1), off).slice(0, -1), ...fewer(pts.slice(k), off)];
}
/** Every stroke of an svg made of lines. */
export function skeleton(svg: string) {
  const out = [];
  for (const [, tag, own] of svg.matchAll(/<(path|line|circle|rect|polyline|polygon)\b([^>]*)/g)) {
    const g = (k: string, or: string | number = 0) => { const m = new RegExp(`\\s${k}="([^"]*)"`).exec(own); return m ? (k === 'd' || k === 'points' ? m[1] : Number(m[1])) : or; };
    if (tag === 'path') out.push(...strokesOf(g('d')));
    else if (tag === 'line') out.push([[g('x1'), g('y1')], [g('x2'), g('y2')]]);
    else if (tag === 'circle') { const [x, y, r] = [g('cx'), g('cy'), g('r')] as number[]; out.push([[x + r, y], ...arc([x + r, y], r, r, 0, 0, 1, [x - r, y]), ...arc([x - r, y], r, r, 0, 0, 1, [x + r, y])]); }
    else if (tag === 'rect') { const [x, y, w, h] = [g('x'), g('y'), g('width'), g('height')] as number[]; out.push([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]); }
    else { const n = (g('points', '') as string).match(/[-.\d]+/g).map(Number), p = n.flatMap((v, i) => (i % 2 ? [] : [[v, n[i + 1]]])); out.push(tag === 'polygon' ? [...p, p[0]] : p); }
  }
  return out.map((s) => fewer(s).map((p) => p.map(round)));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = skeleton(readFileSync(process.argv[2], 'utf8'));
  console.log(`drawn(${s.map((l) => JSON.stringify(l)).join(',\n  ')})\n// ${s.length} strokes. Four are plenty for this brush: drop what the word beside it already says.`);
}

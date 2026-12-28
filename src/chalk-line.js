/**
 * Chalk on the page: a line drawn by the same hand and with the same grain as the marks beside him in the 3D room (hand.js). A canvas and points in, chalk out; it knows
 * nothing of lifts. Over him it has a dark edge and no glow, and nothing is ever filled in, so no color lands on his skin (Eric, Dec 26).
 *
 *   drawChalk(x, pts, { color, power, width, edge, ends, sway })   one stroke; edge: the dark that keeps it apart from what it lies over; ends: px over which it begins and lets go; sway: px a hand strays
 *   drawLoop(x, [px, py], { color, power, r, width, edge, share })   the loop round a spot, open and a little past itself; share: how much of it is drawn
 *   loop(at, r)   its points
 */
import { dust, soft, wideAt } from './hand.js';

const W = 512, H = 48, STEP = 2.5;
const strips = new Map();
/** A stroke's picture in one color, made once. */
function strip(color) {
  const key = color.map(Math.round).join(); if (strips.has(key)) return strips.get(key);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), d = x.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let i = 0; i < W; i++) { const o = (y * W + i) * 4; [d.data[o], d.data[o + 1], d.data[o + 2]] = color; d.data[o + 3] = 255 * Math.min(1, dust(i, y, W, H) * 1.25); }
  x.putImageData(d, 0, 0); strips.set(key, c); return c;
}
/** Points STEP px apart, each with how far along it is. */
export function walk(pts, step = STEP) {
  const out = []; let left = 0, gone = 0;
  for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; for (let s = left; s < l; s += step) out.push([a[0] + ((b[0] - a[0]) * s) / l, a[1] + ((b[1] - a[1]) * s) / l, gone + s]); left = (left - l) % step; if (left < 0) left += step; gone += l; }
  const end = pts.at(-1); out.push([end[0], end[1], gone]); return out;
}
export function drawChalk(x, pts, { color, power = 1, width = 8, edge = null, ends = [6, 14], sway = 1.2, seed = 0 } = {}) {
  if (power < 0.01 || pts.length < 2) return;
  const p = walk(pts), long = p.at(-1)[2]; if (long < 1) return;
  const n = p.length, way = p.map((_, i) => { const [a, b] = [p[Math.max(0, i - 2)], p[Math.min(n - 1, i + 2)]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; });
  const still = (s) => Math.min(1, s / 24, (long - s) / 24); // its two ends are where they have to be
  const on = p.map(([a, b, s], i) => { const o = sway * (soft(s / 46, 7 + seed, 9999) - 0.5) * 2 * Math.max(0, still(s)); return [a - way[i][1] * o, b + way[i][0] * o]; });
  const press = p.map(([, , s], i) => width * wideAt(way[i]) * (0.35 + 0.65 * Math.min(1, s / ends[0])) * (0.35 + 0.65 * Math.min(1, (long - s) / ends[1])));
  x.save(); x.globalCompositeOperation = 'source-over';
  if (edge) { x.globalAlpha = 0.62 * power; x.strokeStyle = `rgb(${edge})`; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = width * 0.8 + 3; x.beginPath(); on.forEach((q, i) => (i ? x.lineTo(...q) : x.moveTo(...q))); x.stroke(); }
  x.globalAlpha = Math.min(1, power); const pic = strip(color), scale = H / (width * 1.15);
  for (let i = 1; i < n; i++) {
    const [a, b] = [on[i - 1], on[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) continue;
    const w = press[i], cut = (l + 0.7) * scale * 0.8, from = (p[i - 1][2] * scale * 0.8 + seed * 91) % (W - cut);
    x.save(); x.translate(...a); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); x.drawImage(pic, from, 0, cut, H, -0.35, -w / 2, l + 0.7, w); x.restore();
  }
  x.restore();
}
/** Not a compass's circle: it begins at the lower left, where the line comes in, and ends a little outside where it began. */
export const loop = ([px, py], r, from = 140) => Array.from({ length: 49 }, (_, i) => { const u = i / 48, a = ((from + u * 395) * Math.PI) / 180, q = r * (0.93 + 0.15 * u); return [px + Math.cos(a) * q * 1.06, py + Math.sin(a) * q * 0.96]; });
export function drawLoop(x, at, { r = 16, share = 1, ...o }) { const pts = loop(at, r); if (share > 0.03) drawChalk(x, pts.slice(0, Math.max(2, Math.ceil(pts.length * share))), { sway: 0.8, ends: [4, 10], seed: 3, ...o }); }

#!/usr/bin/env node
/**
 * Does an icon hold up small, from afar, and beside its family? Needs no browser. Measures every mark of marks.mjs and draws them on the garage's night in chalk.
 *   node tools/palette/icon-look.mjs [names] [--out sheet.png] [--from tries.mjs] [--json]     rows stand in the order you name them
 * ink: how much of its square is chalk; margin: how near the edge it comes (24 grid); clogged: how much of what is open closes up when the gaps under 1.8 are lost, as on a phone or a TV
 * across the room; off: how far its weight lies from the middle. The sheet: 96, 32, 18 and 14 px, then 18 px made large as an eye far away gets it.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { png } from './paint.mjs';

/** What the family keeps to. Ink and weight were read off the first ten marks (a chevron is the thinnest, a full triangle the lowest); margin and gaps are Lucide's own numbers, eased for a brush cut on a slant. */
export const KEEP = { ink: [0.12, 0.42], margin: 0.4, clogged: 0.12, off: 2.6 };
const N = 192, U = N / 24;
/** Is [x, y] in the outline? Any outline, also one that bends inward. */
const inside = (poly, x, y) => { let odd = false; for (let i = 0, k = poly.length - 1; i < poly.length; k = i++) { const [a, b] = [poly[i], poly[k]]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd; } return odd; };
/** An icon as dots of 1/8 of its grid: 1 is chalk. */
export function dots({ polys, cut = [], over = [] }) {
  const a = new Uint8Array(N * N), fill = (list, v) => { for (const p of list) { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); for (let y = Math.max(0, Math.floor(Math.min(...ys) * U)); y < Math.min(N, Math.ceil(Math.max(...ys) * U)); y++) for (let x = Math.max(0, Math.floor(Math.min(...xs) * U)); x < Math.min(N, Math.ceil(Math.max(...xs) * U)); x++) if (inside(p, (x + 0.5) / U, (y + 0.5) / U)) a[y * N + x] = v; } };
  fill(polys, 1); fill(cut, 0); fill(over, 1); return a;
}
/** How far each open dot is from chalk (or, with v = 0, each chalk dot from the open), up to `far`. */
function near(a, v, far) { const r = Math.ceil(far), out = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (a[y * N + x] !== v) continue; const edge = x === 0 || y === 0 || x === N - 1 || y === N - 1 || a[y * N + x - 1] !== v || a[y * N + x + 1] !== v || a[(y - 1) * N + x] !== v || a[(y + 1) * N + x] !== v; if (!edge) { out[y * N + x] = 1; continue; } for (let j = Math.max(0, y - r); j <= Math.min(N - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(N - 1, x + r); i++) if ((i - x) ** 2 + (j - y) ** 2 <= far * far) out[j * N + i] = 1; } return out; }
export function measure(icon) {
  const a = dots(icon); let ink = 0, mx = 0, my = 0, box = [N, N, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (a[y * N + x]) { ink += 1; mx += x; my += y; box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)]; }
  const wide = near(a, 1, 0.9 * U), closed = near(wide.map((v) => 1 - v), 1, 0.9 * U); let lost = 0; for (let i = 0; i < a.length; i++) if (!a[i] && !closed[i]) lost += 1;
  const r = (v) => Math.round(v * 100) / 100;
  return { ink: r(ink / (N * N)), margin: r(Math.min(box[0], box[1], N - box[2], N - box[3]) / U), clogged: r(lost / ink), off: r(Math.hypot(mx / ink - N / 2, my / ink - N / 2) / U) };
}
/** What is wrong with it, in words; empty when it fits. */
export function faults(m) {
  return [m.ink < KEEP.ink[0] && `thin beside the others: ink ${m.ink}, at least ${KEEP.ink[0]}`, m.ink > KEEP.ink[1] && `heavy beside the others: ink ${m.ink}, at most ${KEEP.ink[1]}`, m.margin < KEEP.margin && `${m.margin} from the edge of its square: at least ${KEEP.margin}`,
    m.clogged > KEEP.clogged && `its gaps fill up when small (${m.clogged}, at most ${KEEP.clogged}): drop a stroke or open the gap`, m.off > KEEP.off && `its weight lies ${m.off} off the middle: at most ${KEEP.off}`].filter(Boolean);
}
/** The marks of the family, or tries kept in a file of their own that exports ICONS the same way. */
const marksOf = async (from) => (await import(from === './marks.mjs' ? from : pathToFileURL(resolve(from)).href)).ICONS;
/** The sheet: one row an icon. */
function sheet(list) {
  const W = 560, H = 120, g = { w: W, h: H * list.length, a: new Float32Array(W * H * list.length).fill(1), g: new Float32Array(W * H * list.length).fill(0.04) };
  list.forEach((icon, n) => { const a = dots(icon), at = (size, x0, big = size) => { const s = new Float32Array(size * size), k = N / size; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { let v = 0, c = 0; for (let j = Math.floor(y * k); j < (y + 1) * k && j < N; j++) for (let i = Math.floor(x * k); i < (x + 1) * k && i < N; i++) { v += a[j * N + i]; c += 1; } s[y * size + x] = v / c; }
    const read = (x, y) => s[Math.max(0, Math.min(size - 1, y)) * size + Math.max(0, Math.min(size - 1, x))];
    for (let y = 0; y < big; y++) for (let x = 0; x < big; x++) { const u = ((x + 0.5) * size) / big - 0.5, v = ((y + 0.5) * size) / big - 0.5, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, val = size === big ? read(x, y) : (read(i, j) * (1 - p) + read(i + 1, j) * p) * (1 - q) + (read(i, j + 1) * (1 - p) + read(i + 1, j + 1) * p) * q; g.g[(n * H + Math.round((H - big) / 2) + y) * W + x0 + x] = 0.04 + 0.9 * val; } };
  at(96, 12); at(32, 140); at(18, 204); at(14, 250); at(18, 300, 96); at(12, 430, 96); });
  return png(g);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), out = args.includes('--out') ? args.splice(args.indexOf('--out'), 2)[1] : null, json = args.includes('--json'), from = args.includes('--from') ? args.splice(args.indexOf('--from'), 2)[1] : './marks.mjs', names = args.filter((v) => !v.startsWith('--')).flatMap((v) => v.split(',')), ICONS = await marksOf(from), all = names.length ? names : Object.keys(ICONS);
  for (const k of all) if (!ICONS[k]) throw new Error(`No icon called ${k}.`);
  const rows = all.map((k) => { const m = measure(ICONS[k]); return { name: k, ...m, faults: faults(m) }; });
  if (json) console.log(JSON.stringify(rows)); else for (const r of rows) console.log(`${r.name.padEnd(9)} ink ${r.ink}  margin ${r.margin}  clogged ${r.clogged}  off ${r.off}  ${r.faults.join('; ') || 'fits'}`);
  if (out) { writeFileSync(out, sheet(all.map((k) => ICONS[k]))); console.log(out); }
  process.exitCode = rows.some((r) => r.faults.length) ? 1 : 0;
}

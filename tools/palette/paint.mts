/**
 * A pass of a loaded brush as a mask: cut on the slant where it begins (hand.ts HELD), worn by the wall, its bristles letting go one by one where the paint runs out.
 * It is the one mark for "finished" (docs/palette.md). Numbers in, a PNG with only an alpha out; no color.
 *   passOf({ long, wide, rise, bow, dry, seed }) -> { w, h, a: Float32Array 0..1 }      png(pass) -> Buffer
 */
import { deflateSync } from 'node:zlib';
import { HELD, dice } from './hand.ts';

const clamp = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Soft noise on a grid of its own. */
function field(roll, w, h, cx, cy) {
  const gw = Math.ceil(w / cx) + 2, g = Float32Array.from({ length: gw * (Math.ceil(h / cy) + 2) }, roll);
  return (x, y) => { const px = clamp(x / w) * (w / cx), py = clamp(y / h) * (h / cy), i = Math.floor(px), k = Math.floor(py), [u, v] = [px - i, py - k].map((t) => t * t * (3 - 2 * t)), at = (a, b) => g[b * gw + a]; return (at(i, k) * (1 - u) + at(i + 1, k) * u) * (1 - v) + (at(i, k + 1) * (1 - u) + at(i + 1, k + 1) * u) * v; };
}
/** long, wide: the pass, dots; rise: how far up it goes, a share of its length; bow: how much it bends; dry: where along it the paint begins to run out, from the end */
export function passOf({ long, wide, rise = 0.2, bow = 0.04, dry = 0.5, seed = 4 }) {
  const roll = dice(seed), k = wide / 150, m = Math.round(wide * 0.36), w = Math.round(long * 1.08 + 2 * m), h = Math.round(wide * 1.25 + rise * long + bow * long), a = new Float32Array(w * h), lean = Math.tan(((90 + HELD) * Math.PI) / 180) ** -1;
  const hair = field(roll, w, h, long / 3, wide / 15), fine = field(roll, w, h, long / 7, wide / 32), grain = field(roll, w, h, 5 * k, 3.2 * k), [top, low] = [0, 1].map(() => [field(roll, w, 2, 38 * k, 1), field(roll, w, 2, 7 * k, 1)]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x - m) / long, mid = h / 2 + (rise * long) / 2 + (bow * long) / 2 - rise * (x - m) - bow * long * Math.sin(clamp(u) * Math.PI), v = (y - mid) / wide, line = clamp((v + 0.6) / 1.2) * h;
    const up = -0.5 + 0.05 * (top[0](x, 0) - 0.2) + 0.022 * top[1](x, 0), down = 0.5 - 0.05 * (low[0](x, 0) - 0.2) - 0.022 * low[1](x, 0), body = smooth(-1.2, 1.6, Math.min(v - up, down - v) * wide);
    if (body === 0) continue;
    const streak = 0.6 * hair(x, line) + 0.4 * fine(x, line), wet = 1 - smooth(1 - dry, 1.08, u), ends = 0.8 + 0.24 * hair(m, line) + 0.05 * (fine(x, line) - 0.5);
    const head = smooth(-1, 2, u * long + v * wide * lean * 0.9 + (top[1](x, 1) - 0.5) * 3 * k), tail = smooth(0, 0.035, ends - u), dryness = 0.03 + 0.62 * (1 - wet) + 0.1 * (1 - smooth(0, 0.1, Math.min(v + 0.5, 0.5 - v))), ink = 0.62 * streak + 0.38 * grain(x, y);
    a[y * w + x] = body * head * tail * smooth(dryness - 0.05, dryness + 0.06, ink) * (1 - 0.8 * (u > 0.12 ? smooth(0.84, 0.93, grain(x, y) * 0.75 + roll() * 0.25) : 0));
  }
  return { w, h, a };
}
const TABLE = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = TABLE[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8); out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4); return out; };
/** 16 steps of alpha are enough for paint, and make a small file. g: how light each dot is, 0..1; without it all are black, for a mask. */
export function png({ w, h, a, g }: { w: number, h: number, a: Float32Array, g?: Float32Array }) {
  const row = w * 2 + 1, raw = Buffer.alloc(row * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { raw[y * row + 2 + x * 2] = Math.round(a[y * w + x] * 15) * 17; if (g) raw[y * row + 1 + x * 2] = Math.round(g[y * w + x] * 255); }
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 4, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

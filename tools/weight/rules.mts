/**
 * For each kind of file: how many bytes could go with nothing lost? A rule tries the packings that are known for its kind on the file itself, so no number has to
 * be set or kept by anybody. A kind with no rule stops the release: that is how a new kind of file (the film man's shape, Dec 29) got out twice as big as it had to be.
 * Every rule: (bytes, near) => { left, how } or { stop }. left: bytes on the wire that could go; near(name): a file beside it, or null.
 */
import { deflateRawSync, deflateSync, gunzipSync, gzipSync, inflateSync } from 'node:zlib';
import { extname } from 'node:path';
import { pinned } from '../bundle/rspack.mts';
import { slim } from './slim.mts';
import { unpack } from '../../src/lifter3d/body.ts';
import { unfold } from '../../src/lifter3d/film-man-file.ts';
import { whole } from '../lifter3d/film-man/squeeze.mts';

/** GitHub Pages sends these squeezed (gzip, never brotli; read off the live site Dec 29, 2026); pictures and films go as they are. */
const SQUEEZED = /\.([jt]s|mjs|css|html|json|jsonl|txt|md|svg|webmanifest|bin)$|LICENSE$/;
const gz = (b) => gzipSync(b).length, flat = (b) => deflateRawSync(b).length;
export const sent = (name, bytes) => (SQUEEZED.test(name) ? Math.min(gz(bytes), bytes.length) : bytes.length);

// ---- words
const words = (name) => async (b) => {
  if (!b.length) return { left: 0 };
  const script = /\.m?[jt]s$/.test(name);
  try {
    const now = script ? (await (await pinned()).experiments.swc.minify(`${b}`, { module: true, compress: true, mangle: true, format: { comments: false } })).code : slim(name, `${b}`);
    return { left: gz(b) - gz(Buffer.from(now)), how: `it carries notes or empty room: ${script ? 'every script a page names goes through tools/bundle/bundle.mts' : 'build-site.sh runs tools/weight/slim.mts'}, so see what the build said about this one` };
  } catch (e) { return { stop: `can't be read, so its notes go out with it (${e.message.split('\n')[0]})` }; }
};

// ---- pictures: what a file carries that no screen shows
function png(b) {
  let extra = 0, at = 8, head = null; const data = [];
  while (at < b.length) { const n = b.readUInt32BE(at), kind = b.toString('latin1', at + 4, at + 8); if (kind === 'IHDR') head = b.subarray(at + 8, at + 8 + n); else if (kind === 'IDAT') data.push(b.subarray(at + 8, at + 8 + n)); else if (/^(tEXt|zTXt|iTXt|eXIf|tIME|iCCP)$/.test(kind)) extra += n + 12; at += n + 12; if (kind === 'IEND') { extra += b.length - at; break; } }
  const was = Buffer.concat(data), raw = inflateSync(was), dots = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[head[9]] * head[8], row = Math.ceil((head.readUInt32BE(0) * dots) / 8) + 1, bpp = Math.max(1, dots >> 3);
  let best = deflateSync(raw, { level: 9 }).length;
  if (!head[12]) { // the rows as colors, then each way of guessing a dot from its neighbors
    const plain = Buffer.alloc(raw.length), rows = raw.length / row, near = (i, k, r) => [k > bpp ? plain[i - bpp] : 0, r ? plain[i - row] : 0, r && k > bpp ? plain[i - row - bpp] : 0];
    const guess = (f, [a, u, c]: number[]) => { if (f < 2) return f ? a : 0; if (f === 2) return u; if (f === 3) return (a + u) >> 1; const p = a + u - c, x = Math.abs(p - a), y = Math.abs(p - u), z = Math.abs(p - c); return x <= y && x <= z ? a : y <= z ? u : c; };
    for (let r = 0; r < rows; r++) for (let k = 1; k < row; k++) { const i = r * row + k; plain[i] = raw[i] + guess(raw[r * row], near(i, k, r)); }
    const tries = [0, 1, 2, 3, 4].map((f) => { const o = Buffer.alloc(raw.length); for (let r = 0; r < rows; r++) { o[r * row] = f; for (let k = 1; k < row; k++) { const i = r * row + k; o[i] = plain[i] - guess(f, near(i, k, r)); } } return o; });
    const mix = Buffer.alloc(raw.length); for (let r = 0; r < rows; r++) { const pick = tries.map((t) => t.subarray(r * row, (r + 1) * row)).map((t) => [t, t.subarray(1).reduce((a, v) => a + (v < 128 ? v : 256 - v), 0)] as const).sort((x, y) => x[1] - y[1])[0][0]; pick.copy(mix, r * row); }
    for (const t of [...tries, mix]) best = Math.min(best, deflateSync(t, { level: 9 }).length);
  }
  return { left: extra + Math.max(0, was.length - best), how: 'pack it again with oxipng or zopflipng --strip: the same dots' };
}
function jpg(b) {
  let at = 2, extra = 0, tight = false; // tight: written in passes, which always comes with tables made for this very picture
  while (at < b.length && b[at] === 0xff && b[at + 1] !== 0xda) { const kind = b[at + 1], n = b.readUInt16BE(at + 2) + 2; if ((kind > 0xe0 && kind < 0xee) || kind === 0xef || kind === 0xfe) extra += n; if (kind === 0xc2) tight = true; at += n; }
  extra += b.length - (b.lastIndexOf(Buffer.from([0xff, 0xd9])) + 2);
  return { left: extra + (tight ? 0 : Math.round(b.length * 0.06)), how: 'jpegtran -optimize -progressive -copy none: the same dots' }; // 6%: what it took off our 18 photos (Dec 30)
}
function webp(b) {
  let extra = 0, at = 12; while (at + 8 <= b.length) { const n = b.readUInt32LE(at + 4), whole8 = 8 + n + (n & 1); if (/^(EXIF|XMP |ICCP)$/.test(b.toString('latin1', at, at + 4))) extra += whole8; at += whole8; }
  return { left: extra + Math.max(0, b.length - (b.readUInt32LE(4) + 8)), how: 'webpmux -strip all: the same dots' };
}

// ---- films
const BOX = /^(moov|trak|mdia|minf|stbl)$/;
function boxes(b, from = 0, to = b.length, out = []) {
  for (let at = from; at + 8 <= to;) { let n = b.readUInt32BE(at); const kind = b.toString('latin1', at + 4, at + 8); if (n === 1) n = Number(b.readBigUInt64BE(at + 8)); if (n < 8) n = to - at; const x = { kind, at, n, in: [] }; if (BOX.test(kind)) boxes(b, at + 8, at + n, x.in); out.push(x); at += n; }
  return out;
}
const find = (list, kind) => list.flatMap((x) => [...(x.kind === kind ? [x] : []), ...find(x.in, kind)]);
function mp4(b) {
  const all = boxes(b), of = (k) => find(all, k), size = (l) => l.reduce((a, x) => a + x.n, 0); let shown = 0, unseen = 0;
  for (const t of of('trak')) {
    const h = find([t], 'hdlr')[0], s = find([t], 'stsz')[0], one = b.readUInt32BE(s.at + 12), n = b.readUInt32BE(s.at + 16); let sum = one * n; if (!one) for (let i = 0; i < n; i++) sum += b.readUInt32BE(s.at + 20 + i * 4);
    if (b.toString('latin1', h.at + 16, h.at + 20) === 'vide') shown += sum; else unseen += sum + t.n; // our films have no sound: one that needs it gets a rule of its own
  }
  return { left: unseen + size([...of('free'), ...of('skip'), ...of('udta'), ...of('meta'), ...of('uuid')]) + Math.max(0, size(of('mdat')) - 8 * of('mdat').length - shown - unseen), how: 'ffmpeg -i in.mp4 -map 0:v:0 -c copy -map_metadata -1 -movflags +faststart out.mp4: the same pictures' };
}

// ---- shapes
type Numbers = ArrayLike<number> & { BYTES_PER_ELEMENT?: number };
type Solid = { index: Numbers; n: number; cols: [Numbers, number][] };
/** How each file is opened: its solid parts as plain numbers, and rest: what the other parts in it take, for which nothing here knows a better way. */
type Opened = { solids: Solid[]; rest: number };
const solidOf = (p: Record<string, Numbers>): Solid => ({ index: p.I, n: p.P.length / 3, cols: Object.entries({ P: 3, N: 4, Q: 4, W: 4, A: 1, U: 2 }).filter(([k]) => p[k]).map(([k, w]) => [p[k], w]) });
const man = (m: { parts: Record<string, Record<string, Numbers>> }, meta, b: Buffer): Opened => ({ solids: Object.values(m.parts).filter((p) => p.I).map(solidOf), rest: Object.entries(meta.parts).filter(([k]) => !m.parts[k].I).flatMap(([, p]) => Object.values(p)).filter((c) => Array.isArray(c) && c.length === 4).reduce((a, [at, n, w, by]) => a + flat(b.subarray(at, at + n * w * by)), 0) });
const OPEN: [RegExp, (b: Buffer, near) => Opened|Promise<Opened>][] = [
  [/lifter3d\/man\/\w+\/shape\.bin$/, async (b, near) => { const meta = JSON.parse(near('shape.json')); return man(await unfold(meta, new Uint8Array(b)), meta, b); }],
  [/lifter3d\/man\/\w+\/man\.bin$/, (b, near) => { const meta = JSON.parse(near('man.json')); return man(whole(meta, new Uint8Array(b)), meta, b); }], // how he was written until Dec 30
  [/lifter3d\/body\/body\.bin$/, (b, near) => { const info = JSON.parse(near('body.json')), u = unpack(info, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), step = Math.max(...info.hi.map((h, a) => h - info.lo[a])) / 32767; return { rest: 0, solids: [{ index: u.index, n: info.points, cols: [[Uint16Array.from(u.pos, (v, i) => Math.round((v - info.lo[i % 3]) / step)), 3], ...[u.who, u.how].map((c): [Numbers, number] => [c, 4]), [u.tone, 1]] }] }; }],
];
/** What a set of numbers takes as steps from a guess, low bytes apart from high ones. */
function steps(data, wide, order, guess) {
  const two = data.BYTES_PER_ELEMENT > 1, m = order.length * wide, lo = Buffer.alloc(m), hi = Buffer.alloc(two ? m : 0); let k = 0;
  for (let c = 0; c < wide; c++) for (const v of order) { let d = data[v * wide + c] - guess(v, c, data, wide); if (two) { d = (d << 16) >> 16; d = (d << 1) ^ (d >> 31); hi[k] = d >> 8; } lo[k++] = d; }
  return flat(two ? Buffer.concat([lo, hi]) : lo);
}
/**
 * How small a shape gets the way meshoptimizer and Draco go about it: walk over the triangles from neighbor to neighbor, number the points as they are first met,
 * and guess each point from the triangle beside it. Not the smallest there is, but nobody needs more than this.
 */
export function shape({ index: I, n, cols }) {
  const T = I.length / 3, edge = new Map(), key = (a, b) => a * n + b; for (let i = 0; i < I.length; i++) edge.set(key(I[i], I[i - (i % 3) + ((i + 1) % 3)]), i - (i % 3) + ((i + 2) % 3));
  const place = new Int32Array(n).fill(-1), from = new Int32Array(n * 3).fill(-1), order = [], done = new Uint8Array(T), codes = [], far = []; let last = -1;
  const see = (v, ...by) => { if (place[v] < 0) { place[v] = order.push(v) - 1; by.forEach((g, i) => { from[v * 3 + i] = g; }); codes.push(0); } else { const d = order.length - place[v]; if (d < 250) codes.push(d); else { codes.push(255); far.push(d & 255, d >> 8); } } };
  for (let s = 0; s < T; s++) {
    if (done[s]) continue; done[s] = 1; const [a, b, c] = I.subarray(s * 3, s * 3 + 3), q = [b, a, c, c, b, a, a, c, b]; see(a, last); see(b, a); see(c, b);
    while (q.length) { const o = q.pop(), y = q.pop(), x = q.pop(), i = edge.get(key(x, y)); if (i === undefined || done[(i / 3) | 0]) { codes.push(254); continue; } done[(i / 3) | 0] = 1; const v = I[i]; see(v, x, y, o); q.push(v, y, x, x, v, y); last = v; }
  }
  const beside = (v, c, d, w) => (from[v * 3] < 0 ? 0 : d[from[v * 3] * w + c]), across = (v, c, d, w) => (from[v * 3 + 1] < 0 ? beside(v, c, d, w) : beside(v, c, d, w) + d[from[v * 3 + 1] * w + c] - d[from[v * 3 + 2] * w + c]);
  return flat(Buffer.from(codes)) + flat(Buffer.from(far)) + cols.reduce((sum, [d, w]) => sum + Math.min(steps(d, w, order, beside), steps(d, w, order, across)), 0);
}
async function bin(b, near, name, open = OPEN) {
  const inside = b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b, now = sent(name, b), tight = Math.max(0, now - gzipSync(inside, { level: 9 }).length);
  const how = open.find(([where]) => where.test(name))?.[1]; if (!how) return now < 40000 ? { left: tight, how: 'gzip -9' } : { stop: `no rule can open it, so nobody knows if ${Math.round(now / 1024)} KB is much: say in OPEN (tools/weight/rules.mts) how to read it as numbers` };
  const { solids, rest } = await how(inside, near);
  return { left: Math.max(tight, now - rest - solids.reduce((a, p) => a + shape(p), 0)), how: 'node tools/lifter3d/film-man/squeeze.mts, or its way with a new shape: neighbors after each other, each point guessed from the triangle beside it' };
}

const free = () => ({ left: 0 }); // read by us, never by a phone in a workout
const RULES = { '.png': png, '.jpg': jpg, '.webp': webp, '.mp4': mp4, '.jsonl': free, '.txt': free, '.md': free, '.LICENSE': free };
/** @param name its path in the site */
export async function look(name: string, bytes: Buffer, near: (name: string) => Buffer|null = () => null): Promise<{ left?: number, how?: string, stop?: string }> {
  const kind = extname(name), rule = kind === '.bin' ? (b, n) => bin(b, n, name) : /^\.([jt]s|mjs|css|html|json|webmanifest)$/.test(kind) ? words(name) : RULES[kind];
  if (!rule) return { stop: `nothing here knows ${kind || 'this kind of'} files: add a rule to tools/weight/rules.mts that tries what is known to pack them` };
  try { return await rule(bytes, near); } catch (e) { return { stop: `can't be read: ${e.message}` }; }
}

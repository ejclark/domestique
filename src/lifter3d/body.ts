/** The baked body, read into numbers. No three.js here, so a test can read it too. */
import { makeRig } from './rig.ts';
import { readTank } from './tank-file.ts';

const FINE = 32767; // steps along his longest side: a twentieth of a millimetre each

let own = null;
/** This page's one body, fetched once however often it is asked for, so it can be on its way before the code that draws him is here. */
export const theBody = () => (own ??= loadBody());
/** Read the baked body. */
export async function loadBody(base = new URL('./body/', import.meta.url)) {
  const bytes = async (name) => { const r = await fetch(new URL(name, base)); return r.ok === false ? null : r.arrayBuffer(); };
  // body.txt is the same file under a name that a laptop's server started before today lets through (tools/local/serve.mts, TYPES)
  const [info, bin, tank] = await Promise.all([fetch(new URL('body.json', base)).then((r) => r.json()), bytes('body.bin').then((b) => b ?? bytes('body.txt')), bytes('tank.bin').catch(() => null)]);
  if (!bin) throw new Error('the body file is not here');
  return { ...unpack(info, await opened(bin)), tank: tank && readTank(await opened(tank), info.points) }; // without it he is bare, and everything else works
}
/** The file is squeezed with gzip: these are the bytes inside it. Bytes that were never squeezed come back as they are. */
export async function opened(bin) {
  const b = new Uint8Array(bin, 0, 2);
  return b[0] !== 0x1f || b[1] !== 0x8b ? bin : new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
/** Let the page do what waits: a tap, the count, a word. Not a timer: those wait a second in a page that isn't looked at. */
export const turn = () => new Promise<void>((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
const longest = (info) => Math.max(...info.hi.map((h, a) => h - info.lo[a]));
/** What unpack() undoes. Each value is kept as its step from the one before, low bytes apart from high ones: steps are small and squeeze to half. */
export function pack(info, { pos, index, who, how, tone }) {
  const n = info.points, t = index.length, out = new Uint8Array(n * 6 + t * 2 + n * 9), step = longest(info) / FINE;
  let at = 0; const two = (list) => { list.forEach((v, i) => { out[at + i] = v; out[at + list.length + i] = v >> 8; }); at += list.length * 2; };
  for (let a = 0; a < 3; a++) { let was = 0; two(Array.from({ length: n }, (_, i) => { const v = Math.round((pos[i * 3 + a] - info.lo[a]) / step), d = v - was; was = v; return (d << 1) ^ (d >> 31); })); }
  let top = 0; two(Array.from<number, number>(index, (v) => { const d = top - v; if (d < 0) throw new Error('points must be numbered in the order the triangles first use them'); if (!d) top++; return d; }));
  out.set(who, at); at += n * 4;
  for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) out[at++] = how[i * 4 + k] - (i ? how[i * 4 - 4 + k] : 0);
  for (let i = 0; i < n; i++) out[at++] = tone[i] - (i ? tone[i - 1] : 0);
  return out;
}
/** The bytes as numbers. */
export function unpack(info, bin) {
  const n = info.points, t = Object.values<number>(info.parts).reduce((a, b) => a + b, 0), b = new Uint8Array(bin), step = longest(info) / FINE;
  if (b.length !== n * 6 + t * 2 + n * 9) throw new Error('not the body body.json tells of: open the file with opened() first');
  let at = 0; const two = (len, each) => { for (let i = 0; i < len; i++) each(b[at + i] | (b[at + len + i] << 8), i); at += len * 2; };
  const pos = new Float32Array(n * 3), index = new Uint16Array(t), how = new Uint8Array(n * 4), tone = new Uint8Array(n);
  for (let a = 0; a < 3; a++) { let v = 0; two(n, (z, i) => { v += (z >>> 1) ^ -(z & 1); pos[i * 3 + a] = info.lo[a] + v * step; }); }
  let top = 0; two(t, (d, i) => { index[i] = top - d; if (!d) top++; });
  const who = b.slice(at, at + n * 4); at += n * 4;
  for (let k = 0; k < 4; k++) for (let i = 0, v = 0; i < n; i++) how[i * 4 + k] = v = (v + b[at++]) & 255;
  for (let i = 0, v = 0; i < n; i++) tone[i] = v = (v + b[at++]) & 255;
  return { info, rig: makeRig(info.bones), pos, index, who, how, tone };
}

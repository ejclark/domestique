#!/usr/bin/env node
/**
 * Writes the drawn body down in an order that packs well: triangle after neighboring triangle, points as they are first met. Not a number of it changes, only what stands
 * beside what, and gzip finds far more to leave out (Dec 30: 283 KB became 175). The tank has a row for each of the same points, so it is written along.
 *   node tools/weight/neighbors.mjs          after tools/lifter3d/bake.mjs or a new tank
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { pack, unpack } from '../../src/lifter3d/body.js';

const DIR = new URL('../../src/lifter3d/body/', import.meta.url), at = (name) => new URL(name, DIR);
const whole = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);

/** @param {Uint16Array} index @param {number} n points @param {number[]} parts how many corners each part has: a part stays where it is @returns {{ index: Uint16Array, order: number[] }} order: which point now stands where */
export function neighbors(index, n, parts) {
  const out = [], place = new Int32Array(n).fill(-1), order = [], key = (a, b) => a * n + b; let from = 0;
  const put = (...t) => { for (const v of t) { if (place[v] < 0) place[v] = order.push(v) - 1; out.push(place[v]); } };
  for (const len of parts) {
    const I = index.subarray(from, (from += len)), edge = new Map(), done = new Uint8Array(len / 3); for (let i = 0; i < len; i++) edge.set(key(I[i], I[i - (i % 3) + ((i + 1) % 3)]), i - (i % 3) + ((i + 2) % 3));
    for (let s = 0; s < len; s += 3) {
      if (done[s / 3]) continue; done[s / 3] = 1; const [a, b, c] = I.subarray(s, s + 3), open = [[b, a], [c, b], [a, c]]; put(a, b, c);
      while (open.length) { const [x, y] = open.pop(), i = edge.get(key(x, y)), t = (i / 3) | 0; if (i === undefined || done[t]) continue; done[t] = 1; put(x, y, I[i]); open.push([I[i], y], [x, I[i]]); }
    }
  }
  for (let v = 0; v < n; v++) if (place[v] < 0) place[v] = order.push(v) - 1;
  return { index: Uint16Array.from(out), order };
}
/** Rows of a list in another order. */
export const rows = (list, wide, order) => { const out = new list.constructor(list.length); order.forEach((v, i) => { for (let k = 0; k < wide; k++) out[i * wide + k] = list[v * wide + k]; }); return out; };

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const info = JSON.parse(readFileSync(at('body.json'))), was = readFileSync(at('body.bin')), tank = readFileSync(at('tank.bin')), u = unpack(info, whole(gunzipSync(was))), cloth = gunzipSync(tank), n = info.points;
  const { index, order } = neighbors(u.index, n, Object.values(info.parts)), now = { index, pos: rows(u.pos, 3, order), who: rows(u.who, 4, order), how: rows(u.how, 4, order), tone: rows(u.tone, 1, order) };
  const bin = gzipSync(pack(info, now), { level: 9 }), back = unpack(info, whole(gunzipSync(bin)));
  for (const k of Object.keys(now)) if (!back[k].every((v, i) => v === now[k][i])) throw new Error(`${k} would not be the same`);
  if (new Set(order).size !== n || cloth.length !== n * 4) throw new Error('not a tank for this body');
  const worn = gzipSync(Buffer.concat([0, 1, 2, 3].map((k) => rows(cloth.subarray(k * n, k * n + n), 1, order))), { level: 9 });
  if (bin.length >= was.length) console.log('as good as it was: nothing written'); else { writeFileSync(at('body.bin'), bin); writeFileSync(at('tank.bin'), worn); console.log(JSON.stringify({ body: [was.length, bin.length], tank: [tank.length, worn.length] })); }
}

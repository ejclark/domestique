#!/usr/bin/env node
/**
 * Makes a model's file small without losing a number: what repeats is stored once, and what can be worked out from the rest isn't stored. For the film man, and for any model
 * that has solid parts (points, the way they face, bones, triangles, a place in a picture) or hairs.
 *
 *   node tools/lifter3d/film-man/squeeze.mts <folder with man.json and man.bin> <out folder>
 *
 * In: every column whole, as its step from the row before, low bytes apart from high ones, gzip (the maker's scripts write that). Out: shape.json and shape.bin, which
 * src/lifter3d/film-man-file.ts reads. The numbers are read back before anything is written, and one that differs stops it. The order changes: triangles beside each other
 * follow each other, and so do hairs. With python's zopfli here the same bytes are packed some 4% tighter (pip install zopfli); browsers unpack both.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { MARK, VERSION, cubes, hairs, solid, unfold, walk } from '../../../src/lifter3d/film-man-file.ts';

const WIDE = { P: 3, N: 4, Q: 4, W: 4, A: 1, U: 2 };
/** Where a column stands in the file: from which byte on, its rows, how wide one is, and bytes a number. */
type Col = [at: number, rows: number, wide: number, bytes: number];
/** JSON.parse takes a file's bytes as they come, too. */
type Reads = { parse(text: string | Buffer): Parameters<typeof whole>[0] };
/** A column as the maker's scripts write it. */
export function column(b, [at, n, wide, bytes]: number[]) {
  const out = bytes === 2 ? new Uint16Array(n * wide) : new Uint8Array(n * wide), all = n * wide;
  for (let c = 0; c < wide; c++) for (let i = 0, v = 0, k = at + c * n; i < n; i++, k++) {
    if (bytes === 1) v = (v + b[k]) & 255; else { const z = b[k] | (b[k + all] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; }
    out[i * wide + c] = v;
  }
  return out;
}
/** The maker's file with every column read. */
export const whole = (meta, b) => ({ head: meta.head, parts: Object.fromEntries(Object.entries(meta.parts).map(([k, p]) => [k, Object.fromEntries(Object.entries(p).map(([c, v]) => [c, Array.isArray(v) && v.length === 4 ? column(b, v) : v]))])) });

/** The way round the triangles that film-man-file.ts walk() goes, and what it has to be told on the way. tri: corners, three a triangle; V: a corner's point. */
function trail(tri, V, n) {
  const t = tri.length / 3, w = V.length, at = new Map(), key = (a, b) => a * 65536 + b, P = (i, e) => V[tri[i * 3 + (e % 3)]];
  for (let i = 0; i < t; i++) for (let e = 0; e < 3; e++) { const k = key(P(i, e), P(i, e + 1)); if (at.has(k)) at.get(k).push(i); else at.set(k, [i]); }
  const none = (k) => new Int32Array(k).fill(-1), done = new Uint8Array(t), now = none(n), nowC = none(w), points = [], corners = [], I = [], J = [], K = [], gates = [], next = none(n), prev = none(n), own = Array.from({ length: n }, () => []);
  const put = (i, e, beside) => { // the triangle from its corner e on: is each corner the one beside it, another of that point, or new?
    done[i] = 1; let k = 0; [0, 1, 2].forEach((s) => {
      const c = tri[i * 3 + ((e + s) % 3)], mine = own[V[c]], same = beside[s] >= 0 ? beside[s] : mine[0] ?? -1, rest = mine.filter((x) => x !== same), d = c === same ? 0 : nowC[c] >= 0 ? rest.indexOf(c) + 2 : same < 0 ? 0 : 1;
      if (d > 5) throw new Error('a point with more places in the picture than a step can say'); k += d * 6 ** s; if (nowC[c] < 0) { nowC[c] = corners.push(c) - 1; mine.unshift(c); }
    }); K.push(k); return [0, 1, 2].map((s) => tri[i * 3 + ((e + s) % 3)]);
  };
  const edge = (a, b, ca, cb) => { next[a] = prev[b] = gates.push([a, b, ca, cb]) - 1; }, shut = (g) => { const [a, b] = gates[g]; gates[g][0] = -1; if (next[a] === g) next[a] = -1; if (prev[b] === g) prev[b] = -1; };
  const tell = (v) => { if (now[v] < 0) { now[v] = points.push(v) - 1; I.push(1); } else { I.push(5); J.push(points.length - 1 - now[v]); } };
  for (let head = 0, seed = 0; ;) {
    if (head === gates.length) {
      while (seed < t && done[seed]) seed++; if (seed === t) break;
      const v = [0, 1, 2].map((e) => P(seed, e)); v.forEach(tell); const c = put(seed, 0, [-1, -1, -1]); for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) edge(v[i], v[j], c[i], c[j]); continue;
    }
    const g = head++, [a, b, ca, cb] = gates[g]; if (a < 0) continue; shut(g);
    const i = at.get(key(b, a))?.find((x) => !done[x]); if (i === undefined) { I.push(0); continue; }
    const e = [0, 1, 2].find((x) => P(i, x) === b && P(i, x + 1) === a), v = P(i, e + 2), right = next[b] >= 0 && gates[next[b]][1] === v ? next[b] : -1, left = prev[a] >= 0 && gates[prev[a]][0] === v ? prev[a] : -1;
    if (right >= 0 || left >= 0) I.push(right < 0 ? 3 : left < 0 ? 2 : 4); else tell(v);
    const c = put(i, e, [cb, ca, right >= 0 ? gates[right][3] : left >= 0 ? gates[left][2] : -1]);
    if (right >= 0) shut(right); if (left >= 0) shut(left); else edge(a, v, c[1], c[2]); if (right < 0) edge(v, b, c[2], c[0]);
  }
  return { I, J, K, points, corners };
}

/** Everything that is written: add(numbers, wide, bytes) for a column with nothing to guess from, writer(col) for one that film-man-file.ts guesses along. */
function sheaf() {
  const all = []; let at = 0;
  const keep = (list, wide, bytes) => { const col: Col = [at, list.length / wide, wide, bytes], b = new Uint8Array(list.length * bytes); at += b.length; all.push(b); return { col, b }; };
  /** The same as reader() in film-man-file.ts, the other way round: it knows the number and writes down how far off the guess was. */
  const next = ({ col: [, n, wide, bytes], b }, truth) => ({ out: truth, next(i, c, guess) {
    const v = truth[i * wide + c], d = v - guess, k = c * n + i; if (bytes === 1) b[k] = d; else { const s = (d << 16) >> 16, z = (s << 1) ^ (s >> 15); b[k] = z; b[k + n * wide] = z >> 8; } return v;
  } });
  return { bytes: () => Buffer.concat(all), add(list, wide, bytes) { const { col, b } = keep(list, wide, bytes), w = next({ col, b }, list); for (let c = 0; c < wide; c++) for (let i = 0; i < col[1]; i++) w.next(i, c, 0); return col; }, guessed(truth, wide, bytes) { const kept = keep(truth, wide, bytes); return { col: kept.col, ...next(kept, truth) }; } };
}
const rows = (a, wide, order) => { const out = new a.constructor(order.length * wide); order.forEach((r, i) => { for (let k = 0; k < wide; k++) out[i * wide + k] = a[r * wide + k]; }); return out; };

function packSolid(part, f) {
  const has = Object.keys(WIDE).filter((k) => part[k]), once = has.filter((k) => k !== 'U'), count = part.P.length / 3, V = new Int32Array(count), first = [], ids = new Map();
  for (let i = 0; i < count; i++) { const k = once.map((c) => part[c].slice(i * WIDE[c], (i + 1) * WIDE[c]).join()).join(';'); if (!ids.has(k)) ids.set(k, first.push(i) - 1); V[i] = ids.get(k); } // points on a seam are there twice
  const { I, J, K, points, corners } = trail(part.I, V, first.length), meta: { lo: number[], step: number, n: number, t: number, w: number, I: Col, J: Col, K?: Col } = {
    lo: part.lo, step: part.step, n: first.length, t: part.I.length / 3, w: count,
    I: f.add(Uint8Array.from(I), 1, 1),
    J: f.add(Uint16Array.from(J), 1, 2),
  }; if (first.length < count) meta.K = f.add(Uint8Array.from(K), 1, 1);
  const cols: Loose = {}; for (const k of has) { const wide = WIDE[k], bytes = part[k].BYTES_PER_ELEMENT; cols[k] = f.guessed(k === 'U' ? rows(part.U, 2, corners) : rows(part[k], wide, points.map((p) => first[p])), wide, bytes); meta[k] = cols[k].col; }
  const back = new Map(Object.values(cols).map((c) => [c.col, c])), path = walk(meta, I, J, meta.K && K);
  solid(meta, (col) => back.get(col), path); return meta;
}

/** Near hairs one after the other, that lie the same way: from each to the nearest one left. */
function chain(list, feature) {
  const CELL = 1500, room = new Map(), cell = (f) => f.slice(0, 3).map((v) => Math.floor(v / CELL)), key = ([x, y, z]) => (x * 1024 + y) * 1024 + z, F = new Map<number, number[]>(list.map((k) => [k, feature(k)]));
  for (const k of list) { const c = key(cell(F.get(k))); if (room.has(c)) room.get(c).push(k); else room.set(c, [k]); }
  const out = [], left = new Set(list); let now = list[0];
  while (now !== undefined) {
    out.push(now); left.delete(now); const c = cell(F.get(now)), home = room.get(key(c)); home.splice(home.indexOf(now), 1); let best, least = Infinity;
    for (let r = 0; r < 4 && best === undefined; r++) for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) for (const k of room.get(key([c[0] + x, c[1] + y, c[2] + z])) ?? []) { const d = F.get(k).reduce((a, v, i) => a + Math.abs(v - F.get(now)[i]), 0); if (d < least) { least = d; best = k; } }
    now = best ?? left.values().next().value;
  }
  return out;
}
/** One number for a list of the same shape as another: how many times it is that one. off: the farthest any of it stays away. */
const times = (one, list) => { let a = 0, b = 0; one.forEach((v, i) => { a += v * list[i]; b += v * v; }); const s = a / b; return { s, off: Math.max(...one.map((v, i) => Math.abs(list[i] - s * v))) }; };
const short = (v) => +v.toPrecision(5);

function packHairs(part, f) {
  const m = part.L.length, start = []; { let i = 0; for (const l of part.L) { start.push(i); i += l; } }
  const of = (k, a, wide) => Array.from(a.subarray(start[k] * wide, (start[k] + part.L[k]) * wide)), found = [];
  for (let k = 0; k < m; k++) { const tone = of(k, part.C, 3), taper = of(k, part.R, 1), kind = found.find((x) => x.long === part.L[k] && times(x.tone, tone).off < 1.6 && times(x.taper, taper).off < 1.6); if (kind) kind.all.push(k); else found.push({ long: part.L[k], tone, taper, all: [k] }); }
  const p = part.P, order = [], kinds = [], strong = [];
  for (const kind of found) {
    const fits: Loose = {}; for (const c of ['tone', 'taper']) {
      const lists = kind.all.map((k) => (c === 'tone' ? of(k, part.C, 3) : of(k, part.R, 1))); let one = kind[c];
      for (let i = 0; i < 6; i++) { const sum = one.map(() => 0); let all = 0; for (const l of lists) { all += times(one, l).s; l.forEach((v, j) => { sum[j] += v; }); } one = sum.map((v) => v / all); }
      const most = Math.max(...lists.map((l) => times(one, l).s)) / 255; one = one.map((v) => short(v * most)); // so that a strand's own number fits a byte
      fits[c] = { one, at: new Map(kind.all.map((k, x) => { const s = Math.round(times(one, lists[x]).s); let best = s, least = Infinity; for (let v = Math.max(0, s - 6); v <= Math.min(255, s + 6); v++) { const d = lists[x].filter((y, j) => y !== Math.round(v * one[j])).length; if (d < least) { least = d; best = v; } } return [k, best]; })) };
    }
    const line = chain(kind.all, (k) => { const i = start[k] * 3; return [p[i], p[i + 1], p[i + 2], 2 * (p[i + 3] - p[i]), 2 * (p[i + 4] - p[i + 1]), 2 * (p[i + 5] - p[i + 2])]; });
    kinds.push({ many: line.length, long: kind.long, tone: fits.tone.one, taper: fits.taper.one }); for (const k of line) { order.push(k); strong.push(fits.tone.at.get(k), fits.taper.at.get(k)); }
  }
  const every = order.flatMap((k) => Array.from({ length: part.L[k] }, (_, q) => start[k] + q)), P = rows(p, 3, every), S = rows(part.S, 4, every), n = every.length, meta: { lo: number[], step: number, wide: number, m: number, n: number, kinds: object[], cube: number, off: number[], V?: Col, D?: Col } = { lo: part.lo, step: part.step, wide: part.wide, m, n, kinds, cube: 0.002 / part.step, off: [0, 0, 0] };
  // where the little cubes lie: two points of a hair beside each other with the same light are in one cube, so no wall runs between them
  for (let a = 0; a < 3; a++) { const walls = new Float64Array(2000); for (let i = 1; i < n; i++) { if ([0, 1, 2, 3].some((k) => S[i * 4 + k] !== S[i * 4 - 4 + k])) continue; const [x, y] = [P[i * 3 - 3 + a] / meta.cube, P[i * 3 + a] / meta.cube].sort((u, v) => u - v); if (y - x < 1) for (let q = Math.ceil((x % 1) * 2000); q < ((x % 1) + y - x) * 2000; q++) walls[q % 2000]++; }
    const least = Math.min(...walls), good = [...walls.keys()].filter((q) => walls[q] <= least + 3); meta.off[a] = good[good.length >> 1] / 2000; }
  const { cell } = cubes(P, meta), light = new Map(); cell.forEach((c, i) => { const l = S.subarray(i * 4, i * 4 + 4).join(), at = light.get(c) ?? light.set(c, new Map()).get(c); at.set(l, (at.get(l) ?? 0) + 1); });
  const B = Uint8Array.from([...light].sort(([a], [b]) => a - b).flatMap(([, l]) => [...l].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number)));
  const cols = { P: f.guessed(P, 3, 2), C: f.guessed(rows(part.C, 3, every), 3, 1), R: f.guessed(rows(part.R, 1, every), 1, 1), B: f.guessed(B, 4, 1), S: f.guessed(S, 4, 1) };
  meta.V = f.add(Uint8Array.from(strong), 2, 1); meta.D = f.add(rows(part.D, 1, order), 1, 1); for (const [k, c] of Object.entries(cols)) meta[k] = c.col;
  const V = { out: Uint8Array.from(strong), next() {} }, back = new Map(Object.values(cols).map((c) => [c.col, c])).set(meta.V, V).set(meta.D, { out: part.D, next() {} });
  hairs(meta, (col) => back.get(col)); return meta;
}

/** @param man every column whole @param unseen parts that no picture is laid on: their places in it aren't kept */
export function pack(man: { head: number, parts: Loose }, unseen: string[] = ['white', 'dome']): { meta: { v: number, id: string, head: number, parts: Loose, sum?: string, of?: string, skins?: string }, bytes: Buffer } {
  const f = sheaf(), parts: Loose = {}; for (const [k, p] of Object.entries(man.parts)) parts[k] = p.L ? packHairs(p, f) : packSolid(unseen.includes(k) ? { ...p, U: undefined } : p, f);
  const bytes = f.bytes(), id = createHash('sha256').update(`${VERSION} ${JSON.stringify(parts)}`).update(bytes).digest().subarray(0, MARK);
  return { meta: { v: VERSION, id: id.toString('hex'), head: man.head, parts }, bytes: Buffer.concat([bytes, id]) };
}

/** A model as a set of triangles or hairs, each with all its numbers, so that the order plays no part. A triangle may begin at any of its corners. */
export function same(a, b, unseen = ['white', 'dome']) {
  const digest = (list) => { const h = createHash('sha256'); for (const l of list.sort()) h.update(l).update('\n'); return h.digest('hex'); };
  const list = (name, p) => {
    if (p.L) { let i = 0; return Array.from<number, string>(p.L, (l, k) => { const at = i; i += l; return [p.D[k], ...([['P', 3], ['R', 1], ['S', 4], ['C', 3]] as const).map(([c, w]) => p[c].subarray(at * w, i * w).join())].join(';'); }); }
    const cols = Object.entries(WIDE).filter(([c]) => p[c] && !(c === 'U' && unseen.includes(name))), at = (i) => cols.map(([c, w]) => `${c}${p[c].subarray(i * w, (i + 1) * w).join()}`).join(' '), out = [];
    for (let t = 0; t < p.I.length; t += 3) { const v = [at(p.I[t]), at(p.I[t + 1]), at(p.I[t + 2])], low = v.indexOf([...v].sort()[0]); out.push([...v.slice(low), ...v.slice(0, low)].join('|')); } return out;
  };
  return Object.keys(a.parts).filter((k) => ['lo', 'step', 'wide'].some((x) => String(a.parts[k][x]) !== String(b.parts[k]?.[x])) || digest(list(k, a.parts[k])) !== digest(list(k, b.parts[k])));
}
/** All his numbers as read, in one word: kept in shape.json, so that a changed guess in film-man-file.ts that garbles the files we have fails a test. */
export function sum({ parts }) { const h = createHash('sha256'); for (const [k, p] of Object.entries(parts)) for (const c of Object.keys(p).sort()) if (p[c].BYTES_PER_ELEMENT) h.update(`${k}.${c}`).update(new Uint8Array(p[c].buffer, p[c].byteOffset, p[c].byteLength)); return h.digest('hex'); }
/** The pictures that lie on him, in one word. folder: phone or laptop */
export const skins = (folder) => createHash('sha256').update(Buffer.concat([join(folder, '../pores.webp'), ...readdirSync(folder).filter((x) => /webp$/.test(x)).sort().map((x) => join(folder, x))].map((x) => readFileSync(x)))).digest('hex');
/** gzip, by zopfli where python has it. */
export function gzip(bytes, quick = process.env.QUICK) {
  if (!quick) try { return execFileSync('python3', ['-c', 'import sys, zopfli.gzip as z; sys.stdout.buffer.write(z.compress(sys.stdin.buffer.read()))'], { input: bytes, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'ignore'] }); } catch { /* no zopfli here */ }
  return gzipSync(bytes, { level: 9 });
}

if (process.argv[1]?.endsWith('squeeze.mts')) {
  const [from, to] = process.argv.slice(2); if (!from || !to || !existsSync(join(from, 'man.bin'))) { console.error('usage: squeeze.mts <folder with man.json and man.bin> <out folder>'); process.exit(2); }
  const man = whole((JSON as Reads).parse(readFileSync(join(from, 'man.json'))), gunzipSync(readFileSync(join(from, 'man.bin')))), { meta, bytes } = pack(man), back = await unfold(JSON.parse(JSON.stringify(meta)), bytes), wrong = same(man, back);
  if (wrong.length) { console.error(`not the same numbers: ${wrong.join(', ')}. Nothing was written.`); process.exit(1); }
  meta.sum = sum(back);
  // who he is, whatever way he is written down: a picture made ahead has it in its name (tools/lifter3d/stills.mts), and only another man asks for new pictures
  const pictures = [['pores.webp', join(from, '../pores.webp')], ...readdirSync(from).filter((x) => /^man\.|webp$/.test(x)).sort().map((x) => [x, join(from, x)])]; meta.of = createHash('sha256').update(Buffer.concat(pictures.map(([, x]) => readFileSync(x)))).digest('hex');
  meta.skins = skins(from); // a picture changed without this step would leave `of` as it was: a test compares them
  const small = gzip(bytes); mkdirSync(to, { recursive: true }); writeFileSync(join(to, 'shape.bin'), small); writeFileSync(join(to, 'shape.json'), JSON.stringify(meta));
  console.log(`${readFileSync(join(from, 'man.bin')).length} -> ${small.length} bytes, the same numbers`); if (process.env.COLS) for (const [k, p] of Object.entries(meta.parts)) console.log(k, Object.entries<Col>(p).filter(([, c]) => Array.isArray(c) && c.length === 4 && typeof c[3] === 'number' && c[3] < 3).map(([c, [at, n, w, b]]) => `${c}:${gzipSync(bytes.subarray(at, at + n * w * b), { level: 9 }).length}`).join(' '));
}

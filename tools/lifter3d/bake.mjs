#!/usr/bin/env node
/**
 * Bakes the lifter's body from the MakeHuman base mesh (CC0, src/lifter3d/body/SOURCE.md)
 * into one small file the page can load: rest-pose points, triangles, and which bones move each point.
 *   node tools/lifter3d/bake.mjs <folder with 3dobjs/ rigs/ targets/>
 * A neutral athletic build, mixed from the pack's own shapes. It is nobody's likeness: the face is smoothed away.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = process.argv[2];
const OUT = process.argv[3] ?? fileURLToPath(new URL('../../src/lifter3d/body/', import.meta.url));
const read = (f) => readFileSync(join(SRC, f), 'utf8');

/** The build: [shape file, how much]. Race and look are an even mix; muscle sits between average and full. */
const MUSCLE = Number(process.env.MUSCLE ?? 0.8), IDEAL = Number(process.env.IDEAL ?? 0.8);
const third = ['african', 'asian', 'caucasian'].map((r) => [`macrodetails/${r}-male-young`, 1 / 3]);
const mixOf = (dir, tail = '') => [['average', 1 - MUSCLE], ['max', MUSCLE]].flatMap(([m, k]) => [['average', 0.8], ['min', 0.2]].map(([w, q]) => [`macrodetails/${dir}male-young-${m}muscle-${w}weight${tail}`, k * q]));
const both = (f, k) => ['l', 'r'].map((s) => [f.replace('*', s), k]);
const EXTRA = [...both('arms/*-upperarm-muscle-incr', 0.45), ...both('arms/*-upperarm-shoulder-muscle-incr', 0.4), ...both('arms/*-lowerarm-muscle-incr', 0.3), ['torso/torso-muscle-pectoral-incr', 0.55], ['torso/torso-muscle-dorsi-incr', 0.3], ['torso/torso-vshape-incr', 0.25], ['neck/neck-scale-horiz-incr', 0.3], ...both('hands/*-hand-scale-incr', 0.35), ['hands/measure-wrist-circ-incr', 0.35]];
const BUILD = [...EXTRA, ...third, ...mixOf('universal-'), ...mixOf('proportions/', '-idealproportions').map(([f, k]) => [f, k * IDEAL])];

// ---- the mesh -------------------------------------------------------------
const V = [], groups = {};
let g = '';
for (const line of read('3dobjs/base.obj').split('\n')) {
  const [k, ...r] = line.trim().split(/\s+/);
  if (k === 'v') V.push(r.map(Number));
  else if (k === 'g') groups[g = r[0]] ??= [];
  else if (k === 'f') groups[g].push(r.map((s) => Number(s.split('/')[0]) - 1));
}
for (const [f, k] of BUILD) for (const line of gunzipSync(readFileSync(join(SRC, 'targets', f + '.target.gz'))).toString().split('\n')) {
  const [i, x, y, z] = line.trim().split(/\s+/).map(Number);
  if (Number.isFinite(z)) { V[i][0] += x * k; V[i][1] += y * k; V[i][2] += z * k; }
}
groups['helper-l-eye'] ??= []; groups['helper-r-eye'] ??= [];
const floor = Math.min(...groups.body.flat().map((i) => V[i][1]));
for (const p of V) { p[0] /= 10; p[1] = (p[1] - floor) / 10; p[2] /= 10; } // decimetres to metres, feet on 0

// ---- the bones: keep what a lift needs, hand the rest to the nearest bone above ---------------------------------
const rig = JSON.parse(read('rigs/standard/rig.default.json'));
const DROP = /oris|orbic|levator|risor|tempor|tongue|toe|oculi|special|eye|jaw|breast|metacarpal/;
const kept = Object.keys(rig).filter((b) => !DROP.test(b));
const home = (b) => { while (DROP.test(b)) b = rig[b].parent; return b; };
const mean = (ids) => [0, 1, 2].map((a) => ids.reduce((s, i) => s + V[i][a], 0) / ids.length);
const spot = (e) => e.strategy === 'CUBE' ? mean([...new Set(groups[e.cube_name].flat())]) : e.strategy === 'VERTEX' ? V[e.vertex_index] : mean(e.vertex_indices);
const depth = (b) => (rig[b].parent ? 1 + depth(rig[b].parent) : 0);
kept.sort((a, b) => depth(a) - depth(b));
const bones = kept.map((b) => ({ name: b, parent: rig[b].parent ? home(rig[b].parent) : null, head: spot(rig[b].head).map((v) => +v.toFixed(5)), tail: spot(rig[b].tail).map((v) => +v.toFixed(5)) }));
const at = Object.fromEntries(bones.map((b, i) => [b.name, i]));
const W = V.map(() => ({}));
for (const [b, list] of Object.entries(JSON.parse(read('rigs/standard/weights.default.json')).weights)) if (rig[b]) for (const [i, w] of list) { const h = at[home(b)]; W[i][h] = (W[i][h] ?? 0) + w; }

// ---- smoothing helpers --------------------------------------------------------------------------------------------
const near = V.map(() => new Set());
for (const f of [...groups.body, ...groups['helper-tights']]) f.forEach((v, k) => { near[v].add(f[(k + 1) % f.length]); near[v].add(f[(k + f.length - 1) % f.length]); });
/** Laplacian smoothing, k(i) 0..1 how much a point gives way; the shrink is pushed back out (Taubin). */
function smooth(ids, k, rounds, back = 0.53) {
  for (let n = 0; n < rounds; n++) for (const s of [0.5, -back]) {
    const next = ids.map((i) => { const m = mean([...near[i]]), u = k(i) * s; return V[i].map((v, a) => v + (m[a] - v) * u); });
    ids.forEach((i, j) => { V[i] = next[j]; });
  }
}
const normals = (faces) => {
  const N = {};
  for (const f of faces) { const [a, b, c, d] = f.map((i) => V[i]); const p = c.map((v, k) => v - a[k]), q = (d ?? a).map((v, k) => v - b[k]); const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; for (const i of f) { N[i] ??= [0, 0, 0]; n.forEach((v, k) => { N[i][k] += v; }); } }
  for (const i in N) { const l = Math.hypot(...N[i]) || 1; N[i] = N[i].map((v) => v / l); }
  return N;
};
const step = (a, b, x) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };

// ---- the parts ----------------------------------------------------------------------------------------------------
const J = (b) => bones[at[b]].head;
const body = groups.body;
const bodyIds = [...new Set(body.flat())];
// only what is joined to the outside skin: the mesh also carries the inside of the mouth, dropped with the face
const face = (i) => { const [x, y, z] = V[i], h = J('head'); return step(h[2] + 0.015, h[2] + 0.055, z) * step(h[1] - 0.055, h[1] - 0.02, y) * (1 - step(0.075, 0.1, Math.abs(x))); };
const keepFace = new Map(bodyIds.map((i) => [i, face(i)]));
smooth(bodyIds, (i) => keepFace.get(i) * 0.8, 5, 0.5); // a plain sculpted face: nose, mouth and eyes stay, small detail goes
const chestZ = J('spine01');
smooth(bodyIds, (i) => (V[i][2] > 0.05 && Math.abs(V[i][1] - chestZ[1]) < 0.14 ? 0.6 : 0), 6); // the chest: plain muscle
smooth(bodyIds, () => 0.35, 2);

const waist = J('spine05')[1] + 0.075, hem = J('upperleg01.L')[1] - (J('upperleg01.L')[1] - J('lowerleg01.L')[1]) * 0.6;
const shorts = groups['helper-tights'].filter((f) => f.some((i) => V[i][1] < waist && V[i][1] > hem) && f.every((i) => Math.abs(V[i][0]) < 0.3));
const shortIds = [...new Set(shorts.flat())];
for (const i of shortIds) V[i][1] = Math.min(Math.max(V[i][1], hem), waist);
smooth(shortIds, (i) => (V[i][1] <= hem || V[i][1] >= waist ? 0.15 : 1), 10, 0.5);
{ const N = normals(shorts); for (const i of shortIds) { const d = 0.0075 + 0.0095 * step(waist, hem, V[i][1]); V[i] = V[i].map((v, a) => v + N[i][a] * (a === 1 ? d * 0.3 : d)); if (V[i][1] > waist) V[i][1] = waist; if (V[i][1] < hem) V[i][1] = hem; } }
// the cloth has a thickness: every open edge is turned in, so nothing looks hollow
{ const N = normals(shorts), count = new Map(), key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`); for (const f of shorts) f.forEach((v, k) => { const e = key(v, f[(k + 1) % f.length]); count.set(e, (count.get(e) ?? 0) + 1); });
  const inner = new Map(), turned = (i, deep) => { const id = `${i}:${deep}`; if (!inner.has(id)) { const up = V[i][1] < (waist + hem) / 2 ? 1 : -1; V.push(V[i].map((v, a) => v - N[i][a] * (deep ? 0.017 : 0.005) + (a === 1 ? up * (deep ? 0.03 : 0.002) : 0))); W.push(W[i]); inner.set(id, V.length - 1); } return inner.get(id); };
  for (const f of [...shorts]) f.forEach((v, k) => { const n = f[(k + 1) % f.length]; if (count.get(key(v, n)) !== 1) return; shorts.push([n, v, turned(v, 0), turned(n, 0)], [turned(n, 0), turned(v, 0), turned(v, 1), turned(n, 1)]); }); }
const ankle = J('foot.L')[1] + 0.012; // the shoe covers everything below
const hidden = (i) => V[i][1] < ankle - 0.03 || (V[i][1] < waist - 0.03 && V[i][1] > hem + 0.07 && Math.abs(V[i][0]) < 0.24);
const skin = body.filter((f) => !f.every(hidden));

// ---- write --------------------------------------------------------------------------------------------------------
// ---- hair and headband: a shell a few millimetres off the skull, so their edges are clean lines ------------------------
const skullF = body.filter((f) => f.some((i) => V[i][1] > J('head')[1] - 0.03)).flatMap((f) => [[f[0], f[1], f[2]], [f[0], f[2], f[3] ?? f[2]]]);
const eye = [0, J('head')[1] + 0.055, J('head')[2] + 0.012];
/** How far the skin is from the middle of the skull in a direction (the farthest crossing). */
function out(d) {
  let far = 0;
  for (const [a, b, c] of skullF) { const A = V[a], e1 = V[b].map((v, k) => v - A[k]), e2 = V[c].map((v, k) => v - A[k]); const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) continue; const t = eye.map((v, k) => v - A[k]), u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / det; if (u < 0 || u > 1) continue; const q = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < 0 || u + v > 1) continue; far = Math.max(far, (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det); }
  return far;
}
const RING = 56, head = at.head;
/** A shell between two edges (degrees above level, by the way round: 0 the face), `rows` deep, standing `off(row 0..1)` off the skin. */
function shell(low, high, rows, off) {
  const ids = [], fs = [], R = [];
  for (let r = 0; r <= rows; r++) for (let k = 0; k < RING; k++) { const a = (k / RING) * 2 * Math.PI, lo = low(a), e = ((lo + (high(a) - lo) * (r / rows)) * Math.PI) / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]; R.push({ d, far: out(d) }); }
  for (let n = 0; n < 3; n++) { const was = R.map((x) => x.far); R.forEach((x, i) => { const r = Math.floor(i / RING), k = i % RING; const next = [r * RING + (k + 1) % RING, r * RING + (k + RING - 1) % RING]; if (r) next.push(i - RING); if (r < rows) next.push(i + RING); x.far = Math.max(was[i] * 0.5 + (next.reduce((s, j) => s + was[j], 0) / next.length) * 0.5, was[i] - 0.0005); }); }
  R.forEach(({ d, far }, i) => { V.push(eye.map((v, a) => v + d[a] * (far + off(Math.floor(i / RING) / rows)))); W.push({ [head]: 1 }); ids.push(V.length - 1); });
  for (let r = 0; r < rows; r++) for (let k = 0; k < RING; k++) { const n = (k + 1) % RING; fs.push([ids[r * RING + k], ids[r * RING + n], ids[(r + 1) * RING + n], ids[(r + 1) * RING + k]]); }
  return fs;
}
const wave = (front, side, back) => (a) => { const c = Math.cos(a), s = Math.abs(Math.sin(a)); return c > 0 ? side + (front - side) * c ** 1.5 : side + (back - side) * (1 - s) ** 0.8; };
const edge = wave(40, 14, -34), bump = (r) => 0.0015 + 0.0065 * Math.sin(Math.PI * Math.min(Math.max(r, 0), 1)) ** 0.35;
const hair = shell(edge, () => 89.5, 16, (r) => 0.002 + 0.0085 * Math.min(r * 5, 1) ** 0.6);
const bandAt = wave(21, 17, 6);
const band = shell(bandAt, (a) => bandAt(a) + 14.5, 4, bump);
// eyes: plain balls under the lids, so nothing is hollow
const eyes = [...groups['helper-l-eye'], ...groups['helper-r-eye']];
const parts = { skin: [...skin, ...eyes], shorts, hair, band };
const ids = [...new Set(Object.values(parts).flat(2))], slot = new Map(ids.map((i, k) => [i, k]));
const tris = Object.fromEntries(Object.entries(parts).map(([n, fs]) => [n, fs.flatMap((f) => (f.length === 4 ? [f[0], f[1], f[2], f[0], f[2], f[3]] : f)).map((i) => slot.get(i))]));
const lo = [0, 1, 2].map((a) => Math.min(...ids.map((i) => V[i][a]))), hi = [0, 1, 2].map((a) => Math.max(...ids.map((i) => V[i][a])));
const pos = new Uint16Array(ids.length * 3), who = new Uint8Array(ids.length * 4), how = new Uint8Array(ids.length * 4);
ids.forEach((i, k) => {
  V[i].forEach((v, a) => { pos[k * 3 + a] = Math.round(((v - lo[a]) / (hi[a] - lo[a])) * 65535); });
  const top = Object.entries(W[i]).map(([b, w]) => [Number(b), w]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (!top.length) throw new Error(`point ${i} hangs on no bone`);
  const sum = top.reduce((s, t) => s + t[1], 0);
  const q = top.map((t) => Math.round((t[1] / sum) * 255)); q[0] += 255 - q.reduce((s, v) => s + v, 0);
  top.forEach((t, n) => { who[k * 4 + n] = t[0]; how[k * 4 + n] = q[n]; });
});
const index = Uint16Array.from(Object.values(tris).flat());
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'body.bin'), Buffer.concat([pos, index, who, how].map((a) => Buffer.from(a.buffer))));
const foot = bodyIds.filter((i) => V[i][0] > 0 && V[i][1] < ankle);
const span = (a) => [Math.min(...foot.map((i) => V[i][a])), Math.max(...foot.map((i) => V[i][a]))].map((v) => +v.toFixed(4));
writeFileSync(join(OUT, 'body.json'), JSON.stringify({ license: 'CC0 1.0, MakeHuman base mesh and rig: SOURCE.md', points: ids.length, lo, hi, parts: Object.fromEntries(Object.entries(tris).map(([n, t]) => [n, t.length])), foot: { x: span(0), z: span(2), top: +ankle.toFixed(4) }, waist, hem, bones }) + '\n');
console.log(JSON.stringify({ points: ids.length, triangles: index.length / 3, bones: bones.length, height: hi[1], foot: [span(0), span(2)], ankle }));

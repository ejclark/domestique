#!/usr/bin/env node
/**
 * Bakes the lifter's body from the MakeHuman base mesh (CC0, src/lifter3d/body/SOURCE.md)
 * into one small file the page can load: rest-pose points, triangles, which bones move each point, and how hollow the skin is there.
 *   node tools/lifter3d/bake.mjs <folder with 3dobjs/ rigs/ targets/>
 * A neutral athletic build, mixed from the pack's own shapes. The muscles are drawn on by muscle.mjs. It is nobody's likeness: the face is smoothed.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { refine, sculpt, STROKES, PLATES } from './muscle.mjs';

const SRC = process.argv[2];
const OUT = process.argv[3] ?? fileURLToPath(new URL('../../src/lifter3d/body/', import.meta.url));
const read = (f) => readFileSync(join(SRC, f), 'utf8');

/** The build: [shape file, how much]. Race and look are an even mix; full muscle, on the lean side: how big he is comes from WANT below. */
const MUSCLE = Number(process.env.MUSCLE ?? 1), LEAN = Number(process.env.LEAN ?? 0.6), IDEAL = Number(process.env.IDEAL ?? 0.8), SOFT = Number(process.env.SOFT ?? 0);
const third = ['african', 'asian', 'caucasian'].map((r) => [`macrodetails/${r}-male-young`, 1 / 3]);
const mixOf = (dir, tail = '') => [['average', 1 - MUSCLE], ['max', MUSCLE]].flatMap(([m, k]) => [['average', 1 - LEAN], ['min', LEAN]].map(([w, q]) => [`macrodetails/${dir}male-young-${m}muscle-${w}weight${tail}`, k * q]));
const both = (f, k) => ['l', 'r'].map((s) => [f.replace('*', s), k]);
const EXTRA = [...both('arms/*-upperarm-muscle-incr', 0.5), ...both('arms/*-upperarm-shoulder-muscle-incr', 0.55), ...both('arms/*-lowerarm-muscle-incr', 0.8), ['torso/torso-muscle-dorsi-incr', 0.55], ['torso/torso-vshape-incr', 0.35], ['breast/breast-volume-vert-down', 0], ...both('hands/*-hand-scale-incr', 0.35)];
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
const shapes = new Map();
/** One of the pack's shapes: how far it moves each point it touches. */
function shape(f) { if (!shapes.has(f)) shapes.set(f, gunzipSync(readFileSync(join(SRC, 'targets', f + '.target.gz'))).toString().split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((l) => Number.isFinite(l[3]))); return shapes.get(f); }
const lay = (f, k) => { for (const [i, x, y, z] of shape(f)) { V[i][0] += x * k; V[i][1] += y * k; V[i][2] += z * k; } };
for (const [f, k] of BUILD) lay(f, k);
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
const step = (a, b, x) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };
const WEIGHTS = Object.entries(JSON.parse(read('rigs/standard/weights.default.json')).weights), W = V.map(() => ({}));
{ const id = Object.fromEntries(Object.keys(rig).map((b, i) => [b, i])); for (const [b, list] of WEIGHTS) if (rig[b]) for (const [i, w] of list) W[i][id[b]] = (W[i][id[b]] ?? 0) + w; }
// ---- finer skin where the muscles show; the face and the hands are fine enough already --------------------------------
{ const rough = new Set(Object.keys(rig).map((b, i) => [b, i]).filter(([b]) => /finger|wrist|metacarpal|foot|toe|^head|eye|jaw|oris|levator|risor|tempor|tongue|oculi|special|orbic/.test(b)).map(([, i]) => i));
  const under = (i) => V[i][1] > 0.73 && V[i][1] < 0.97 && Math.abs(V[i][0]) < 0.25; // the shorts cover it, and are cut from it
  const fine = (i) => !under(i) && Object.entries(W[i]).reduce((t, [b, k]) => t + (rough.has(Number(b)) ? k : 0), 0) < 0.5;
  groups.body = refine(V, W, groups.body, fine);
  const S = spot(rig['upperarm01.L'].head), belly = (i) => Math.abs(V[i][0]) < 0.155 && V[i][1] < S[1] - 0.12 && V[i][1] > S[1] - 0.38 && V[i][2] > 0.04; // the belly and the ribs once more
  groups.body = refine(V, W, groups.body, (i) => fine(i) && belly(i)); }
// ---- sized to a trained man ------------------------------------------------------------------------------------------
/** A tape round a part: the shortest loop round the skin points near a plane (middle, direction), only those within `r` of the middle. Centimetres. */
function tape(mid, dir, r) {
  const l = Math.hypot(...dir), n = dir.map((v) => v / l), a = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [1, 0, 0], al = Math.hypot(...a), e = a.map((v) => v / al), f = [n[1] * e[2] - n[2] * e[1], n[2] * e[0] - n[0] * e[2], n[0] * e[1] - n[1] * e[0]], pts = [];
  // where each edge of the skin crosses the plane
  for (const q of groups.body) for (let k = 0; k < q.length; k++) { const A = V[q[k]], B = V[q[(k + 1) % q.length]], da = A.reduce((s, v, i) => s + (v - mid[i]) * n[i], 0), db = B.reduce((s, v, i) => s + (v - mid[i]) * n[i], 0); if (da * db > 0 || da === db) continue; const u = da / (da - db), p = A.map((v, i) => v + (B[i] - v) * u - mid[i]); if (Math.hypot(...p) < r) pts.push([p[0] * e[0] + p[1] * e[1] + p[2] * e[2], p[0] * f[0] + p[1] * f[1] + p[2] * f[2]]); }
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]); const turn = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } return h.slice(0, -1); }, ring = [...half(pts), ...half([...pts].reverse())];
  return ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0) * 100;
}
const spotOf = (b, end = 'head') => spot(rig[b][end]), along = (a, b, u) => a.map((v, k) => v + (b[k] - v) * u), less = (a, b) => a.map((v, k) => v - b[k]);
/** Every girth, at this body's height. The widest place along a stretch is what a tape finds. */
function girths() {
  const S = spotOf('upperarm01.L'), E = spotOf('lowerarm01.L'), Wr = spotOf('wrist.L'), H = spotOf('upperleg01.L'), K = spotOf('lowerleg01.L'), A = spotOf('foot.L'), widest = (a, b, us, r) => Math.max(...us.map((u) => tape(along(a, b, u), less(b, a), r))), flat = (y, r, x = 0, z = 0) => tape([x, y, z], [0, 1, 0], r);
  const chestY = S[1] - 0.1, waistY = spotOf('spine04')[1] + 0.03;
  return { neck: tape(along(spotOf('neck01'), spotOf('head'), 0.35), less(spotOf('head'), spotOf('neck01')), 0.1), chest: flat(chestY, 0.205), waist: flat(waistY, 0.24), arm: widest(S, E, [0.45, 0.55, 0.65], 0.09), forearm: widest(E, Wr, [0.12, 0.2, 0.28], 0.08), wrist: Math.min(...[0.88, 0.93, 0.97].map((u) => tape(along(E, Wr, u), less(Wr, E), 0.06))), thigh: widest(H, K, [0.2, 0.26], 0.135), calf: widest(K, A, [0.22, 0.3, 0.38], 0.1), ankle: tape(along(K, A, 0.86), less(A, K), 0.08) };
}
/** What we size him to: men who train with weights, 78 kg and 176 cm (14 men, table 1 of the streetlifting study in SOURCE.md), at this height; the wrist, ankle, neck and waist it leaves out are our own choice, in proportion. Arm: their flexed arm less 3 cm, since his hangs straight. */
const WANT = Object.fromEntries(Object.entries({ neck: 38.5, chest: 108.7, waist: 81, arm: 36, forearm: 29.7, wrist: 17.6, thigh: 58.5, calf: 37.7, ankle: 22.5 }).map(([k, v]) => [k, (v * 174) / 175.8]));
/** Let a limb out (or take it in) round its own middle line: [where along it (0..1), which girth] by joint pairs, eased between, shared by how much each point hangs on those bones. */
function letOut(chain, bonesOf, knots) {
  for (const s of ['L', 'R']) {
    const P = chain.map((n) => spotOf(`${n}.${s}`)), ids = new Set(bonesOf.map((n) => at0[`${n}.${s}`]));
    for (const i of allIds) {
      const w = Object.entries(W[i]).reduce((t, [b, k]) => t + (ids.has(Number(b)) ? k : 0), 0); if (w < 0.01) continue;
      let best = null; for (let k = 0; k + 1 < P.length; k++) { const d = less(P[k + 1], P[k]), u = Math.min(Math.max(less(V[i], P[k]).reduce((t, v, a) => t + v * d[a], 0) / d.reduce((t, v) => t + v * v, 0), 0), 1), m = along(P[k], P[k + 1], u), far = Math.hypot(...less(V[i], m)); if (!best || far < best.far) best = { far, m, u: k + u }; }
      const n = knots.findIndex(([u]) => u > best.u), [a, b] = n < 0 ? [knots.at(-1), knots.at(-1)] : n === 0 ? [knots[0], knots[0]] : [knots[n - 1], knots[n]], t = a === b ? 0 : step(a[0], b[0], best.u), f = 1 + (a[1] + (b[1] - a[1]) * t - 1) * w;
      V[i] = best.m.map((v, k) => v + (V[i][k] - v) * f);
    }
  }
}
const allIds = [...new Set([...groups.body, ...groups['helper-tights']].flat())], at0 = Object.fromEntries(Object.keys(rig).map((b, i) => [b, i]));
const show = (t) => { if (process.env.GIRTHS) console.error(t, JSON.stringify(Object.fromEntries(Object.entries(girths()).map(([k, v]) => [k, +v.toFixed(1)])))); };
/** What the drawn muscles add afterwards, centimetres: left off here, so he ends on size. */
const DRAWN = { arm: 1.1, calf: 1, chest: 0.4, neck: 0.2, forearm: 0.2 };
show('before'); if (process.env.GIRTHS) console.error('wanted', JSON.stringify(WANT));
for (let n = 0; n < 3; n++) {
  const g = girths(), r = Object.fromEntries(Object.keys(g).map((k) => [k, (WANT[k] - (DRAWN[k] ?? 0)) / g[k]]));
  letOut(['upperarm01', 'lowerarm01', 'wrist'], ['upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist'], [[0.05, 1], [0.5, r.arm], [0.95, 1 + (r.arm + r.forearm - 2) * 0.12], [1.2, r.forearm], [1.55, (r.forearm + r.wrist) / 2], [1.9, r.wrist], [2, 1 + (r.wrist - 1) * 0.6]]);
  letOut(['upperleg01', 'lowerleg01', 'foot'], ['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'], [[0, 1], [0.24, r.thigh], [0.95, 1 + (r.thigh + r.calf - 2) * 0.25], [1.28, r.calf], [1.62, 1 + (r.calf + r.ankle - 2) * 0.2], [1.88, r.ankle], [2, 1]]);
  // the trunk and neck: in and out round the spine, level by level
  const S = spotOf('upperarm01.L')[1], N = spotOf('neck01')[1], waistAt = spotOf('spine04')[1] + 0.03, levels = [[waistAt - 0.13, 1], [waistAt, r.waist], [S - 0.1, r.chest], [S + 0.02, 1], [N - 0.02, 1], [N + 0.035, r.neck], [N + 0.1, 1]], trunk = new Set(Object.keys(at0).filter((b) => /spine|neck|root|pelvis|breast|clavicle/.test(b)).map((b) => at0[b]));
  for (const i of allIds) { const w = Object.entries(W[i]).reduce((t, [b, k]) => t + (trunk.has(Number(b)) ? k : 0), 0); if (w < 0.01) continue; const y = V[i][1], n2 = levels.findIndex(([u]) => u > y); if (n2 <= 0) continue; const [a, b] = [levels[n2 - 1], levels[n2]], f = 1 + (a[1] + (b[1] - a[1]) * step(a[0], b[0], y) - 1) * w; V[i][0] *= f; V[i][2] = 0.01 + (V[i][2] - 0.01) * f; }
}
show('after');
// ---- the hand: the pack's is splayed and thin; ours is a working hand with its fingers side by side, so it closes to a fist ----
/** Knuckle to knuckle (metres, first finger to little), each finger's half-thickness at its three parts, and how much longer it gets. */
const HAND = { pitch: [0.0225, 0.021, 0.0188], thick: { 2: [0.0114, 0.0103, 0.0088], 3: [0.0118, 0.0106, 0.0092], 4: [0.0114, 0.0102, 0.0088], 5: [0.0098, 0.0087, 0.0077] }, long: { 2: 1, 3: 0.96, 4: 1, 5: 1.16 }, palm: 0.92 };
function gather(s) {
  const unitOf = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const wr = spotOf(`wrist.${s}`), knuckle = (n) => spotOf(`finger${n}-1.${s}`), K = { 2: knuckle(2), 3: knuckle(3), 4: knuckle(4), 5: knuckle(5) }, reach = less(K[3], wr), far = Math.hypot(...reach), point = unitOf(reach);
  const across = less(K[5], K[2]), row = unitOf(across.map((v, k) => v - point[k] * dot(across, point))), up = cross(point, row), local = (v) => { const d = less(v, wr); return [dot(d, point), dot(d, row), dot(d, up)]; }, world = ([a, b, c]) => wr.map((v, k) => v + point[k] * a + row[k] * b + up[k] * c);
  const old = Object.fromEntries([2, 3, 4, 5].map((n) => [n, local(K[n])])), wide = { 2: -HAND.pitch[0], 3: 0, 4: HAND.pitch[1], 5: HAND.pitch[1] + HAND.pitch[2] };
  const f = { in: wide[2] / old[2][1], out: wide[5] / old[5][1] }, palm = (v) => { const [a, b, c] = local(v), u = step(0.1, 0.85, a / far), k = b < 0 ? f.in : f.out; return world([a * (1 + (HAND.palm - 1) * u), b * (1 + (k - 1) * u), c]); };
  const T = {}, ids = new Map(); for (const b of ['wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4']) T[at0[`${b}.${s}`]] = palm;
  const thumb = less(palm(knuckle(1)), knuckle(1)), shove = (v) => v.map((x, k) => x + thumb[k]); for (const k of [1, 2, 3]) T[at0[`finger1-${k}.${s}`]] = shove;
  const cube = (n, k) => [...new Set(groups[`joint-${s.toLowerCase()}-finger-${n}-${k}`].flat())]; for (const k of [1, 2, 3, 4]) for (const i of cube(1, k)) ids.set(i, shove);
  const dirOf = (n) => local(spotOf(`finger${n}-3.${s}`)).map((v, k) => v - old[n][k]), midway = Math.atan2(dirOf(3)[1], dirOf(3)[0]);
  for (const n of [2, 3, 4, 5]) {
    const P = [1, 2, 3].map((k) => local(spotOf(`finger${n}-${k}.${s}`))).concat([local(spotOf(`finger${n}-3.${s}`, 'tail'))]), d = dirOf(n), a = (midway - Math.atan2(d[1], d[0])) * 0.8, [co, si] = [Math.cos(a), Math.sin(a)], home = [old[n][0] * HAND.palm, wide[n], old[n][2]];
    const onLine = (v) => { let best = null; for (let k = 0; k < 3; k++) { const e = less(P[k + 1], P[k]), u = Math.min(Math.max(dot(less(v, P[k]), e) / dot(e, e), 0), 1), m = along(P[k], P[k + 1], u), q = Math.hypot(...less(v, m)); if (!best || q < best.q) best = { q, m, u: k + u }; } return best; };
    const now = [1, 2, 3].map((k) => { const b = at0[`finger${n}-${k}.${s}`], r = allIds.filter((i) => (W[i][b] ?? 0) > 0.6).map((i) => onLine(local(V[i]))).filter((x) => x.u > k - 0.8 && x.u < k - 0.2).map((x) => x.q).sort((p, q) => p - q); return r[r.length >> 1]; }), grow = now.map((r, k) => HAND.thick[n][k] / r);
    const knots = [[0, 1], [0.5, grow[0]], [1.5, grow[1]], [2.4, grow[2]], [3, grow[2]]];
    const move = (v) => { const q = local(v), l = onLine(q), i = Math.max(knots.findIndex(([u]) => u >= l.u), 1), [x, y] = [knots[i - 1], knots[i]], g = x[1] + (y[1] - x[1]) * step(x[0], y[0], l.u), p = l.m.map((m, k) => (m + (q[k] - m) * g - old[n][k]) * HAND.long[n]); return world([home[0] + p[0] * co - p[1] * si, home[1] + p[0] * si + p[1] * co, home[2] + p[2]]); };
    for (const k of [1, 2, 3]) T[at0[`finger${n}-${k}.${s}`]] = move; for (const k of [1, 2, 3, 4]) for (const i of cube(n, k)) ids.set(i, move);
  }
  const next = new Map([...ids].map(([i, m]) => [i, m(V[i])]));
  for (const i of allIds) { const list = Object.entries(W[i]).filter(([, w]) => w > 0), sum = list.reduce((t, [, w]) => t + w, 0); if (!list.some(([b]) => T[b])) continue; const o = [0, 0, 0]; for (const [b, w] of list) { const p = T[b] ? T[b](V[i]) : V[i]; p.forEach((v, k) => { o[k] += (v * w) / sum; }); } next.set(i, o); }
  for (const [i, v] of next) V[i] = v;
}
for (const s of ['L', 'R']) gather(s);
const bones = kept.map((b) => ({ name: b, parent: rig[b].parent ? home(rig[b].parent) : null, head: spot(rig[b].head).map((v) => +v.toFixed(5)), tail: spot(rig[b].tail).map((v) => +v.toFixed(5)) }));
const at = Object.fromEntries(bones.map((b, i) => [b.name, i]));
const boneOf = Object.keys(rig).map((b) => at[home(b)]);
for (let i = 0; i < W.length; i++) { const w = {}; for (const [b, k] of Object.entries(W[i])) w[boneOf[b]] = (w[boneOf[b]] ?? 0) + k; W[i] = w; }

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

// ---- the parts ----------------------------------------------------------------------------------------------------
const J = (b) => bones[at[b]].head;
const body = groups.body;
const bodyIds = [...new Set(body.flat())];
// only what is joined to the outside skin: the mesh also carries the inside of the mouth, dropped with the face
const face = (i) => { const [x, y, z] = V[i], h = J('head'); return step(h[2] + 0.015, h[2] + 0.055, z) * step(h[1] - 0.055, h[1] - 0.02, y) * (1 - step(0.075, 0.1, Math.abs(x))); };
const keepFace = new Map(bodyIds.map((i) => [i, face(i)]));
smooth(bodyIds, (i) => keepFace.get(i) * 0.8, 5, 0.5); // a plain sculpted face: nose, mouth and eyes stay, small detail goes
const chestZ = J('spine01');
// the chest: one flat plate of muscle, no fold under it
const plate = (i) => { const [x, y, z] = V[i]; return step(0.03, 0.06, z) * step(chestZ[1] - 0.13, chestZ[1] - 0.05, y) * (1 - step(chestZ[1] + 0.07, chestZ[1] + 0.13, y)) * (1 - step(0.15, 0.19, Math.abs(x))); };
{ const k0 = new Map(bodyIds.map((i) => [i, plate(i)])); smooth(bodyIds, (i) => k0.get(i) * 0.8, 6, 0.25); }
if (SOFT) smooth(bodyIds, () => 0.35, SOFT);
// the muscles, drawn on; what sinks and what stands out is kept as a shade for the page's skin
const ink = sculpt({ V, ids: bodyIds, near, normal: normals(body), strokes: STROKES, plates: PLATES, amount: Number(process.env.CUT ?? 1), joints: { S: J('upperarm01.L'), E: J('lowerarm01.L'), Wr: J('wrist.L'), H: J('upperleg01.L'), K: J('lowerleg01.L'), A: J('foot.L') } });
show('sculpted');
const shade = new Map();
{ const N = normals(body), was = V.map((v) => [...v]), d = new Map(); // how far the skin stands off a much softer body, next to the skin around it
  smooth(bodyIds, () => 1, 8, 0); for (const i of bodyIds) { d.set(i, V[i].reduce((t, v, a) => t + (was[i][a] - v) * N[i][a], 0)); V[i] = was[i]; }
  let wide = d; for (let n = 0; n < 24; n++) wide = new Map(bodyIds.map((i) => [i, [...near[i]].reduce((t, j) => t + (wide.get(j) ?? 0), 0) / near[i].size]));
  for (const i of bodyIds) shade.set(i, (d.get(i) - wide.get(i)) / 0.0022);
  if (process.env.GIRTHS) { const q = [...shade.values()].sort((x, y) => x - y); console.error('hollow', q[(q.length * 0.05) | 0], q[(q.length * 0.95) | 0]); } }

// ---- the shorts: cut from his own skin between two flat cuts, eased off it, smoothed, and hung on the same bones, so no skin can come through -----
const waist = J('spine05')[1] + 0.075, WAISTBAND = 0.034, TURNUP = 0.018;
const legCut = Object.fromEntries(['L', 'R'].map((s) => { const h = J(`upperleg01.${s}`), k = J(`lowerleg01.${s}`), d = less(h, k), l = Math.hypot(...d); return [s, { at: along(h, k, 0.6), up: d.map((v) => v / l) }]; }));
const hem = legCut.L.at[1];
/** How far inside the shorts a point is from the leg cut, and from the waist cut (lower in front), metres. */
const overHem = (v) => { const c = legCut[v[0] > 0 ? 'L' : 'R']; return less(v, c.at).reduce((t, x, a) => t + x * c.up[a], 0); }, underWaist = (v) => waist - 0.1 * (v[2] - 0.02) - v[1];
const shortsOf = () => {
  const P = [], H = [], first = new Map(), take = (i) => { if (!first.has(i)) { first.set(i, P.length); P.push([...V[i]]); } return first.get(i); };
  let faces = body.filter((f) => f.every((i) => Math.abs(V[i][0]) < 0.26) && f.some((i) => overHem(V[i]) > 0 && underWaist(V[i]) > 0)).map((f) => f.map(take));
  /** Cut faces along a level of `depth`: the part past it, and the rest. New points land right on the cut. */
  const cut = (fs, depth) => { const made = new Map(), over = [], rest = [], d = P.map(depth), on = (a, b) => { const id = a < b ? `${a},${b}` : `${b},${a}`; if (!made.has(id)) { const u = d[a] / (d[a] - d[b]); made.set(id, P.length); if (H[a] && H[b]) { const w = {}; for (const [m, k] of [[H[a], 1 - u], [H[b], u]]) for (const [n, x] of Object.entries(m)) w[n] = (w[n] ?? 0) + x * k; H[P.length] = w; } P.push(along(P[a], P[b], u)); } return made.get(id); };
    for (const f of fs) { const p = [], q = []; f.forEach((a, k) => { const b = f[(k + 1) % f.length]; (d[a] >= 0 ? p : q).push(a); if ((d[a] >= 0) !== (d[b] >= 0)) { const m = on(a, b); p.push(m); q.push(m); } }); if (p.length > 2) over.push(p); if (q.length > 2) rest.push(q); }
    return [over, rest]; };
  [faces] = cut(faces, overHem); [faces] = cut(faces, underWaist);
  // every face in four, so the outline runs smooth
  const split = (fs, mids) => fs.flatMap((f) => { const c = P.length; P.push([0, 1, 2].map((a) => f.reduce((s, i) => s + P[i][a], 0) / f.length)); const m = f.map((i, k) => { const j = f[(k + 1) % f.length], id = i < j ? `${i},${j}` : `${j},${i}`; if (!mids.has(id)) { mids.set(id, P.length); P.push(along(P[i], P[j], 0.5)); } return mids.get(id); }); return f.map((i, k) => [i, m[k], c, m[(k + f.length - 1) % f.length]]); });
  faces = split(faces, new Map());
  const next = P.map(() => new Set()), edges = new Map(); for (const f of faces) f.forEach((a, k) => { const b = f[(k + 1) % f.length], id = a < b ? `${a},${b}` : `${b},${a}`; next[a].add(b); next[b].add(a); edges.set(id, (edges.get(id) ?? 0) + 1); });
  const rim = new Map(); for (const [id, n] of edges) if (n === 1) { const [a, b] = id.split(',').map(Number); for (const [x, y] of [[a, b], [b, a]]) rim.set(x, [...(rim.get(x) ?? []), y]); }
  const used = [...new Set(faces.flat())], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const normalsOf = (fs, Q) => { const N = Q.map(() => [0, 0, 0]); for (const f of fs) for (let k = 1; k + 1 < f.length; k++) { const p = less(Q[f[k]], Q[f[0]]), q = less(Q[f[k + 1]], Q[f[0]]), n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; for (const i of [f[0], f[k], f[k + 1]]) n.forEach((v, a) => { N[i][a] += v; }); } return N.map((n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); }); };
  // the skin under it, as many points with which way is out and what they hang on
  const skinN = normals(body), S = []; for (const f of body) { const near2 = f.some((i) => V[i][1] > hem - 0.08 && V[i][1] < waist + 0.06 && Math.abs(V[i][0]) < 0.26); if (!near2) continue; const put = (ids) => { const w = {}; for (const i of ids) for (const [b, k] of Object.entries(W[i])) w[b] = (w[b] ?? 0) + k / ids.length; const n = [0, 1, 2].map((a) => ids.reduce((s, i) => s + skinN[i][a], 0)), l = Math.hypot(...n); S.push({ p: mean(ids), n: n.map((v) => v / l), w }); }; put(f); f.forEach((i, k) => { put([i]); put([i, f[(k + 1) % f.length]]); }); }
  const under = (v, many = 1) => { const best = []; for (const s of S) { const q = (v[0] - s.p[0]) ** 2 + (v[1] - s.p[1]) ** 2 + (v[2] - s.p[2]) ** 2; if (best.length < many || q < best.at(-1).q) { best.push({ q, s }); best.sort((a, b) => a.q - b.q); if (best.length > many) best.pop(); } } return best; };
  /** How far the cloth stands off the skin: snug at the waist, a little loose at the leg, more behind the thigh, where it hangs when he sits or lies. */
  const ease = (v) => 0.004 + 0.0025 * (1 - step(0.02, 0.07, underWaist(v))) + 0.0045 * (1 - step(0.02, 0.2, overHem(v))) + 0.0035 * (1 - step(0.02, 0.16, overHem(v))) * step(0.02, -0.06, v[2]);
  for (let round = 0; round < 5; round++) {
    for (let n = 0; n < (round ? 3 : 26); n++) { const was = P.map((p) => p); for (const i of used) { const by = rim.get(i) ?? [...next[i]], m = [0, 1, 2].map((a) => by.reduce((s, j) => s + was[j][a], 0) / by.length); P[i] = was[i].map((v, a) => v + (m[a] - v) * (rim.has(i) ? 0.5 : 0.6)); } }
    for (const i of used) { const [{ s }] = under(P[i]); if (P[i][2] < 0 && Math.abs(P[i][0]) < 0.05 && Math.abs(s.n[0]) > 0.4) continue; const off = dot(less(P[i], s.p), s.n), want = ease(P[i]); if (off < want || (rim.has(i) && off > want + (underWaist(P[i]) < 0.02 ? 0.007 : 0))) P[i] = P[i].map((v, a) => v + s.n[a] * (want - off)); }
    // behind, the cloth goes straight across from one side of the seat to the other
    { const seat = J('root')[1] - 0.03, was = P.map((p) => p); for (const i of used) { const [x, y, z] = was[i], k = step(0.055, 0.035, Math.abs(x)) * step(seat - 0.05, seat, y); if (!k || z > 0) continue; let back = z; for (const j of used) if (Math.abs(was[j][1] - y) < 0.014 && Math.abs(was[j][0]) < 0.075) back = Math.min(back, was[j][2]); P[i] = [x, y, z + (back - z) * k * 0.9]; }
      for (let n = 0; n < 14; n++) { const now = P.map((p) => p); for (const i of used) if (P[i][2] < 0 && Math.abs(P[i][0]) < 0.06 && P[i][1] > seat - 0.05) { const by = rim.get(i) ?? [...next[i]]; P[i] = now[i].map((v, a) => v + (by.reduce((s, j) => s + now[j][a], 0) / by.length - v) * 0.5); } } }
    for (const i of rim.keys()) { const hemSide = Math.abs(overHem(P[i])) < Math.abs(underWaist(P[i])), c = legCut[P[i][0] > 0 ? 'L' : 'R']; if (hemSide) { const d = overHem(P[i]); P[i] = P[i].map((v, a) => v - c.up[a] * d); } else P[i][1] += underWaist(P[i]); } // the edges stay flat cuts
  }
  for (const i of used) { const list = under(P[i], 4), w = {}; let all = 0; for (const { q, s } of list) { const k = 1 / (q + 1e-7); all += k; for (const [b, x] of Object.entries(s.w)) w[b] = (w[b] ?? 0) + x * k; } for (const b in w) w[b] /= all; H[i] = w; }
  // away from the edges the cloth bends more softly than the skin it hides
  for (let n = 0; n < 8; n++) { const was = H.slice(); for (const i of used) { const k = 0.6 * step(0.04, 0.09, Math.min(overHem(P[i]), underWaist(P[i]))); if (!k) continue; const w = {}; for (const [b, x] of Object.entries(was[i])) w[b] = x * (1 - k); for (const j of next[i]) for (const [b, x] of Object.entries(was[j])) w[b] = (w[b] ?? 0) + (x * k) / next[i].size; H[i] = w; } }
  // three panels: the waistband, the leg, and the turned-up hem, each a hair proud of the next so the seams catch the light
  let [main, top] = cut(faces, (v) => underWaist(v) - WAISTBAND); let turn; [main, turn] = cut(main, (v) => overHem(v) - TURNUP);
  const N = normalsOf(faces.length ? [...main, ...top, ...turn] : [], P), out = { shorts: [], band: [] };
  const add = (p, w) => { V.push(p); W.push(w); return V.length - 1; }, panel = (fs, lift, into) => { const id = new Map(), at2 = (i) => { if (!id.has(i)) id.set(i, add(P[i].map((v, a) => v + N[i][a] * lift), H[i])); return id.get(i); }; for (const f of fs) for (let k = 1; k + 1 < f.length; k += 2) into.push([f[0], f[k], f[k + 1], ...(k + 2 < f.length ? [f[k + 2]] : [])].map(at2));
    const seen = new Map(); for (const f of fs) f.forEach((a, k) => { const b = f[(k + 1) % f.length], key = a < b ? `${a},${b}` : `${b},${a}`; seen.set(key, seen.has(key) ? null : [a, b]); });
    const inn = new Map(), lip = (i, k) => { const key = `${i}:${k}`; if (!inn.has(key)) { const c = legCut[P[i][0] > 0 ? 'L' : 'R'].up, dh = overHem(P[i]), leg = dh < 0.05, edge = dh < 0.002 || underWaist(P[i]) < 0.002, away = leg ? c : [0, -1, 0]; inn.set(key, add(P[i].map((v, a) => v + N[i][a] * (k ? -(ease(P[i]) + (leg ? 0.004 : 0.009)) : lift - 0.0018) + (edge ? away[a] * (k ? 0.004 : -0.0012) : 0)), H[i])); } return inn.get(key); };
    for (const e of seen.values()) if (e) { const [a, b] = e; into.push([at2(b), at2(a), lip(a, 0), lip(b, 0)], [lip(b, 0), lip(a, 0), lip(a, 1), lip(b, 1)]); } };
  panel(main, 0, out.shorts); panel(turn, 0.0012, out.shorts); panel(top, 0.0012, out.band); return out;
};
const cloth = shortsOf(), shorts = cloth.shorts;
const ankle = J('foot.L')[1] + 0.012; // the shoe covers everything below
// the socks: his own skin above the shoe, a couple of millimetres out, cut level at the top with the edge turned in
const SOCK = { from: ankle - 0.012, to: ankle + 0.05 };
const socks = (() => {
  const N = normals(body), P = [], H = [], first = new Map(), take = (i) => { if (!first.has(i)) { first.set(i, P.length); P.push(V[i].map((v, a) => v + N[i][a] * 0.0022)); H.push(W[i]); } return first.get(i); }, blend = (a, b, u) => { const w = {}; for (const [m, k] of [[a, 1 - u], [b, u]]) for (const [n, x] of Object.entries(m)) w[n] = (w[n] ?? 0) + x * k; return w; };
  let fs = body.filter((f) => f.every((i) => V[i][1] > SOCK.from) && f.some((i) => V[i][1] < SOCK.to)).map((f) => f.map(take)); const fall = new Map();
  fs = fs.map((f) => f.flatMap((a, k) => { const b = f[(k + 1) % f.length], [p, q] = [SOCK.to - P[a][1], SOCK.to - P[b][1]], list = p >= 0 ? [a] : []; if ((p >= 0) !== (q >= 0)) { const id = a < b ? `${a},${b}` : `${b},${a}`; if (!fall.has(id)) { const u = p / (p - q); fall.set(id, P.length); P.push(along(P[a], P[b], u)); H.push(blend(H[a], H[b], u)); } list.push(fall.get(id)); } return list; })).filter((f) => f.length > 2);
  const rim = new Set(fall.values()), mids = {}; for (const i of rim) { const s = P[i][0] > 0 ? 'L' : 'R'; (mids[s] ??= []).push(P[i]); } for (const s in mids) mids[s] = mids[s].reduce((t, p) => t.map((v, a) => v + p[a] / mids[s].length), [0, 0, 0]);
  const id = P.map((p, i) => { V.push(p); W.push(H[i]); return V.length - 1; }), inn = new Map(), turnIn = (i) => { if (!inn.has(i)) { const m = mids[P[i][0] > 0 ? 'L' : 'R'], d = less(m, P[i]), l = Math.hypot(...d); V.push(P[i].map((v, a) => v + (a === 1 ? 0.001 : (d[a] / l) * 0.005))); W.push(H[i]); inn.set(i, V.length - 1); } return inn.get(i); };
  return fs.flatMap((f) => { const list = []; for (let k = 1; k + 1 < f.length; k++) list.push([f[0], f[k], f[k + 1]].map((i) => id[i])); f.forEach((a, k) => { const b = f[(k + 1) % f.length]; if (rim.has(a) && rim.has(b)) list.push([id[b], id[a], turnIn(a), turnIn(b)]); }); return list; });
})();
const hidden = (i) => V[i][1] < ankle + 0.03 || (underWaist(V[i]) > 0.03 && overHem(V[i]) > 0.028 && Math.abs(V[i][0]) < 0.24);
// the inside of the mouth, the nose and behind the eyes: nobody ever sees it, so it is not sent
const buried = (() => {
  const top = J('head')[1] - 0.09, faces = [...body, ...groups['helper-l-eye'], ...groups['helper-r-eye']].filter((f) => f.some((i) => V[i][1] > top)), T = [], ways = [];
  for (const f of faces) for (let k = 1; k + 1 < f.length; k++) { const a = V[f[0]], b = V[f[k]], c = V[f[k + 1]]; T.push([...a, b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]]); }
  for (let n = 0; n < 60; n++) { const y = 1 - (2 * n + 1) / 60, r = Math.sqrt(1 - y * y), t = n * 2.39996; ways.push([r * Math.cos(t), y, r * Math.sin(t)]); }
  ways.sort((a, b) => b[2] - a[2]);
  const hit = (o, d) => T.some(([ax, ay, az, ux, uy, uz, vx, vy, vz]) => { const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-13) return false; const sx = o[0] - ax, sy = o[1] - ay, sz = o[2] - az, u = (sx * px + sy * py + sz * pz) / det; if (u < 0 || u > 1) return false; const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; return v >= 0 && u + v <= 1 && (vx * qx + vy * qy + vz * qz) / det > 1e-5; });
  const N = normals(faces), shut = new Set();
  for (const i of new Set(faces.flat())) { const n = N[i], o = V[i].map((v, a) => v + n[a] * 0.0004); if (V[i][1] > top && !ways.some((d) => d[0] * n[0] + d[1] * n[1] + d[2] * n[2] > 0.05 && !hit(o, d))) shut.add(i); }
  if (process.env.GIRTHS) console.error('buried', shut.size); return shut;
})();
const skin = body.filter((f) => !f.every(hidden) && !f.every((i) => buried.has(i)));

for (const i of bodyIds) { const [x, y, z] = V[i], k = Math.exp(-(((y - J('head')[1] + 0.04) / 0.0085) ** 2)) * (1 - step(0.02, 0.028, Math.abs(x))) * step(0.115, 0.125, z); if (k > 0.05) ink.set(i, (ink.get(i) ?? 0) - k * 1.6); } // lips
// ---- write --------------------------------------------------------------------------------------------------------
// ---- hair and headband: a shell a few millimetres off the skull, so their edges are clean lines ------------------------
const skullF = body.filter((f) => f.some((i) => V[i][1] > J('head')[1] - 0.03)).flatMap((f) => [[f[0], f[1], f[2]], [f[0], f[2], f[3] ?? f[2]]]);
const eye = [0, J('head')[1] + 0.055, J('head')[2] + 0.012];
/** How far the skin is from the middle of the skull in a direction (the farthest crossing). */
function out(d) {
  let far = 0;
  for (const [a, b, c] of skullF) { const A = V[a], e1 = V[b].map((v, k) => v - A[k]), e2 = V[c].map((v, k) => v - A[k]); const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) continue; const t = eye.map((v, k) => v - A[k]), u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / det; if (u < -1e-6 || u > 1 + 1e-6) continue; const q = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < -1e-6 || u + v > 1 + 1e-6) continue; far = Math.max(far, (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det); }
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
// a plain face still has eyes that look, brows and a mouth: shade only
for (const s of ['l', 'r']) { const e = [...new Set(groups[`helper-${s}-eye`].flat())], m = mean(e); for (const i of e) ink.set(i, Math.hypot(V[i][0] - m[0], V[i][1] - m[1]) < 0.0062 && V[i][2] > m[2] ? -4 : 1.2);
  for (const i of bodyIds) { const x = (V[i][0] - m[0]) * (s === 'l' ? 1 : -1), y = V[i][1] - m[1] - 0.021 + ((x - 0.006) / 0.03) ** 2 * 0.006; if (V[i][2] > m[2] - 0.02) { const k = Math.exp(-((y / 0.0045) ** 2)) * (1 - step(0.02, 0.03, Math.abs(x))); if (k > 0.05) ink.set(i, (ink.get(i) ?? 0) - k * 2.4); } } }
const parts = { skin: [...skin, ...eyes.filter((f) => !f.every((i) => buried.has(i)))], shorts, hair, band: [...band, ...cloth.band, ...socks] };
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
const INK = Number(process.env.INK ?? 0.2), DEEP = Number(process.env.DEEP ?? 0.8);
const tone = Uint8Array.from(ids, (i) => Math.round(128 + 127 * Math.min(Math.max((ink.get(i) ?? 0) * INK + Math.min(Math.max(shade.get(i) ?? 0, -1), 1) * DEEP, -1), 1)));
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'body.bin'), Buffer.concat([pos, index, who, how, tone].map((a) => Buffer.from(a.buffer))));
// how much flesh each finger part has on its palm side, near its start, middle and end: the rig keeps that between bone and handle
for (const s of ['L', 'R']) { const dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0), wr = J(`wrist.${s}`), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], up = X(less(J(`finger3-1.${s}`), wr), less(J(`finger5-1.${s}`), J(`finger2-1.${s}`))).map((v) => v * (s === 'L' ? -1 : 1));
  for (const n of [2, 3, 4, 5]) for (const k of [1, 2, 3]) { const b = bones[at[`finger${n}-${k}.${s}`]], d = less(b.tail, b.head), dd = dot(d, d), flat = up.map((v, a) => v - (d[a] * dot(up, d)) / dd), l = Math.hypot(...flat), mine = bodyIds.filter((i) => (W[i][at[b.name]] ?? 0) > 0.5).map((i) => { const v = less(V[i], b.head); return [dot(v, d) / dd, dot(v, flat) / l]; });
    b.flesh = [0.2, 0.5, 0.8].map((u) => { const q = mine.filter((x) => Math.abs(x[0] - u) < 0.17).map((x) => x[1]); return +Math.min(q.length ? Math.max(...q) : 0.01, HAND.thick[n][k - 1] * [1, 1.25, 1.65][k - 1]).toFixed(4); }); } }
const foot = bodyIds.filter((i) => V[i][0] > 0 && V[i][1] < ankle);
const span = (a) => [Math.min(...foot.map((i) => V[i][a])), Math.max(...foot.map((i) => V[i][a]))].map((v) => +v.toFixed(4));
writeFileSync(join(OUT, 'body.json'), JSON.stringify({ license: 'CC0 1.0, MakeHuman base mesh and rig: SOURCE.md', points: ids.length, lo, hi, parts: Object.fromEntries(Object.entries(tris).map(([n, t]) => [n, t.length])), foot: { x: span(0), z: span(2), top: +ankle.toFixed(4) }, waist, hem, bones }) + '\n');
console.log(JSON.stringify({ points: ids.length, triangles: index.length / 3, bones: bones.length, height: hi[1], foot: [span(0), span(2)], ankle }));

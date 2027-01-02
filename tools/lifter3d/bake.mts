#!/usr/bin/env node
/**
 * Bakes the lifter's body from the MakeHuman base mesh (CC0, src/lifter3d/body/SOURCE.md)
 * into one small file the page can load: rest-pose points, triangles, which bones move each point, and how hollow the skin is there.
 *   node tools/lifter3d/bake.mts <folder with 3dobjs/ rigs/ targets/>
 * A neutral athletic build, mixed from the pack's own shapes. The muscles are drawn on by muscle.mts. It is nobody's likeness: the face is our own mix of the pack's shapes (FACE).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pack } from '../../src/lifter3d/body.ts';
import { refine, sculpt, STROKES, PLATES } from './muscle.mts';

const SRC = process.argv[2];
const OUT = process.argv[3] ?? fileURLToPath(new URL('../../src/lifter3d/body/', import.meta.url));
const read = (f) => readFileSync(join(SRC, f), 'utf8');

/** The build: [shape file, how much]. Race and look are an even mix; full muscle, on the lean side: how big he is comes from WANT below. */
const MUSCLE = Number(process.env.MUSCLE ?? 1), LEAN = Number(process.env.LEAN ?? 0.6), IDEAL = Number(process.env.IDEAL ?? 0.8), SOFT = Number(process.env.SOFT ?? 0);
const third = ['african', 'asian', 'caucasian'].map((r) => [`macrodetails/${r}-male-young`, 1 / 3]);
const mixOf = (dir, tail = '') => ([['average', 1 - MUSCLE], ['max', MUSCLE]] as const).flatMap(([m, k]) => ([['average', 1 - LEAN], ['min', LEAN]] as const).map(([w, q]) => [`macrodetails/${dir}male-young-${m}muscle-${w}weight${tail}`, k * q] as const));
const both = (f, k) => ['l', 'r'].map((s) => [f.replace('*', s), k]);
const EYES = Number(process.env.EYES ?? -0.05);
const EXTRA = [...both('arms/*-upperarm-muscle-incr', 0.5), ...both('arms/*-upperarm-shoulder-muscle-incr', 0.3), ...both('arms/*-lowerarm-muscle-incr', 0.8), ['torso/torso-muscle-dorsi-incr', 0.55], ['torso/torso-vshape-incr', 0.35], ['breast/breast-volume-vert-down', 0], ...both('hands/*-hand-scale-incr', 0.35), ...both('eyes/*-eye-height1-incr', EYES), ...both('eyes/*-eye-height2-incr', EYES), ...both('eyes/*-eye-height3-incr', EYES)];
/** His face: our own mix of the pack's plain shapes, picked by eye from renders, never from a picture of anyone: a squarer jaw, clear cheekbones, a heavier brow, fuller eyes. */
const FACE = process.env.FACE ? JSON.parse(process.env.FACE) : [
  ['head/head-age-incr', 0.4], ['head/head-rectangular', 0.15], ['head/head-oval', 0.12], ['head/head-square', 0.06], ['head/head-fat-decr', 0.15], ['chin/chin-bones-incr', 0.6], ['chin/chin-width-incr', 0.3], ['chin/chin-prominent-incr', 0.3], ['chin/chin-height-incr', 0.15],
  ...both('cheek/*-cheek-bones-incr', 0.6), ...both('cheek/*-cheek-volume-decr', 0.08), ['forehead/forehead-scale-vert-decr', 0.6], ['forehead/forehead-temple-incr', 0.15], ['eyebrows/eyebrows-trans-forward', 0.18], ['eyebrows/eyebrows-trans-down', 0.08],
  ...both('eyes/*-eye-scale-incr', 1), ['nose/nose-scale-horiz-decr', 0.35], ['nose/nose-width1-decr', 0.2], ['nose/nose-point-width-decr', 0.5], ['nose/nose-hump-incr', 0.15], ['nose/nose-trans-forward', 0.1],
  ['mouth/mouth-lowerlip-volume-decr', 0.5], ['mouth/mouth-upperlip-volume-decr', 0.35], ['mouth/mouth-scale-horiz-incr', 0.25], ['mouth/mouth-angles-up', 0.5], ...both('ears/*-ear-wing-decr', 0.3), ...both('ears/*-ear-scale-decr', 0.15), ...both('ears/*-ear-shape-round', 0.8), ...both('ears/*-ear-lobe-incr', 0.3), ...both('eyes/*-eye-corner2-up', 0.7)];
const BUILD = [...EXTRA, ...FACE, ...third, ...mixOf('universal-'), ...mixOf('proportions/', '-idealproportions').map(([f, k]) => [f, k * IDEAL])];

// ---- the mesh -------------------------------------------------------------
const V = [], groups: Loose = {};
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
const WEIGHTS = Object.entries<string>(JSON.parse(read('rigs/standard/weights.default.json')).weights), W = V.map(() => ({}));
{ const id = Object.fromEntries(Object.keys(rig).map((b, i) => [b, i])); for (const [b, list] of WEIGHTS) if (rig[b]) for (const [i, w] of list) W[i][id[b]] = (W[i][id[b]] ?? 0) + w; }
// ---- finer skin where the muscles show; the face and the hands are fine enough already --------------------------------
{ const rough = new Set(Object.keys(rig).map((b, i) => [b, i] as const).filter(([b]) => /finger|wrist|metacarpal|foot|toe|^head|eye|jaw|oris|levator|risor|tempor|tongue|oculi|special|orbic/.test(b)).map(([, i]) => i));
  const fine = (i) => Object.entries<number>(W[i]).reduce((t, [b, k]) => t + (rough.has(Number(b)) ? k : 0), 0) < 0.5;
  groups.body = refine(V, W, groups.body, fine);
  const S = spot(rig['upperarm01.L'].head), belly = (i) => Math.abs(V[i][0]) < 0.155 && V[i][1] < S[1] - 0.12 && V[i][1] > S[1] - 0.38 && V[i][2] > 0.04; // the belly and the ribs once more
  groups.body = refine(V, W, groups.body, (i) => fine(i) && belly(i)); }
// ---- the hair: where it starts, and a finer scalp so it has a round outline ------------------------------------------------
/** The middle of the skull. */
const eye = [0, spot(rig.head.head)[1] + 0.055, spot(rig.head.head)[2] + 0.012];
/** Where the hair starts, degrees above level seen from the middle of the skull, by the way round (0 the face, 180 behind). */
const HAIRLINE = [[0, 33.5], [16, 35.5], [34, 39.5], [50, 32], [62, 17], [73, -3], [83, -6], [92, 7], [112, 3], [126, -14], [150, -31], [180, -34]];
const crown = (i) => { const [x, y, z] = V[i].map((v, a) => v - eye[a]), a = (Math.atan2(Math.abs(x), z) * 180) / Math.PI, n = Math.max(HAIRLINE.findIndex(([u]) => u >= a), 1), [p, q] = [HAIRLINE[n - 1], HAIRLINE[n]]; return (Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI - (p[1] + (q[1] - p[1]) * step(p[0], q[0], a)); };
groups.body = refine(V, W, groups.body, (i) => V[i][1] > eye[1] - 0.02 && Math.abs(V[i][0]) < 0.082 && V[i][1] - eye[1] > 0.02 - 0.3 * Math.max(0, 0.02 - V[i][2] + eye[2] - 0.0) && crown(i) > -9);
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
/** What we size him to: men who train with weights, 78 kg and 176 cm (14 men, table 1 of the streetlifting study in SOURCE.md), at this height; the wrist, ankle, neck and waist it leaves out are our own choice, in proportion, and the calf is 2 cm over the study, by eye: under these thighs the mean read thin. Arm: their flexed arm less 3 cm, since his hangs straight. */
const WANT = Object.fromEntries(Object.entries({ neck: 38.5, chest: 108.7, waist: 81, arm: 36.6, forearm: 29.7, wrist: 17.6, thigh: 63, calf: 42, ankle: 23 }).map(([k, v]) => [k, (v * 174) / 175.8]));
/** Let a limb out (or take it in) round its own middle line: [where along it (0..1), which girth] by joint pairs, eased between, shared by how much each point hangs on those bones. */
function letOut(chain, bonesOf, knots) {
  for (const s of ['L', 'R']) {
    const P = chain.map((n) => spotOf(`${n}.${s}`)), ids = new Set(bonesOf.map((n) => at0[`${n}.${s}`]));
    for (const i of allIds) {
      const w = Object.entries<number>(W[i]).reduce((t, [b, k]) => t + (ids.has(Number(b)) ? k : 0), 0); if (w < 0.01) continue;
      let best = null; for (let k = 0; k + 1 < P.length; k++) { const d = less(P[k + 1], P[k]), u = Math.min(Math.max(less(V[i], P[k]).reduce((t, v, a) => t + v * d[a], 0) / d.reduce((t, v) => t + v * v, 0), 0), 1), m = along(P[k], P[k + 1], u), far = Math.hypot(...less(V[i], m)); if (!best || far < best.far) best = { far, m, u: k + u }; }
      const n = knots.findIndex(([u]) => u > best.u), [a, b] = n < 0 ? [knots.at(-1), knots.at(-1)] : n === 0 ? [knots[0], knots[0]] : [knots[n - 1], knots[n]], t = a === b ? 0 : step(a[0], b[0], best.u), f = 1 + (a[1] + (b[1] - a[1]) * t - 1) * w;
      const o = s === 'L' ? 1 : -1, x = V[i][0] * o, near = step(0, 0.02, x), was = V[i]; V[i] = best.m.map((v, k) => was[k] + (v + (was[k] - v) * f - was[k]) * near); if (x > 0) V[i][0] = o * Math.max(V[i][0] * o, Math.min(x, 0.0015 + x * 0.2)); // his thighs may touch, never pass through each other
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
  letOut(['upperleg01', 'lowerleg01', 'foot'], ['upperleg01', 'upperleg02', 'lowerleg01', 'lowerleg02', 'foot'], [[0, 1], [0.2, 1 + (r.thigh - 1) * 1.05], [0.62, r.thigh], [0.95, 1 + (r.thigh + r.calf - 2) * 0.32], [1.28, r.calf], [1.62, 1 + (r.calf + r.ankle - 2) * 0.2], [1.88, r.ankle], [2, 1]]);
  // the trunk and neck: in and out round the spine, level by level
  const S = spotOf('upperarm01.L')[1], N = spotOf('neck01')[1], waistAt = spotOf('spine04')[1] + 0.03, levels = [[waistAt - 0.13, 1], [waistAt, r.waist], [S - 0.1, r.chest], [S + 0.02, 1], [N - 0.02, 1], [N + 0.035, r.neck], [N + 0.1, 1]], trunk = new Set(Object.keys(at0).filter((b) => /spine|neck|root|pelvis|breast|clavicle/.test(b)).map((b) => at0[b]));
  for (const i of allIds) { const w = Object.entries<number>(W[i]).reduce((t, [b, k]) => t + (trunk.has(Number(b)) ? k : 0), 0); if (w < 0.01) continue; const y = V[i][1], n2 = levels.findIndex(([u]) => u > y); if (n2 <= 0) continue; const [a, b] = [levels[n2 - 1], levels[n2]], f = 1 + (a[1] + (b[1] - a[1]) * step(a[0], b[0], y) - 1) * w; V[i][0] *= f; V[i][2] = 0.01 + (V[i][2] - 0.01) * f; }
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
  const T: Loose = {}, ids = new Map(); for (const b of ['wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4']) T[at0[`${b}.${s}`]] = palm;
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
  for (const i of allIds) { const list = Object.entries<number>(W[i]).filter(([, w]) => w > 0), sum = list.reduce((t, [, w]) => t + w, 0); if (!list.some(([b]) => T[b])) continue; const o = [0, 0, 0]; for (const [b, w] of list) { const p = T[b] ? T[b](V[i]) : V[i]; p.forEach((v, k) => { o[k] += (v * w) / sum; }); } next.set(i, o); }
  for (const [i, v] of next) V[i] = v;
}
for (const s of ['L', 'R']) gather(s);
/** Behind the hip: where the change from pelvis to thigh sits and half its length, metres from the joint; and where the low belly's own bone lets go. */
const BACK = JSON.parse(process.env.BACK ?? '[-0.03,0.1]'), BELLY = JSON.parse(process.env.BELLY ?? '[0.02,0.21]');
const FRONT = JSON.parse(process.env.FRONT ?? '[-0.045,0.13]'), KNEE = JSON.parse(process.env.KNEE ?? '[0.05,0.085,0]'), SIDE = JSON.parse(process.env.SIDE ?? '[1,0.05,0.11,-0.03,0.16]'), MID = JSON.parse(process.env.MID ?? '[-0.065,0.085,0.005,0.085]');
const bones: { name: string, parent: string|null, head: number[], tail: number[], flesh?: number[] }[] = kept.map((b) => ({ name: b, parent: rig[b].parent ? home(rig[b].parent) : null, head: spot(rig[b].head).map((v) => +v.toFixed(5)), tail: spot(rig[b].tail).map((v) => +v.toFixed(5)) }));
const at = Object.fromEntries(bones.map((b, i) => [b.name, i]));
const boneOf = Object.keys(rig).map((b) => at[home(b)]);
for (let i = 0; i < W.length; i++) { const w: Loose = {}; for (const [b, k] of Object.entries(W[i])) w[boneOf[b]] = (w[boneOf[b]] ?? 0) + k; W[i] = w; }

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
  const N: Loose = {};
  for (const f of faces) { const [a, b, c, d] = f.map((i) => V[i]); const p = c.map((v, k) => v - a[k]), q = (d ?? a).map((v, k) => v - b[k]); const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; for (const i of f) { N[i] ??= [0, 0, 0]; n.forEach((v, k) => { N[i][k] += v; }); } }
  for (const i in N) { const l = Math.hypot(...N[i]) || 1; N[i] = N[i].map((v) => v / l); }
  return N;
};

// ---- the parts ----------------------------------------------------------------------------------------------------
const J = (b) => bones[at[b]].head;
const body = groups.body;
const bodyIds = [...new Set<string>(body.flat())];
// only what is joined to the outside skin: the mesh also carries the inside of the mouth, dropped with the face
const face = (i) => { const [x, y, z] = V[i], h = J('head'); return step(h[2] + 0.015, h[2] + 0.055, z) * step(h[1] - 0.055, h[1] - 0.02, y) * (1 - step(0.075, 0.1, Math.abs(x))); };
const keepFace = new Map(bodyIds.map((i) => [i, face(i)]));
smooth(bodyIds, (i) => keepFace.get(i) * 0.5, 1, 0.5); // the pack's fine wrinkles go, the lids and lips stay crisp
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

// ---- what he wears: compression shorts and socks are a color on his own skin (stage.ts), so they bend as he does ------
const waist = J('spine05')[1] + 0.1, ankle = J('foot.L')[1] + 0.012; // the shoe covers everything below the ankle
const legCut = (() => { const h = J('upperleg01.L'), k = J('lowerleg01.L'), d = less(h, k), l = Math.hypot(...d); return { at: along(h, k, 0.6), up: d.map((v) => v / l) }; })(), hem = legCut.at[1];
const wear: { waist: number, slope: number, hem: { at: number[], up: number[] }, sock: number, face?: Record<string, number[] | number[][] | Record<string, number[][]>>, eye?: { at: number[], r: number } } = { waist, slope: 0.12, hem: { at: legCut.at.map((v) => +v.toFixed(4)), up: legCut.up.map((v) => +v.toFixed(4)) }, sock: +(ankle + 0.05).toFixed(4) };
// under the shorts he is smooth and plain: one even surface from the belly down between the legs, and across behind
const root = J('root'), plain = (i) => { const [x, y, z] = V[i], up = y - root[1], f = (1 - step(0.055, 0.1, Math.abs(x))) * step(-0.16, -0.12, up) * (1 - step(0.0, 0.06, up)), b = (1 - step(0.045, 0.08, Math.abs(x))) * step(-0.14, -0.1, up) * (1 - step(0.04, 0.09, up)); return z > root[2] - 0.01 ? f : b * 0.8; };
{ const back = bodyIds.filter((i) => V[i][2] < root[2] && Math.abs(V[i][0]) < 0.09 && Math.abs(V[i][1] - root[1]) < 0.16), was = new Map(back.map((i) => [i, V[i]]));
  for (const i of back) { const [x, y, z] = V[i], k = step(0.06, 0.035, Math.abs(x)) * step(-0.12, -0.07, y - root[1]) * (1 - step(0.03, 0.08, y - root[1])); if (!k) continue; let far = z; for (const j of back) if (Math.abs(was.get(j)[1] - y) < 0.014) far = Math.min(far, was.get(j)[2]); V[i] = [x, y, z + (far - z) * k * 0.85]; } }
{ const k0 = new Map(bodyIds.map((i) => [i, plain(i)])), some = bodyIds.filter((i) => k0.get(i) > 0.01); smooth(some, (i) => k0.get(i), 40, 0); for (const i of some) ink.set(i, (ink.get(i) ?? 0) * (1 - k0.get(i))); }
/**
 * The hip joint's place. The pack's sits 6 cm in front of the skin behind and 11 cm behind the skin in front, so bent thighs left him at the belly
 * and his seat hung under them. Measured by X-ray video in 11 adults (Fiorentino 2016, PMC4893978, table 1) the joint is 4.4 cm behind the front point of the hip bone,
 * 8.0 cm under it and 8.7 cm out from the middle, square to a pelvis that stands tipped some 10 degrees forward. His front point is at z 0.10, y 0.98 (skin less a
 * centimetre), which puts the joint near z 0.045. An earlier try stopped at 0.026: then a level thigh had 12 cm of flesh over its bone and 7 under, and looked like a pad
 * strapped on above a joint that sat too low. Now the bone runs down the middle of the thigh. Its height, 0.93 m, is within 2 cm of
 * that too, so it stays, and so does the thigh's length, 42.2 cm to a shin of 44.2.
 */
const HIP = [Number(process.env.HIPX ?? 0.092), 0.92924, Number(process.env.HIPZ ?? 0.045)];
for (const s of ['L', 'R']) { const p = [HIP[0] * (s === 'L' ? 1 : -1), HIP[1], HIP[2]]; bones[at[`upperleg01.${s}`]].head = p; bones[at[`pelvis.${s}`]].tail = p; }
// how the skin round a hip is shared: `t` 0 goes with the pelvis, 1 with the thigh. Behind and round the outside the change is long, so the seat stretches out into the back
// of the thigh and the hip runs into it with no fold at the side; in front it is short, so there is one crease; between the legs it sits lower, so the thighs swing and he stays.
// Half way between hang on a bone that turns half as far: `fold` in front, `pelvis-glute` behind, which also draws the seat in as it stretches (rig.ts).
// `pelvis-side` is the front half of the outside: there muscle runs from the hip bone over the joint into the thigh, so it is pushed out as the hip bends
// and the crease in front dies before it reaches his side.
// `pelvis-belly` takes the low belly, which the thighs push up and back out of their way.
for (const s of ['L', 'R']) for (const name of ['fold', 'pelvis-glute', 'pelvis-belly', 'pelvis-side']) { const j = bones[at[`upperleg01.${s}`]]; bones.push({ name: `${name}.${s}`, parent: `pelvis.${s}`, head: j.head, tail: j.tail }); at[`${name}.${s}`] = bones.length - 1; }
{ const trunk = new Set(['root', 'pelvis.L', 'pelvis.R', 'spine05', 'spine04'].map((n) => at[n])), legs = { L: ['upperleg01.L', 'upperleg02.L'].map((n) => at[n]), R: ['upperleg01.R', 'upperleg02.R'].map((n) => at[n]) }, SPINE = ['root', 'spine05', 'spine04', 'spine03', 'spine02', 'spine01'].map((n) => at[n]), mixed = (a, b, u) => a + (b - a) * u;
  const T = new Map(), zone = bodyIds.filter((i) => Math.abs(V[i][0]) < 0.26 && Math.abs(V[i][1] - HIP[1] + 0.03) < 0.26 && Object.keys(W[i]).some((b) => trunk.has(+b) || legs.L.includes(+b) || legs.R.includes(+b)));
  for (const i of zone) {
    const x = Math.abs(V[i][0]), y = V[i][1] - HIP[1], z = V[i][2] - HIP[2], side = SIDE[0] * step(SIDE[1], SIDE[2], x), back = 1 - step(-0.05, 0.045, z), mid = 1 - step(MID[2], MID[3], x);
    const c = mixed(mixed(mixed(FRONT[0], BACK[0], back), SIDE[3], side), MID[0], mid), half = mixed(mixed(mixed(FRONT[1], BACK[1], back), SIDE[4], side), MID[1], mid);
    T.set(i, 1 - step(c - half, c + half, y));
  }
  for (let n = 0; n < 6; n++) { const was = new Map(T); for (const i of zone) { let q = 0, m = 0; for (const j of near[i]) if (was.has(j)) { q += was.get(j); m++; } if (m) T.set(i, was.get(i) * 0.5 + (q / m) * 0.5); } }
  for (const i of zone) {
    const w: Loose = {}; let up = 0, down = 0, lower = 0; for (const [b, k] of Object.entries<number>(W[i])) { if (trunk.has(+b)) up += k; else if (legs.L.includes(+b) || legs.R.includes(+b)) { down += k; if (+b === legs.L[1] || +b === legs.R[1]) lower += k; } else w[b] = k; }
    const all = up + down, t = T.get(i), [X, Y, Z] = V[i], y = Y - HIP[1], z = Z - HIP[2], rear = 1 - step(-0.045, 0.02, z), under = step(0.03, 0.08, -y) * (1 - step(0.02, 0.08, Math.abs(X))), back = Math.max(rear, under), left = step(-0.02, 0.02, X), outer = step(SIDE[1], SIDE[2], Math.abs(X)) * step(-0.03, 0.03, z), low = step(0.02, 0.14, -y), put = (b, k) => { if (k > 0) w[b] = (w[b] ?? 0) + k; };
    const half = 2 * Math.min(t, 1 - t) * all, stay = Math.max(1 - 2 * t, 0) * all, go = Math.max(2 * t - 1, 0) * all;
    const soft = stay * step(0.0, 0.05, z) * step(-0.12, -0.05, y) * (1 - step(BELLY[0], BELLY[1], y)) * (1 - step(0.06, 0.16, Math.abs(X))), wide = step(-0.09, 0.09, X);
    const rest = stay - soft, trunkOnly = Object.entries<number>(W[i]).filter(([b]) => trunk.has(+b)); if (up <= 1e-4) put(at.root, rest);
    else for (const [b, k] of trunkOnly) put(+b === at['pelvis.L'] || +b === at['pelvis.R'] ? at.root : b, (rest * k) / up); // those three turn as one, and a point has room for only four bones
    for (const [s, u] of [['L', left], ['R', 1 - left]] as const) { put(at[`pelvis-side.${s}`], half * outer * u); put(at[`pelvis-glute.${s}`], half * (1 - outer) * back * u); put(at[`fold.${s}`], half * (1 - outer) * (1 - back) * u); put(at[`pelvis-belly.${s}`], soft * (s === 'L' ? wide : 1 - wide)); put(legs[s][0], go * (1 - low) * u); put(legs[s][1], go * low * u); }
    // a point has room for four bones: what is over goes to the next bone of the back, so no fold shows where a small share is dropped
    for (let on = Object.keys(w).filter((b) => w[b] > 1e-3); on.length > 4; on = Object.keys(w).filter((b) => w[b] > 1e-3)) {
      const back = SPINE.filter((b) => w[b] > 1e-3); if (back.length < 2) break;
      const least = back.reduce((a, b) => (w[b] < w[a] ? b : a)), n = back.indexOf(least), to = n === 0 ? back[1] : n === back.length - 1 ? back[n - 1] : w[back[n - 1]] > w[back[n + 1]] ? back[n - 1] : back[n + 1];
      w[to] += w[least]; delete w[least];
    }
    W[i] = w;
  }
}
{ const S = [J('upperarm01.L'), J('upperarm01.R')], far = (i) => Math.min(...S.map((p) => Math.hypot(...less(V[i], p)))), some = bodyIds.filter((i) => far(i) < 0.15), k0 = new Map(some.map((i) => [i, 0.6 * (1 - step(0.07, 0.15, far(i)))]));
  for (let n = 0; n < 12; n++) { const was = new Map(some.map((i) => [i, W[i]])); for (const i of some) { const k = k0.get(i); if (k < 0.01) continue; const w: Loose = {}; for (const [b, x] of Object.entries<number>(was.get(i))) w[b] = x * (1 - k); for (const j of near[i]) for (const [b, x] of Object.entries<number>(was.get(j) ?? W[j])) w[b] = (w[b] ?? 0) + (x * k) / near[i].size; W[i] = w; } } }
// the knee: how its skin is shared between thigh and shin, a short change over the kneecap and a long one behind, so the back of a bent knee is a soft fold and no box
for (const s of ['L', 'R']) {
  const K = J(`lowerleg01.${s}`), up = ['upperleg01', 'upperleg02'].map((n) => at[`${n}.${s}`]), down = ['lowerleg01', 'lowerleg02'].map((n) => at[`${n}.${s}`]), some = bodyIds.filter((i) => V[i][1] > K[1] - 0.16 && V[i][1] < K[1] + 0.16 && [...up, ...down].some((b) => (W[i][b] ?? 0) > 0.01)), T = new Map();
  for (const i of some) { const y = V[i][1] - K[1], behind = 1 - step(-0.03, 0.035, V[i][2] - K[2]), half = KNEE[0] + (KNEE[1] - KNEE[0]) * behind; T.set(i, 1 - step(-half, half, y - KNEE[2] * behind)); }
  for (let n = 0; n < 4; n++) { const was = new Map(T); for (const i of some) { let q = 0, m = 0; for (const j of near[i]) if (was.has(j)) { q += was.get(j); m++; } if (m) T.set(i, was.get(i) * 0.5 + (q / m) * 0.5); } }
  for (const i of some) {
    const w = { ...W[i] }, sum = (l) => l.reduce((t, b) => t + (w[b] ?? 0), 0), a = sum(up), b = sum(down), all = a + b, t = T.get(i), edge = step(0.16, 0.12, Math.abs(V[i][1] - K[1])), want = (b / all) * (1 - edge) + t * edge;
    const share = (l, was, now, main) => { if (was > 1e-4) for (const n of l) { if (w[n]) w[n] *= now / was; } else w[main] = now; }; share(up, a, all * (1 - want), up[1]); share(down, b, all * want, down[0]); W[i] = w;
  }
}
// a bone that turns half as far as the limb, at each shoulder, elbow and knee: skin shared by both sides of the joint hangs on
// it, so the shoulder stays a round cap and the elbow whole however far they go (rig.ts turns it)
for (const s of ['L', 'R']) for (const [name, limb, up] of [['cap', /^upperarm0[12]/, /^(shoulder01|clavicle|spine0[123])/], ['elbow', /^lowerarm0[12]/, /^upperarm0[12]/], ['knee', /^lowerleg0[12]/, /^upperleg0[12]/]] as const) {
  const joint = bones[at[`${{ cap: 'upperarm01', elbow: 'lowerarm01', knee: 'lowerleg01' }[name]}.${s}`]], mine = (re) => new Set(bones.flatMap((b, i) => (re.test(b.name) && (!/\.[LR]$/.test(b.name) || b.name.endsWith(s)) ? [i] : []))), A = mine(limb), B = mine(up);
  bones.push({ name: `${name}.${s}`, parent: joint.parent, head: joint.head, tail: joint.tail }); const id = at[`${name}.${s}`] = bones.length - 1;
  for (const i of bodyIds) { let a = 0, b = 0; for (const [n, w] of Object.entries<number>(W[i])) { if (A.has(+n)) a += w; else if (B.has(+n)) b += w; } const [px, py] = less(V[i], joint.head), rib = name === 'cap' ? step(-0.005, 0.055, -px * (s === 'L' ? 1 : -1)) * step(0.0, 0.06, -py) : 0, h = Math.min(a, b) * 0.92 * (1 - 0.2 * rib); // the ribs under the arm stay with the trunk
    if (h < 0.004) continue; const w: Loose = {}; for (const [n, x] of Object.entries<number>(W[i])) w[n] = A.has(+n) ? (x * (a - h)) / a : B.has(+n) ? (x * (b - h)) / b : x; w[id] = 2 * h; W[i] = w; }
}
// two that only swell: the round of the shoulder and the muscle beside the neck, which bunch up as the arm goes overhead
for (const s of ['L', 'R']) for (const [name, under, spot2, r, most] of [['delt', 'cap', [0.255, 1.405, 0.015], 0.062, 0.85], ['trap', 'clavicle', [0.085, 1.468, -0.012], 0.05, 0.8]] as const) {
  const o = s === 'L' ? 1 : -1, c = [spot2[0] * o, spot2[1], spot2[2]], base = bones[at[`${under}.${s}`]]; bones.push({ name: `${name}.${s}`, parent: `${under}.${s}`, head: base.head, tail: c }); const id = at[`${name}.${s}`] = bones.length - 1;
  for (const i of bodyIds) { const h = most * Math.exp(-((Math.hypot(...less(V[i], c)) / r) ** 2)); if (h < 0.01) continue; const w: Loose = {}; for (const [n, x] of Object.entries<number>(W[i])) w[n] = x * (1 - h); w[id] = h; W[i] = w; }
}
const hidden = (i) => V[i][1] < ankle - 0.03;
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

// ---- write --------------------------------------------------------------------------------------------------------
// ---- a short crop: his own scalp a few millimetres out, colored in lifter.ts along the same hairline ---------------------
// ---- where his features are, for the picture face.ts paints: seen from straight ahead, his left half (the right is its mirror) ----------------
{ const wanted = (f) => f.some((i) => V[i][2] > eye[2] + 0.02 && V[i][1] > J('head')[1] - 0.09 && V[i][1] < eye[1] + 0.09), tri = (fs) => fs.filter(wanted).flatMap((f) => [[f[0], f[1], f[2]], ...(f.length === 4 ? [[f[0], f[2], f[3]]] : [])]), front = tri(skin), balls = tri(groups['helper-l-eye']);
  /** How far forward this mesh reaches at x, y. */
  const reach = (list, x, y) => { let far = -1; for (const [i, j, k] of list) { const a = V[i], b = V[j], c = V[k], d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-14) continue; const u = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d, v = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; far = Math.max(far, u * a[2] + v * b[2] + (1 - u - v) * c[2]); } return far; };
  const at3 = (x, y) => [x, y, reach(front, x, y)].map((v) => +v.toFixed(4)), pts = (ids) => ids.map((i) => V[i].map((v) => +Math.max(v, 0).toFixed(4)));
  const E = [0, 1, 2].map((a) => { const b = [...new Set<string>(groups['helper-l-eye'].flat())]; return b.reduce<number>((t, i) => t + V[i][a], 0) / b.length; }), up = [], low = [];
  for (let x = E[0] - 0.02; x < E[0] + 0.022; x += 0.0012) { const seen = []; for (let y = E[1] - 0.012; y < E[1] + 0.013; y += 0.0002) if (reach(balls, x, y) > reach(front, x, y)) seen.push(y); if (seen.length > 2) { up.push(at3(x, Math.max(...seen) + 0.0003)); low.push(at3(x, Math.min(...seen) - 0.0003)); } }
  const LIPS = { top: [455, 7214, 7219, 7215, 7169, 11956, 7170, 7171, 7172, 7187], low: [492, 7241, 7235, 7166, 7200, 7201, 7202, 10373] }, corner = V[7187], part = []; // the pack's own edge of the lips
  for (let x = 0; x < corner[0] - 0.001; x += 0.002) { let best = [9, 0]; const mid = V[537][1] + (corner[1] - V[537][1]) * (x / corner[0]) ** 2; for (let y = mid - 0.005; y < mid + 0.005; y += 0.0002) { const z = reach(front, x, y); if (z < best[0]) best = [z, y]; } part.push([x, best[1], best[0] > 0 ? best[0] : reach(front, x, best[1] - 0.003)].map((v) => +v.toFixed(4))); } part.push(pts([7187])[0]);
  let tip = [-1, 0], base = [9, 0]; for (let y = V[455][1] + 0.004; y < E[1]; y += 0.0004) { const z = reach(front, 0, y); if (z > tip[0]) tip = [z, y]; } for (let y = V[455][1] + 0.003; y < tip[1]; y += 0.0002) { const z = reach(front, 0, y); if (z < base[0]) base = [z, y]; }
  let chin = [-1, 0]; for (let y = V[492][1] - 0.012; y > V[492][1] - 0.05; y -= 0.0004) { const z = reach(front, 0, y); if (z > chin[0]) chin = [z, y]; }
  const brow = [[-0.0165, 0.0142], [-0.011, 0.0158], [-0.004, 0.0173], [0.004, 0.0186], [0.012, 0.0193], [0.018, 0.0191], [0.0245, 0.0176], [0.0285, 0.0157]].map(([x, y]) => at3(E[0] + x, E[1] + y));
  wear.face = { up, low, lips: { top: pts(LIPS.top), low: pts(LIPS.low), part }, brow, tip: at3(0, tip[1]), base: at3(0, base[1]), chin: at3(0, chin[1]), wing: at3(0.0165, tip[1] - 0.001), cheek: at3(0.05, tip[1] + 0.012), bridge: at3(0, E[1] + 0.003), forehead: at3(0, E[1] + 0.045) };
  if (process.env.GIRTHS) console.error('face', JSON.stringify(wear.face)); }
{ const top = J('head')[1] - 0.03, scalp = bodyIds.filter((i) => V[i][1] > top && !buried.has(i) && Math.abs(V[i][0]) < 0.079), N = normals(body), out2 = new Map(scalp.map((i) => { const e = crown(i), up = (Math.atan2(V[i][1] - eye[1], Math.hypot(V[i][0], V[i][2] - eye[2])) * 180) / Math.PI; const [x, , z] = less(V[i], eye), wavy = Math.sin(x * 210 + z * 60) * Math.sin(z * 150 - x * 40); const rise = step(-2, 16, e) * (0.001 + 0.009 * step(18, 46, up) * (1 - 0.6 * step(0.045, 0.078, Math.abs(x))) + 0.0045 * step(40, 75, up) * Math.exp(-((x / 0.05) ** 2)) + 0.0011 * wavy * step(30, 50, up)), n = N[i], back = 1.5 * step(0.01, 0.05, z) * (1 - step(50, 78, up)), d = [n[0], n[1] + back, n[2] - back * 0.75], l = Math.hypot(...d); return [i, d.map((v) => (v / l) * rise)]; })); // at the front it stands up and back, so there is no brim over the forehead
  for (const i of scalp) { const e = crown(i); V[i] = V[i].map((v, a) => v + out2.get(i)[a]); if (e > 0) ink.set(i, 0); } }
// ---- the headband (kept, not worn unless asked): a shell just off the hair, so its edges are clean lines ------------------------
const skullF = body.filter((f) => f.some((i) => V[i][1] > J('head')[1] - 0.03)).flatMap((f) => [[f[0], f[1], f[2]], [f[0], f[2], f[3] ?? f[2]]]);
/** How far the skin is from the middle of the skull in a direction (the farthest crossing). */
function out(d) {
  let far = 0;
  for (const [a, b, c] of skullF) { const A = V[a], e1 = V[b].map((v, k) => v - A[k]), e2 = V[c].map((v, k) => v - A[k]); const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-12) continue; const t = eye.map((v, k) => v - A[k]), u = (t[0] * p[0] + t[1] * p[1] + t[2] * p[2]) / det; if (u < -1e-6 || u > 1 + 1e-6) continue; const q = [t[1] * e1[2] - t[2] * e1[1], t[2] * e1[0] - t[0] * e1[2], t[0] * e1[1] - t[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < -1e-6 || u + v > 1 + 1e-6) continue; far = Math.max(far, (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det); }
  return far;
}
wear.face.hair = Array.from({ length: 37 }, (_, i) => { const a = i * 5, n = Math.max(HAIRLINE.findIndex(([u]) => u >= a), 1), [p, q] = [HAIRLINE[n - 1], HAIRLINE[n]], e = ((p[1] + (q[1] - p[1]) * step(p[0], q[0], a)) * Math.PI) / 180, t = (a * Math.PI) / 180, d = [Math.sin(t) * Math.cos(e), Math.sin(e), Math.cos(t) * Math.cos(e)]; return [a, +(eye[1] + d[1] * out(d)).toFixed(4)]; }); // the hairline as heights, by the way round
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
const flat = (r) => (r <= 0 || r >= 1 ? 0.0004 : 0.0032); // the band is flat cloth, snug; the hair comes out from under it
const bandAt = wave(20, 17, 8);
const band = shell(bandAt, (a) => bandAt(a) + 15, 6, flat);
// eyes: plain balls under the lids, so nothing is hollow
const eyes = [...groups['helper-l-eye'], ...groups['helper-r-eye']];
// a plain face still has eyes that look and brows: lifter.ts colors them from where the eyeball is
const ball = [...new Set<string>(groups['helper-l-eye'].flat())].map((i) => V[i]), look = [0, 1, 2].map((a) => ball.reduce((t, p) => t + p[a], 0) / ball.length); for (const i of new Set([...groups['helper-l-eye'], ...groups['helper-r-eye']].flat())) ink.set(i, 0);
wear.eye = { at: look.map((v) => +v.toFixed(5)), r: +Math.max(...ball.map((p) => Math.hypot(...less(p, look)))).toFixed(5) }; if (process.env.GIRTHS) console.error('eye', JSON.stringify(wear.eye), Math.min(...ball.map((p) => Math.hypot(...less(p, look)))));
// a small dark curtain just behind the lips: they don't quite touch, and the inside of the mouth is not sent
const curtain = (() => { const n = 7, row = (up) => Array.from({ length: n }, (_, k) => { const x = -0.021 + (0.042 * k) / (n - 1), [, y, z] = V[537], c = V[7187]; V.push([x, y + (c[1] - y) * (x / c[0]) ** 2 + up, z + (c[2] - z) * (x / c[0]) ** 2 - 0.004]); W.push({ [head]: 1 }); ink.set(V.length - 1, -9); return V.length - 1; }), a = row(-0.005), b = row(0.005); return a.slice(1).map((v, k) => [a[k], v, b[k + 1], b[k]]); })();
const parts = { skin: [...skin, ...eyes.filter((f) => f.some((i) => V[i][2] > look[2] + 0.004)), ...curtain], band };
const ids = [...new Set(Object.values(parts).flat(2))], slot = new Map(ids.map((i, k) => [i, k]));
const tris = Object.fromEntries(Object.entries(parts).map(([n, fs]) => [n, fs.flatMap((f) => (f.length === 4 ? [f[0], f[1], f[2], f[0], f[2], f[3]] : f)).map((i) => slot.get(i))]));
const lo = [0, 1, 2].map((a) => Math.min(...ids.map((i) => V[i][a]))), hi = [0, 1, 2].map((a) => Math.max(...ids.map((i) => V[i][a])));
const pos = new Float64Array(ids.length * 3), who = new Uint8Array(ids.length * 4), how = new Uint8Array(ids.length * 4);
ids.forEach((i, k) => {
  V[i].forEach((v, a) => { pos[k * 3 + a] = v; });
  const top = Object.entries<number>(W[i]).map(([b, w]) => [Number(b), w] as const).sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (!top.length) throw new Error(`point ${i} hangs on no bone`);
  const sum = top.reduce((s, t) => s + t[1], 0);
  const q = top.map((t) => Math.round((t[1] / sum) * 255)); q[0] += 255 - q.reduce((s, v) => s + v, 0);
  top.forEach((t, n) => { who[k * 4 + n] = t[0]; how[k * 4 + n] = q[n]; });
});
const index = Uint16Array.from(Object.values(tris).flat());
const INK = Number(process.env.INK ?? 0.2), DEEP = Number(process.env.DEEP ?? 0.8);
const tone = Uint8Array.from(ids, (i) => Math.round(128 + 127 * Math.min(Math.max((ink.get(i) ?? 0) * INK + Math.min(Math.max(shade.get(i) ?? 0, -1), 1) * DEEP, -1), 1)));
mkdirSync(OUT, { recursive: true });
// how much flesh each finger part has on its palm side, near its start, middle and end: the rig keeps that between bone and handle
for (const s of ['L', 'R']) { const dot = (a, b) => a.reduce((t, v, k) => t + v * b[k], 0), wr = J(`wrist.${s}`), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], up = X(less(J(`finger3-1.${s}`), wr), less(J(`finger5-1.${s}`), J(`finger2-1.${s}`))).map((v) => v * (s === 'L' ? -1 : 1));
  for (const n of [2, 3, 4, 5]) for (const k of [1, 2, 3]) { const b = bones[at[`finger${n}-${k}.${s}`]], d = less(b.tail, b.head), dd = dot(d, d), flat = up.map((v, a) => v - (d[a] * dot(up, d)) / dd), l = Math.hypot(...flat), mine = bodyIds.filter((i) => (W[i][at[b.name]] ?? 0) > 0.5).map((i) => { const v = less(V[i], b.head); return [dot(v, d) / dd, dot(v, flat) / l]; });
    b.flesh = [0.2, 0.5, 0.8].map((u) => { const q = mine.filter((x) => Math.abs(x[0] - u) < 0.17).map((x) => x[1]); return +Math.min(q.length ? Math.max(...q) : 0.01, HAND.thick[n][k - 1] * [1, 1.25, 1.65][k - 1]).toFixed(4); }); } }
const foot = bodyIds.filter((i) => V[i][0] > 0 && V[i][1] < ankle);
const span = (a) => [Math.min(...foot.map((i) => V[i][a])), Math.max(...foot.map((i) => V[i][a]))].map((v) => +v.toFixed(4));
const info = { license: 'CC0 1.0, MakeHuman base mesh and rig: SOURCE.md', points: ids.length, lo, hi, parts: Object.fromEntries(Object.entries(tris).map(([n, t]) => [n, t.length])), foot: { x: span(0), z: span(2), top: +ankle.toFixed(4) }, waist, hem, wear: { ...wear, hair: { from: eye.map((v) => +v.toFixed(4)) } }, bones };
writeFileSync(join(OUT, 'body.json'), JSON.stringify(info) + '\n');
writeFileSync(join(OUT, 'body.bin'), gzipSync(pack(info, { pos, index, who, how, tone }), { level: 9 }));
console.log(JSON.stringify({ points: ids.length, triangles: index.length / 3, bones: bones.length, height: hi[1], foot: [span(0), span(2)], ankle }));

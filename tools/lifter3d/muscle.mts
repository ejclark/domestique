/**
 * Muscle for the baked body: the pack's mesh is too coarse to hold a chest edge or the line between biceps and triceps,
 * so bake.mts first makes it finer here (Catmull-Clark, only where asked) and then draws the muscles on it as strokes.
 * Everything is in the rest pose, metres, on the lifter's left; the right is its mirror.
 */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a) => mul(a, 1 / (len(a) || 1)), square = (a, n) => sub(a, mul(n, dot(a, n)));
const step = (a, b, x) => { const u = Math.min(Math.max((x - a) / (b - a), 0), 1); return u * u * (3 - 2 * u); };

/**
 * Split every face whose corners are all `fine` into four. New points go on the end of V and W. Faces next to a split
 * one take the new points in along their edge, so no crack opens. Answers the new faces.
 */
export function refine(V, W, faces, fine) {
  const split = faces.map((f) => f.every(fine)), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a), edges = new Map(), round = new Map(), P = V.map((v) => [...v]);
  const blend = (ids) => { const w: Loose = {}; for (const i of ids) for (const [b, k] of Object.entries<number>(W[i])) w[b] = (w[b] ?? 0) + k / ids.length; return w; }, mean = (ps) => mul(ps.reduce(add, [0, 0, 0]), 1 / ps.length);
  const put = (p, ids) => { V.push(p); W.push(blend(ids)); return V.length - 1; };
  const mids = faces.map((f, n) => (split[n] ? put(mean(f.map((i) => P[i])), f) : -1));
  faces.forEach((f, n) => f.forEach((a, k) => { const b = f[(k + 1) % f.length], id = key(a, b); if (!edges.has(id)) edges.set(id, { a, b, on: [] }); edges.get(id).on.push(n); for (const i of [a]) { if (!round.has(i)) round.set(i, { faces: [], edges: new Set() }); round.get(i).faces.push(n); } }));
  for (const [id, e] of edges) { round.get(e.a).edges.add(id); round.get(e.b)?.edges.add(id); }
  for (const e of edges.values()) if (e.on.some((n) => split[n])) { const all = e.on.length === 2 && e.on.every((n) => split[n]); e.mid = put(all ? mean([P[e.a], P[e.b], V[mids[e.on[0]]], V[mids[e.on[1]]]]) : mean([P[e.a], P[e.b]]), [e.a, e.b]); }
  for (const [i, r] of round) { if (!r.faces.every((n) => split[n]) || r.faces.length !== r.edges.size) continue; const n = r.faces.length, F = mean(r.faces.map((k) => V[mids[k]])), R = mean([...r.edges].map((k) => mean([P[edges.get(k).a], P[edges.get(k).b]]))); V[i] = mul(add(add(F, mul(R, 2)), mul(P[i], n - 3)), 1 / n); }
  const out = [];
  faces.forEach((f, n) => {
    const m = f.map((a, k) => edges.get(key(a, f[(k + 1) % f.length])).mid);
    if (split[n]) { f.forEach((a, k) => out.push([a, m[k], mids[n], m[(k + f.length - 1) % f.length]])); return; }
    const first = m.findIndex((x) => x !== undefined); if (first < 0) { out.push(f); return; }
    const ring = []; for (let k = 0; k < f.length; k++) { const j = (first + k) % f.length; if (k) { ring.push(f[j]); if (m[j] !== undefined) ring.push(m[j]); } } ring.push(f[first]);
    for (let k = 0; k + 1 < ring.length; k++) out.push([m[first], ring[k], ring[k + 1]]);
  });
  return out;
}

/** How far a point is from a line of points, and how far along it (0..1). */
function off(p, line) {
  let best = 9, at = 0; if (line.length === 1) return [len(sub(p, line[0])), 0.5];
  for (let k = 0; k + 1 < line.length; k++) { const d = sub(line[k + 1], line[k]), u = Math.min(Math.max(dot(sub(p, line[k]), d) / (dot(d, d) || 1), 0), 1), far = len(sub(p, add(line[k], mul(d, u)))); if (far < best) { best = far; at = (k + u) / (line.length - 1); } }
  return [best, at];
}

/**
 * Draw strokes on the skin. strokes: [{ on: 'front' | 'back' | 'arm' | 'fore' | 'thigh' | 'shin', line, w, d, ends }], w how wide and d how high
 * (minus: a groove), metres. A line's points: [x, y] seen from the front or back; on a limb [how far along 0..1, degrees round it], 0 being the
 * side the joint bends to (arm) or the front (leg), 90 the outside. plates: a flat sheet of muscle with an edge, seen from the front.
 */
export function sculpt({ V, ids, near, normal, joints, strokes, plates = [], amount = 1 }) {
  const o = (i) => (V[i][0] < 0 ? -1 : 1), flip = (p, s) => [p[0] * s, p[1], p[2]], { S, E, Wr, H, K, A } = joints;
  const limbs = { arm: [S, E, square(sub(Wr, E), unit(sub(E, S)))], fore: [E, Wr, square(sub(S, E), unit(sub(Wr, E)))], thigh: [H, K, [0, 0, 1]], shin: [K, A, [0, 0, 1]] };
  for (const L of Object.values(limbs)) { const [a, b, f] = L, d = sub(b, a); L.push(unit(d), unit(square(f, unit(d)))); L.push(unit(cross(L[3], L[4]))); if (dot(L[5], [1, 0, 0.0]) < 0) L[5] = mul(L[5], -1); }
  const left = ids.filter((i) => V[i][0] > -0.002).map((i) => V[i]);
  // a point named on the body, found on its skin
  const find = (on, [a, b, c]) => {
    if (c !== undefined) return [a, b, c];
    if (on === 'front' || on === 'back') { let best = null, far = 9; const s = on === 'front' ? 1 : -1; for (const p of left) { const e = Math.hypot(p[0] - a, p[1] - b) - (p[2] * s) * 0.04; if (e < far) { far = e; best = p; } } return [a, b, best[2]]; }
    const [p0, p1, , , f, side] = limbs[on], mid = add(p0, mul(sub(p1, p0), a)), t = (b * Math.PI) / 180, way = add(mul(f, Math.cos(t)), mul(side, Math.sin(t)));
    let r = 0; for (const p of left) { const v = sub(p, mid), h = dot(v, way), e = Math.hypot(len(square(v, way))); if (h > 0 && e < 0.022 && h < 0.13) { const k = h - e * 0.3; if (k > r) r = k; } }
    return add(mid, mul(way, r || 0.04));
  };
  const lines = strokes.map((s) => ({ ...s, pts: s.line.map((p) => find(s.on, p)) }));
  let lift = new Map(), paint = new Map();
  for (const i of ids) {
    const p = flip(V[i], o(i)), n = flip(normal[i], o(i)); let up = 0, ink = 0;
    for (const s of lines) {
      const [far, at] = off(p, s.pts); if (far > s.w * 3) continue;
      if (s.on === 'front' && n[2] < -0.3) continue; if (s.on === 'back' && n[2] > 0.3) continue;
      const taper = s.ends === false ? 1 : step(0, 0.18, at) * (1 - step(0.82, 1, at)) * 0.75 + 0.25, k = Math.exp(-((far / s.w) ** 2) * 1.4) * taper; up += s.d * k; ink += (s.ink ?? Math.sign(s.d) * Math.min(Math.abs(s.d) / 0.004, 1)) * k;
    }
    for (const s of plates) { const e = inside([p[0], p[1]], s.edge); const k = step(-s.soft, s.soft, e) * step(-0.1, 0.25, n[2]); up += s.d * k; ink += -(s.ink ?? 0) * Math.exp(-(((e + s.soft) / s.soft) ** 2)) * step(0, 0.25, n[2]); }
    lift.set(i, up * amount); paint.set(i, ink);
  }
  // a line that crosses the mesh at a slant comes out in steps: share each point's lift with its neighbours
  const gap = new Map(ids.map((i) => [i, [...near[i]].reduce((t, j) => t + len(sub(V[i], V[j])), 0) / near[i].size]));
  const share = (m, n) => new Map(ids.map((i) => { const give = 0.6 * (n > 1 ? 1 - step(0.0065, 0.0115, gap.get(i)) : 1); let t = 0, c = 0; for (const j of near[i]) if (m.has(j)) { t += m.get(j); c++; } return [i, m.get(i) * (1 - give) + (t / (c || 1)) * give]; }));
  for (let n = 0; n < 6; n++) { lift = share(lift, n); paint = share(paint, n); }
  for (const i of ids) V[i] = add(V[i], mul(normal[i], lift.get(i)));
  return paint;
}
/** How far inside a flat outline a point is (minus: outside), metres. */
function inside(p, edge) {
  let d = 9, s = -1;
  for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) { const a = edge[j], b = edge[i], e = [a[0] - b[0], a[1] - b[1]], w = [p[0] - b[0], p[1] - b[1]], u = Math.min(Math.max((w[0] * e[0] + w[1] * e[1]) / (e[0] ** 2 + e[1] ** 2), 0), 1); d = Math.min(d, Math.hypot(w[0] - e[0] * u, w[1] - e[1] * u)); if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((a[0] - b[0]) * (p[1] - b[1])) / (a[1] - b[1]) + b[0]) s = -s; }
  return s * d;
}

/** The chest as one flat plate a side: wide, square below, its outer corner running up into the arm. */
export const PLATES = [{ edge: [[0.006, 1.385], [0.07, 1.4], [0.15, 1.395], [0.235, 1.36], [0.2, 1.3], [0.168, 1.258], [0.12, 1.238], [0.06, 1.236], [0.006, 1.25]], d: 0.0038, soft: 0.009, ink: 0.5 }];

/** Every line that makes him read as a man who lifts. Our own drawing, from plain anatomy. */
export const STROKES = [
  // chest and shoulders
  { on: 'front', line: [[0, 1.4], [0, 1.33], [0, 1.25]], w: 0.009, d: -0.0045, ink: -0.5 },
  { on: 'front', line: [[0.02, 1.411], [0.07, 1.413], [0.13, 1.424], [0.185, 1.428]], w: 0.009, d: 0.004, ink: 0.5 },
  { on: 'front', line: [[0.05, 1.432], [0.09, 1.44], [0.13, 1.446]], w: 0.015, d: -0.006, ink: -0.4 },
  { on: 'front', line: [[0.05, 1.394], [0.11, 1.402], [0.155, 1.404]], w: 0.012, d: -0.0025, ink: -0.2 },
  { on: 'front', line: [[0.15, 1.408], [0.178, 1.375], [0.2, 1.335], [0.212, 1.305]], w: 0.012, d: -0.0045, ink: -0.4 },
  // belly
  { on: 'front', line: [[0, 1.235], [0, 1.16], [0, 1.08], [0, 1.048]], w: 0.01, d: -0.0045 },
  { on: 'front', line: [[0.008, 1.19], [0.035, 1.192], [0.066, 1.2]], w: 0.01, d: -0.004 },
  { on: 'front', line: [[0.008, 1.138], [0.035, 1.139], [0.07, 1.146]], w: 0.01, d: -0.004 },
  { on: 'front', line: [[0.008, 1.086], [0.035, 1.086], [0.07, 1.09]], w: 0.01, d: -0.004 },
  { on: 'front', line: [[0.06, 1.226], [0.078, 1.19], [0.083, 1.13], [0.08, 1.07], [0.074, 1.048]], w: 0.011, d: -0.0045 },
  ...[[1.165, 0.036], [1.115, 0.036], [1.062, 0.036]].map(([y, x]) => ({ on: 'front', line: [[x, y]], w: 0.026, d: 0.004, ink: 0.3, ends: false })),
  // the ribs' muscle, like fingers down the side
  { on: 'front', line: [[0.104, 1.2], [0.13, 1.212], [0.158, 1.236]], w: 0.013, d: -0.0055, ink: -0.8 },
  { on: 'front', line: [[0.108, 1.162], [0.13, 1.174], [0.154, 1.196]], w: 0.013, d: -0.0055, ink: -0.7 },
  { on: 'front', line: [[0.112, 1.128], [0.13, 1.138], [0.148, 1.156]], w: 0.012, d: -0.004, ink: -0.5 },
  { on: 'front', line: [[0.145, 1.085], [0.125, 1.062], [0.1, 1.048]], w: 0.012, d: -0.004 },
  // neck
  { on: 'front', line: [[0.016, 1.42, 0.075], [0.04, 1.475, 0.062], [0.066, 1.535, 0.035], [0.076, 1.57, 0.01]], w: 0.011, d: 0.004, ink: 0.3 },
  { on: 'front', line: [[0, 1.425], [0, 1.41]], w: 0.013, d: -0.006 },
  // back
  { on: 'back', line: [[0, 1.45], [0, 1.3], [0, 1.15], [0, 1.02]], w: 0.014, d: -0.005, ink: -0.3 },
  { on: 'back', line: [[0.075, 1.4], [0.085, 1.3], [0.06, 1.24]], w: 0.014, d: -0.004 },
  { on: 'back', line: [[0.035, 1.2], [0.04, 1.12], [0.038, 1.04]], w: 0.024, d: 0.004, ink: 0.2 },
  // shoulder cap, biceps and triceps
  { on: 'arm', line: [[0.12, 82], [0.24, 90]], w: 0.034, d: 0.004, ink: 0.2, ends: false },
  { on: 'arm', line: [[0.28, 88], [0.44, 90]], w: 0.034, d: 0.008, ink: 0.15, ends: false }, // where it ties into the arm
  { on: 'arm', line: [[0.12, 28], [0.3, 50], [0.5, 78]], w: 0.013, d: -0.01, ink: -0.75 },
  { on: 'arm', line: [[0.12, 155], [0.3, 135], [0.5, 105]], w: 0.012, d: -0.0095, ink: -0.8 },
  { on: 'arm', line: [[0.5, 80], [0.7, 72], [0.95, 62]], w: 0.011, d: -0.0072, ink: -0.7 },
  { on: 'arm', line: [[0.35, -78], [0.6, -76], [0.92, -66]], w: 0.012, d: -0.009, ink: -0.7 },
  { on: 'arm', line: [[0.42, 2], [0.62, 0], [0.76, -2]], w: 0.026, d: 0.0072, ink: 0.25, ends: false },
  { on: 'arm', line: [[0.3, 140], [0.5, 138]], w: 0.024, d: 0.0058, ink: 0.2, ends: false },
  { on: 'arm', line: [[0.35, 178], [0.55, 178], [0.72, 178]], w: 0.013, d: -0.0072, ink: -0.7 },
  // forearm
  { on: 'fore', line: [[0.02, 62], [0.2, 60], [0.42, 48]], w: 0.02, d: 0.0058, ink: 0.25, ends: false },
  { on: 'fore', line: [[0.06, 8], [0.25, 18], [0.5, 22], [0.75, 14]], w: 0.011, d: -0.0081, ink: -0.7 },
  { on: 'fore', line: [[0.08, 105], [0.3, 102], [0.6, 96]], w: 0.011, d: -0.0072, ink: -0.7 },
  { on: 'fore', line: [[0.05, 172], [0.35, 176], [0.75, 178]], w: 0.011, d: -0.0054, ink: -0.7 },
  // the thigh above the knee
  { on: 'thigh', line: [[0.8, -48], [0.9, -52]], w: 0.026, d: 0.0087, ink: 0.3, ends: false },
  { on: 'thigh', line: [[0.68, 48], [0.82, 46]], w: 0.026, d: 0.0058, ink: 0.3, ends: false },
  { on: 'thigh', line: [[0.6, -12], [0.78, -22], [0.94, -26]], w: 0.013, d: -0.0058 },
  { on: 'thigh', line: [[0.6, 18], [0.78, 22], [0.94, 26]], w: 0.013, d: -0.0058 },
  { on: 'thigh', line: [[0.55, 88], [0.75, 88], [0.95, 84]], w: 0.014, d: -0.0072 },
  { on: 'thigh', line: [[0.98, 0]], w: 0.022, d: 0.0058, ink: 0.3, ends: false },
  // shin and calf
  { on: 'shin', line: [[0.09, -30], [0.1, 0], [0.09, 32]], w: 0.012, d: -0.0058 },
  { on: 'shin', line: [[0.14, 2], [0.4, -8], [0.8, -10]], w: 0.009, d: 0.0043, ink: 0.4 },
  { on: 'shin', line: [[0.18, 28], [0.45, 24]], w: 0.018, d: 0.0043, ink: 0.1, ends: false },
  { on: 'shin', line: [[0.12, 62], [0.35, 60], [0.55, 58]], w: 0.012, d: -0.0045 },
  { on: 'shin', line: [[0.14, -58], [0.35, -52], [0.6, -48]], w: 0.012, d: -0.0065 },
  { on: 'shin', line: [[0.2, -112], [0.34, -112]], w: 0.028, d: 0.0087, ink: 0.3, ends: false },
  { on: 'shin', line: [[0.18, 120], [0.3, 120]], w: 0.028, d: 0.0058, ink: 0.3, ends: false },
  { on: 'shin', line: [[0.12, 180], [0.3, 180], [0.44, 180]], w: 0.013, d: -0.0058 },
  { on: 'shin', line: [[0.44, -80], [0.5, -120], [0.46, 180], [0.44, 130], [0.4, 90]], w: 0.014, d: -0.0058 },
];

/**
 * The film man's file, read into numbers. No three.js here, so a test can read it too. Nothing is rounded and nothing left out: each number is kept as
 * how far it is from a guess, and the guess comes from what was read just before it. A point is guessed from the triangle beside it, the way skin faces
 * from its shape, a hair's color from the one color its kind has. Good guesses leave zeros, and gzip packs those to nothing.
 * tools/lifter3d/film-man/squeeze.mts writes the file with the very guesses below, so the two can't drift apart.
 * shape.json: { v, head: which bone the hairs hang on, parts: { skin, shorts, white, iris, dome, hair } }, each { lo, step, ..., and a column's [at, rows, wide, bytes] }.
 */

/** Which way of writing it down this is. A phone may hold one of the two files from an older version: then it isn't read at all. */
export const VERSION = 2;
/** The last bytes of shape.bin say which shape.json it belongs to: two versions of him may well be as long as each other. */
export const MARK = 8;
/** How long shape.bin has to be for this shape.json without its mark, bytes. */
export const long = ({ parts }) => Math.max(...Object.values(parts).flatMap((p) => Object.values(p)).filter((c) => Array.isArray(c) && c.length === 4).map(([at, n, wide, bytes]) => at + n * wide * bytes));

/** Opens a column of the file: next(row, place, guess) gives the number there. Whole numbers up to 65535 (bytes 2, low bytes apart from high ones) or 255. */
export const reader = (b) => ([at, n, wide, bytes]) => {
  const all = n * wide; if (bytes === 1) { const out = new Uint8Array(all); return { out, next: (i, c, guess) => (out[i * wide + c] = (guess + b[at + c * n + i]) & 255) }; }
  const out = new Uint16Array(all); return { out, next(i, c, guess) { const k = at + c * n + i, z = b[k] | (b[k + all] << 8); return (out[i * wide + c] = (guess + ((z >>> 1) ^ -(z & 1))) & 65535); } };
};
/** Where a column of numbers stands in the file: its first byte, how many rows, how many numbers a row, bytes a number. */
type Column = number[];
/** How much there is of a solid part: points, triangles, corners. */
type Sizes = { n: number, t: number, w: number };
/** A column with nothing to guess from. */
const plain = (open, col) => { const { out, next } = open(col); for (let c = 0; c < col[2]; c++) for (let i = 0; i < col[1]; i++) next(i, c, 0); return out; };

/**
 * The triangles, each found over an open edge of one before it. A step says what lies there: 0 nothing, 1 a new point, 2 to 4 the point at the edge's one end, its other end or both, 5 any earlier one.
 * A point on a seam of the skin's picture has two places in the picture or more: "corners" are points with one place each. seams: where a triangle's three corners are not simply the ones beside it.
 * @returns T: corners, three a triangle; V: a corner's point; from: the edge a point was found over and the
 * point behind that; born: where in T a corner came first; over: the corner behind the edge it was found over, or -1
 */
export function walk({ n, t, w }: Sizes, steps, back, seams): { T: Uint16Array, V: Uint16Array, from: Int32Array, born: Int32Array, over: Int32Array } {
  const none = (k) => new Int32Array(k).fill(-1), T = new Uint16Array(t * 3), V = new Uint16Array(w), from = none(n * 3), born = none(w), over = none(w), older = none(w), newest = none(n), next = none(n), prev = none(n);
  const G = none(t * 9); // edges still open, as the corners at both ends and the one behind, in the triangle that has it
  let points = 0, corners = 0, at = 0, gates = 0, step = 0, far = 0;
  const corner = (v, beside, k) => {
    const same = beside >= 0 ? beside : newest[v]; let x = same;
    if (k) { x = -1; if (k > 1) for (x = newest[v]; x >= 0; x = older[x]) if (x !== same && --k === 1) break; } // 1: a new one, from 2 on: another of that point's
    if (x < 0) { x = corners++; V[x] = v; older[x] = newest[v]; newest[v] = x; born[x] = at; } return (T[at++] = x);
  };
  const edge = (a, b, o) => { G[gates * 3] = a; G[gates * 3 + 1] = b; G[gates * 3 + 2] = o; next[V[a]] = prev[V[b]] = gates++; };
  const shut = (g) => { const a = V[G[g * 3]], b = V[G[g * 3 + 1]]; G[g * 3] = -1; if (next[a] === g) next[a] = -1; if (prev[b] === g) prev[b] = -1; };
  const found = (s) => (s === 5 ? points - 1 - back[far++] : points++);
  for (let head = 0; at < T.length;) {
    const k = seams ? seams[at / 3] : 0, k1 = Math.floor(k / 6) % 6, k2 = Math.floor(k / 36);
    if (head === gates) { const v = found(steps[step++]), y = found(steps[step++]), z = found(steps[step++]), a = corner(v, -1, k % 6), b = corner(y, -1, k1), c = corner(z, -1, k2); edge(a, b, c); edge(b, c, a); edge(c, a, b); continue; }
    const g = head++, ca = G[g * 3], cb = G[g * 3 + 1], co = G[g * 3 + 2]; if (ca < 0) continue; shut(g);
    const s = steps[step++]; if (!s) continue;
    const a = V[ca], b = V[cb], right = s === 2 || s === 4 ? next[b] : -1, left = s === 3 || s === 4 ? prev[a] : -1, beside = right >= 0 ? G[right * 3 + 1] : left >= 0 ? G[left * 3] : -1;
    let v; if (beside >= 0) v = V[beside]; else { v = found(s); if (s === 1) { from[v * 3] = a; from[v * 3 + 1] = b; from[v * 3 + 2] = V[co]; } }
    const was = corners, x = corner(b, cb, k % 6), y = corner(a, ca, k1), z = corner(v, beside, k2); if (z >= was && x === cb && y === ca) over[z] = co;
    if (right >= 0) shut(right); if (left >= 0) shut(left); else edge(y, z, x); if (right < 0) edge(z, x, y);
  }
  return { T, V, from, born, over };
}

/** Everything about one solid part: its points in the order the triangles need them. open: reader(bytes), or the writer's. */
export function solid(part, open, { T, V, from, born, over }) {
  const { n, w } = part, P = open(part.P), p = P.out, N = open(part.N), Q = open(part.Q), W = open(part.W), cross = new Float64Array(n * 3), out: Loose = {};
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) { const a = from[i * 3]; P.next(i, c, a >= 0 ? p[a * 3 + c] + p[from[i * 3 + 1] * 3 + c] - p[from[i * 3 + 2] * 3 + c] : i ? p[i * 3 - 3 + c] : 32768); }
  // how it faces: the triangles round a point, a big one counting for more
  for (let t = 0; t < T.length; t += 3) {
    const a = V[T[t]] * 3, b = V[T[t + 1]] * 3, c = V[T[t + 2]] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (let j = 0; j < 3; j++) { const k = j === 0 ? a : j === 1 ? b : c; cross[k] += x; cross[k + 1] += y; cross[k + 2] += z; }
  }
  for (let i = 0; i < n; i++) { const x = cross[i * 3], y = cross[i * 3 + 1], z = cross[i * 3 + 2], l = Math.sqrt(x * x + y * y + z * z) || 1, a = from[i * 3], b = from[i * 3 + 1]; for (let c = 0; c < 3; c++) N.next(i, c, 128 + Math.round((cross[i * 3 + c] / l) * 127)); N.next(i, 3, a >= 0 ? (N.out[a * 4 + 3] + N.out[b * 4 + 3]) >> 1 : 128); }
  // which bones carry it: those that carry the edge it was found from, the strongest first, and as much as there
  const bones = new Uint8Array(8), much = new Int32Array(8), left = new Int32Array(8), has = new Int32Array(4), q4 = Q.out, w4 = W.out;
  for (let i = 0; i < n; i++) {
    let many = 0, sum = 0, rest = 255;
    if (from[i * 3] >= 0) for (let e = 0; e < 2; e++) for (let k = from[i * 3 + e] * 4, end = k + 4; k < end; k++) { if (!w4[k]) continue; let j = 0; while (j < many && bones[j] !== q4[k]) j++; if (j === many) { bones[many++] = q4[k]; much[j] = 0; } much[j] += w4[k]; }
    for (let j = 0; j < many; j++) left[j] = much[j];
    for (let k = 0; k < 4; k++) {
      let j = 0; for (let x = 1; x < many; x++) if (left[x] > left[j]) j = x;
      const q = Q.next(i, k, many && left[j] > 0 ? bones[j] : k ? q4[i * 4 + k - 1] : 0); let real = 0; while (real < many && bones[real] !== q) real++;
      has[k] = 0; if (real < many) { if (left[real] > 0) has[k] = much[real]; left[real] = 0; } sum += has[k];
    }
    for (let k = 3; k > 0; k--) rest -= W.next(i, k, Math.round((has[k] / (sum || 1)) * 255)); W.next(i, 0, rest);
  }
  const spread = ({ out: a }, wide) => { if (w === n) return a; const all = new a.constructor(w * wide); for (let i = 0; i < w; i++) for (let k = 0; k < wide; k++) all[i * wide + k] = a[V[i] * wide + k]; return all; };
  if (part.A) { const A = open(part.A); for (let i = 0; i < n; i++) A.next(i, 0, from[i * 3] >= 0 ? A.out[from[i * 3]] : 0); out.A = spread(A, 1); }
  if (part.U) { // its place in the picture: a triangle has the same shape there as on him, or nearly
    const U = open(part.U), u = U.out; let turn = 1; // which way round a piece of his skin lies in the picture
    for (let i = 0; i < w; i++) {
      const at = born[i], slot = at % 3, b = T[at - slot], a = T[at - slot + 1]; let gx = 0, gy = 0;
      if (slot === 2) {
        const pb = V[b] * 3, pa = V[a] * 3, pv = V[i] * 3, ex = p[pa] - p[pb], ey = p[pa + 1] - p[pb + 1], ez = p[pa + 2] - p[pb + 2], dx = p[pv] - p[pb], dy = p[pv + 1] - p[pb + 1], dz = p[pv + 2] - p[pb + 2], l = ex * ex + ey * ey + ez * ez || 1, x = ey * dz - ez * dy, y = ez * dx - ex * dz, z = ex * dy - ey * dx;
        const ux = u[a * 2] - u[b * 2], uy = u[a * 2 + 1] - u[b * 2 + 1], o = over[i], side = o < 0 ? 0 : ux * (u[o * 2 + 1] - u[b * 2 + 1]) - uy * (u[o * 2] - u[b * 2]); if (side) turn = side > 0 ? -1 : 1;
        const along = (ex * dx + ey * dy + ez * dz) / l, off = (turn * Math.sqrt(x * x + y * y + z * z)) / l; gx = Math.round(u[b * 2] + along * ux - off * uy); gy = Math.round(u[b * 2 + 1] + along * uy + off * ux);
      } else { const near = slot ? b : a < i ? a : i - 1; if (near >= 0) { gx = u[near * 2]; gy = u[near * 2 + 1]; } }
      U.next(i, 0, gx); U.next(i, 1, gy);
    }
    out.U = u;
  }
  return Object.assign(out, { lo: part.lo, step: part.step, I: T, P: spread(P, 3), N: spread(N, 4), Q: spread(Q, 4), W: spread(W, 4) });
}

/** Neighbours of a cell that come before it, and how much each counts. */
const BEFORE = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => [x, y, z]))).slice(0, 13).map(([x, y, z]) => [x, y, z, [0, 1, 0.4, 0.2][Math.abs(x) + Math.abs(y) + Math.abs(z)]]);
/** Which little cube of air a point is in: how much light reaches a hair from every side was worked out once a cube. */
export function cubes(p, { cube, off }): { cell: Int32Array, wide: number } { const wide = Math.ceil(65536 / cube) + 3, cell = new Int32Array(p.length / 3); for (let a = 0; a < 3; a++) for (let i = 0; i < cell.length; i++) cell[i] = cell[i] * wide + Math.floor(p[i * 3 + a] / cube - off[a]) + 2; return { cell, wide }; }

/** His hairs. Strands of a kind stand together and share their colors and how they taper; one number says how light a strand is, one how thick. */
export function hairs(part, open) {
  const { lo, step, wide, kinds, m, n } = part, V = plain(open, part.V), D = plain(open, part.D), L = new Uint8Array(m), P = open(part.P), p = P.out, C = open(part.C), R = open(part.R), from = new Int32Array(m);
  { let k = 0, i = 0; for (const kind of kinds) for (let s = 0; s < kind.many; s++, k++) { L[k] = kind.long; from[k] = i; for (let q = 0; q < kind.long; q++, i++) { for (let a = 0; a < 3; a++) C.next(i, a, Math.round(V[k * 2] * kind.tone[q * 3 + a])); R.next(i, 0, Math.round(V[k * 2 + 1] * kind.taper[q])); } } }
  for (let a = 0; a < 3; a++) for (let k = 0; k < m; k++) for (let q = 0; q < L[k]; q++) {
    const i = (from[k] + q) * 3 + a, was = k ? from[k - 1] * 3 + a : 0; // the hair before is near and lies the same way; from its third point on a hair bends on as it did
    P.next(from[k] + q, a, q === 0 ? (k ? p[was] : 32768) : q === 1 ? p[i - 3] + (k ? p[was + 3] - p[was] : 0) : 2 * p[i - 3] - p[i - 6] + (q > 2 ? (p[i - 3] - 2 * p[i - 6] + p[i - 9]) >> 1 : 0));
  }
  const { cell, wide: side } = cubes(p, part), slot = new Int32Array(side ** 3), light = open(part.B), lit = light.out, S = open(part.S), away = BEFORE.map(([x, y, z]) => (x * side + y) * side + z), counts = BEFORE.map((x) => x[3]), g = [0, 0, 0, 0]; let c = 0;
  for (let i = 0; i < n; i++) slot[cell[i]] = 1;
  for (let x = 0; x < slot.length; x++) if (slot[x]) {
    let all = 0; g[0] = g[1] = g[2] = g[3] = 0;
    for (let j = 0; j < 13; j++) { const s = slot[x + away[j]] * 4 - 4, w = counts[j]; if (s < 0) continue; all += w; for (let k = 0; k < 4; k++) g[k] += w * lit[s + k]; }
    for (let k = 0; k < 4; k++) light.next(c, k, all ? Math.round(g[k] / all) : 128); slot[x] = ++c;
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) S.next(i, k, lit[(slot[cell[i]] - 1) * 4 + k]); // a point on the edge of a cube may belong to the next one
  return { lo, step, wide, P: p, R: R.out, S: S.out, L, C: C.out, D };
}

/** The whole file as numbers. rest: lets the page breathe between two parts. @returns a solid part: I its triangles, and P, N, Q, W, A, U for each point; the hairs: P, R, S, C for each point, L and D for each strand */
export async function unfold({ v, id, head, parts }, b: Uint8Array, rest: (() => Promise<unknown>)|null = null): Promise<{ head: number, parts: Loose }> {
  const end = long({ parts }); if (v !== VERSION || b.length !== end + MARK || Array.from(b.subarray(end), (x) => x.toString(16).padStart(2, '0')).join('') !== id) throw new Error('two versions of him');
  const open = reader(b), out: Loose = {};
  for (const [k, p] of Object.entries<Sizes & { kinds?: object[], I: Column, J: Column, K?: Column }>(parts)) { if (p.kinds) out[k] = hairs(p, open); else { const path = walk(p, plain(open, p.I), plain(open, p.J), p.K && plain(open, p.K)); await rest?.(); out[k] = solid(p, open, path); } await rest?.(); }
  return { head, parts: out };
}

/** Where the points of a part stand, metres. */
export function points({ lo, step, P }) { const out = new Float32Array(P.length); for (let i = 0; i < P.length; i++) out[i] = lo[i % 3] + P[i] * step; return out; }
/** The way his skin faces, as three numbers from -1 to 1, and a fourth: how thick hair grows there. */
export const facing = ({ N }: {N: Uint8Array}) => Int8Array.from(N, (v) => v - 128);

/**
 * The hairs as flat ribbons, one quad between two points, two corners a point. share: how many of the strands, 0..1, taken evenly from all over him.
 * @returns T: the hair's direction and, fourth, the strand's own lot; R: half its width, minus on one side; C: color; S: how much light reaches it from every side
 */
export function ribbons(hair, share = 1): { P: Float32Array, T: Int8Array, R: Float32Array, C: Uint8Array, S: Int8Array, I: Uint32Array } {
  const p = points(hair), { R: r, S: s, L: far, C: c, D: lot, wide } = hair, taken = []; let n = 0, t = 0, o = 0;
  for (let k = 0, at = 0; k < far.length; at += far[k++]) if (Math.floor((k + 1) * share) > Math.floor(k * share)) { taken.push([k, at]); n += far[k]; } // near ones stand side by side in the file, so one in every so many is an even share
  const P = new Float32Array(n * 6), T = new Int8Array(n * 8), R = new Float32Array(n * 2), C = new Uint8Array(n * 8), S = new Int8Array(n * 8), I = new Uint32Array((n - taken.length) * 6);
  for (const [k, at] of taken) for (let j = 0; j < far[k]; j++, o++) {
    const i = at + j, a = (j ? i - 1 : i) * 3, z = (j < far[k] - 1 ? i + 1 : i) * 3, dx = p[z] - p[a], dy = p[z + 1] - p[a + 1], dz = p[z + 2] - p[a + 2], len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    for (let e = 0; e < 2; e++) {
      const to = o * 2 + e; for (let x = 0; x < 3; x++) { P[to * 3 + x] = p[i * 3 + x]; T[to * 4 + x] = Math.round(((x === 0 ? dx : x === 1 ? dy : dz) / len) * 127); C[to * 4 + x] = c[i * 3 + x]; }
      T[to * 4 + 3] = lot[k]; C[to * 4 + 3] = 255; R[to] = (e ? 1 : -1) * r[i] * wide; for (let x = 0; x < 4; x++) S[to * 4 + x] = s[i * 4 + x] - 128;
    }
    if (j < far[k] - 1) { const q = o * 2; I[t++] = q; I[t++] = q + 1; I[t++] = q + 2; I[t++] = q + 2; I[t++] = q + 1; I[t++] = q + 3; }
  }
  return { P, T, R, C, S, I };
}

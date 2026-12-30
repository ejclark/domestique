/**
 * The film man's file, read into numbers. No three.js here, so a test can read it too. Every column is kept as its step from the one before, low
 * bytes apart from high ones, and the whole is squeezed with gzip. tools/lifter3d/film-man/README.md says how the file is made.
 * man.json: { head: which bone the hairs hang on, parts: { skin, shorts, white, iris, dome, hair } }, each { lo, step, and a column's [at, rows, wide, bytes] }.
 */

/** A column of whole numbers up to 65535 (bytes 2) or 255 (bytes 1), side by side as a graphics card wants them. */
export function column(b, [at, n, wide, bytes]) {
  const out = bytes === 2 ? new Uint16Array(n * wide) : new Uint8Array(n * wide), all = n * wide;
  for (let c = 0; c < wide; c++) for (let i = 0, v = 0, k = at + c * n; i < n; i++, k++) {
    if (bytes === 1) v = (v + b[k]) & 255; else { const z = b[k] | (b[k + all] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; }
    out[i * wide + c] = v;
  }
  return out;
}
/** How long man.bin has to be for this man.json, bytes: a phone may still hold one of the two from an older version. */
export const long = ({ parts }) => Math.max(...Object.values(parts).flatMap((p) => Object.values(p)).filter((c) => Array.isArray(c) && c.length === 4).map(([at, n, wide, bytes]) => at + n * wide * bytes));
/** Where the points of a part stand, metres. */
export function points(b, { lo, step, P }) { const q = column(b, P), out = new Float32Array(q.length); for (let i = 0; i < q.length; i++) out[i] = lo[i % 3] + q[i] * step; return out; }
/** The way his skin faces, as three numbers from -1 to 1, and a fourth: how thick hair grows there. */
export const facing = (b, part) => Int8Array.from(column(b, part.N), (v) => v - 128);

/**
 * The hairs as flat ribbons, one quad between two points, two corners a point. share: how many of the strands, 0..1 (they come in no order, so any share is an even one).
 * @returns {{ P: Float32Array, T: Int8Array, R: Float32Array, C: Uint8Array, S: Int8Array, I: Uint32Array }} T: the hair's direction and, fourth, the strand's own lot; R: half its width, minus on one side; C: color; S: how much light reaches it from every side
 */
export function ribbons(b, hair, share = 1) {
  const p = points(b, hair), r = column(b, hair.R), s = column(b, hair.S), long = column(b, hair.L), c = column(b, hair.C), lot = column(b, hair.D);
  const strands = Math.floor(long.length * share); let n = 0; for (let k = 0; k < strands; k++) n += long[k];
  const P = new Float32Array(n * 6), T = new Int8Array(n * 8), R = new Float32Array(n * 2), C = new Uint8Array(n * 8), S = new Int8Array(n * 8), I = new Uint32Array((n - strands) * 6); let i = 0, t = 0;
  for (let k = 0; k < strands; k++) for (let j = 0; j < long[k]; j++, i++) {
    const a = j ? i - 1 : i, z = j < long[k] - 1 ? i + 1 : i, d = [0, 1, 2].map((x) => p[z * 3 + x] - p[a * 3 + x]), len = Math.hypot(...d) || 1;
    for (const e of [0, 1]) {
      const at = i * 2 + e; for (let x = 0; x < 3; x++) { P[at * 3 + x] = p[i * 3 + x]; T[at * 4 + x] = Math.round((d[x] / len) * 127); C[at * 4 + x] = c[i * 3 + x]; }
      T[at * 4 + 3] = lot[k]; C[at * 4 + 3] = 255; R[at] = (e ? 1 : -1) * r[i] * hair.wide; for (let x = 0; x < 4; x++) S[at * 4 + x] = s[i * 4 + x] - 128;
    }
    if (j < long[k] - 1) { const q = i * 2; I.set([q, q + 1, q + 2, q + 2, q + 1, q + 3], t); t += 6; }
  }
  return { P, T, R, C, S, I };
}

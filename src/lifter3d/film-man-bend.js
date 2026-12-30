/**
 * What the film man needs at a joint that his file leaves out. At rest a straight leg is almost flat, so the script that slimmed him down left few
 * points there: bent, his knee had corners. And his shorts hang loose, which is right on a man who stands: with the hip bent the cloth stood off his
 * thigh like a pipe, and tore where the muscle rose through it (Dec 29, leg extension). Both are mended here, as he is put together, so his file
 * stays as light as it is. Pure numbers, no three.js: test/strength/lifter3d-bend.test.js reads them as the card does.
 */

/** Metres. most: the longest edge his skin keeps where it bends, and still where it doesn't; bends: how much of the bones' hold may change along an edge, times its length; neck: how high that goes; shorts: from, to, where they cover him; round: how far a new point goes out to the curve its two ends stand on. */
export const FINE = { most: 0.015, still: 0.04, bends: 0.0035, neck: 1.44, shorts: [0.73, 1], round: 0.75 };
/** The cloth that lies down. over: how far over his skin, metres, in the fold of his hip and on his leg; leg: the height at rest where the one becomes the other; waist: from, to, over which height at rest it stays as it is worn; seat: the same behind him, where it is tight already and the tank hangs over it. */
export const LIE = { over: [0.002, 0.007], leg: [0.88, 0.76], waist: [1.02, 0.96], seat: [0.76, 0.85] };
const glide = (a, b, v) => { const t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
/** How much a point of the shorts lies down, 0..1. The card does the same sum (lieCode). may: from lain(); drape: his thigh's on that side (effort.js drapes); y: its height at rest. */
export const lie = (may, drape, y) => may * drape * glide(...LIE.waist, y);
/** How far over his skin it lies there, metres; and the card's twin. */
export const over = (y) => LIE.over[0] + (LIE.over[1] - LIE.over[0]) * glide(...LIE.leg, y);
export const overCode = `mix(${LIE.over[1].toFixed(4)}, ${LIE.over[0].toFixed(4)}, smoothstep(${LIE.leg[1].toFixed(2)}, ${LIE.leg[0].toFixed(2)}, position.y))`;
export const lieCode = `float lie = mayLie * (position.x > 0.0 ? drape.x : drape.y) * (1.0 - smoothstep(${LIE.waist[1].toFixed(2)}, ${LIE.waist[0].toFixed(2)}, position.y));`;

/** The sums below in one go, or in pieces, so a phone's page answers between two of them. */
const whole = (sums) => { for (;;) { const { done, value } = sums.next(); if (done) return value; } };
async function pieces(sums, rest, ms = 12) { for (let from = performance.now(); ;) { const { done, value } = sums.next(); if (done) return value; if (performance.now() - from > ms) { await rest(); from = performance.now(); } } }
/** His skin made finer and his shorts laid on it, while the page goes on. rest(): lets it. @returns {Promise<{ skin: object, laid: object }>} */
export async function fitted(skin, cloth, body, rest) { const fine = await pieces(fining(skin, body), rest); await rest(); return { skin: fine, laid: await pieces(laying(cloth, fine), rest) }; }

/** Points in boxes, to find the ones near a place without asking all. */
function boxes(pos, size, keep = () => true) {
  const all = new Map(), at = (v) => Math.floor(v / size), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512;
  for (let i = 0; i < pos.length / 3; i++) if (keep(i)) { const k = key(at(pos[i * 3]), at(pos[i * 3 + 1]), at(pos[i * 3 + 2])), l = all.get(k); if (l) l.push(i); else all.set(k, [i]); }
  /** Every point within `far` boxes of a place. */
  return (x, y, z, each, far = 1) => { for (let a = -far; a <= far; a++) for (let b = -far; b <= far; b++) for (let c = -far; c <= far; c++) { const l = all.get(key(at(x) + a, at(y) + b, at(z) + c)); if (l) for (const i of l) each(i, (pos[i * 3] - x) ** 2 + (pos[i * 3 + 1] - y) ** 2 + (pos[i * 3 + 2] - z) ** 2); } };
}

/** The bones' hold on a place, from a few points that have one: four bones a point, 255 in all. list: [point, how much it counts]. */
function holds(list, who, how, out, at) {
  const sum = new Map(); for (const [i, much] of list) for (let k = 0; k < 4; k++) { const w = how[i * 4 + k]; if (w) sum.set(who[i * 4 + k], (sum.get(who[i * 4 + k]) ?? 0) + w * much); }
  for (let k = 0; k < 4; k++) out.how[at * 4 + k] = 0; const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4).filter(([, w]) => w > 0), all = top.reduce((a, [, w]) => a + w, 0) || 1; let left = 255;
  top.forEach(([b, w], k) => { const v = k === top.length - 1 ? left : Math.min(left, Math.round((w / all) * 255)); out.who[at * 4 + k] = b; out.how[at * 4 + k] = v; left -= v; });
}

/**
 * His skin with more points where edges are long. Every edge is cut the same way from both its sides, seams of the picture too, so no gap opens.
 * @param {{ P: Float32Array, N: Int8Array, Q: ArrayLike<number>, W: ArrayLike<number>, U: ArrayLike<number>, A: ArrayLike<number>, I: ArrayLike<number> }} skin points, facing (and hair), bones, their hold, place on the picture, nearest point of the app's body, triangles
 * @param {{ pos: Float32Array, who: Uint8Array, how: Uint8Array }} body the app's own, finer body: how the bones hold a new point is read there
 */
export const finer = (skin, body, how) => whole(fining(skin, body, how));
function* fining(skin, body, { most, still, bends, neck, shorts, round } = FINE) {
  // room for twice the points: a list that grows by itself costs a phone more than all the sums
  const n0 = skin.P.length / 3, room = n0 * 2, take = (T, from, wide) => { const t = new T(room * wide); t.set(from); return t; };
  const P = take(Float32Array, skin.P, 3), N = take(Int8Array, skin.N, 4), Q = take(Uint8Array, skin.Q, 4), W = take(Uint8Array, skin.W, 4), U = take(Uint16Array, skin.U, 2), A = take(Uint16Array, skin.A, 1), same = new Uint32Array(room); let I = skin.I, n = n0;
  const ids = new Map(); for (let i = 0; i < n0; i++) { if (P[i * 3 + 1] > neck + 0.1) { same[i] = i; continue; } let k = 0; for (let x = 0; x < 3; x++) k = k * 200000 + Math.round((P[i * 3 + x] + 1) * 50000); const j = ids.get(k); if (j === undefined) ids.set(k, i); same[i] = j ?? i; }
  const near = boxes(body.pos, 0.012, (i) => body.pos[i * 3 + 1] < neck + 0.05), twin = new Map(), cut = new Map(), long2 = most * most;
  const len2 = (a, c) => (P[a * 3] - P[c * 3]) ** 2 + (P[a * 3 + 1] - P[c * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[c * 3 + 2]) ** 2;
  /** How much of the bones' hold is another one at the other end, 0..2. */
  const turns = (a, c) => { let d = 0; for (let k = 0; k < 4; k++) { const w = W[a * 4 + k], v = W[c * 4 + k]; let o = 0, u = 0; for (let j = 0; j < 4; j++) { if (Q[c * 4 + j] === Q[a * 4 + k]) o += W[c * 4 + j]; if (Q[a * 4 + j] === Q[c * 4 + k]) u += W[a * 4 + j]; } if (w) d += Math.abs(w - o); if (v && !u) d += v; } return d / 255; };
  const under = (a) => P[a * 3 + 1] > shorts[0] && P[a * 3 + 1] < shorts[1] && Math.abs(P[a * 3]) < 0.26;
  const isLong = (x, y) => { const a = same[x], c = same[y], d = len2(a, c); if (d <= long2 || (P[a * 3 + 1] > neck && P[c * 3 + 1] > neck) || (under(a) && under(c))) return false; return d > still * still || turns(a, c) * Math.sqrt(d) > bends; };
  const put = { who: Q, how: W }, p = [0, 0, 0];
  const middle = (a, c) => {
    const k = a < c ? a * 1048576 + c : c * 1048576 + a, had = cut.get(k); if (had !== undefined) return had; if (n === room) throw new Error('more points than there is room for');
    const i = n++, s = Math.min(same[a], same[c]), t = Math.max(same[a], same[c]), pair = s * 1048576 + t, j = twin.get(pair); cut.set(k, i);
    for (let x = 0; x < 2; x++) U[i * 2 + x] = (U[a * 2 + x] + U[c * 2 + x]) / 2;
    if (j !== undefined) { same[i] = j; A[i] = A[j]; for (let x = 0; x < 3; x++) P[i * 3 + x] = P[j * 3 + x]; for (let x = 0; x < 4; x++) { N[i * 4 + x] = N[j * 4 + x]; Q[i * 4 + x] = Q[j * 4 + x]; W[i * 4 + x] = W[j * 4 + x]; } return i; }
    twin.set(pair, i); same[i] = i;
    // out to the curve: the middle, dropped on the plane each end stands on, and the mean of the two
    for (let x = 0; x < 3; x++) p[x] = (P[s * 3 + x] + P[t * 3 + x]) / 2; let fl = 0;
    const [ls, lt] = [s, t].map((e) => (N[e * 4] ** 2 + N[e * 4 + 1] ** 2 + N[e * 4 + 2] ** 2) || 1); let os = 0, ot = 0; for (let x = 0; x < 3; x++) { os += (p[x] - P[s * 3 + x]) * N[s * 4 + x]; ot += (p[x] - P[t * 3 + x]) * N[t * 4 + x]; }
    for (let x = 0; x < 3; x++) { P[i * 3 + x] = p[x] - ((os / ls) * N[s * 4 + x] + (ot / lt) * N[t * 4 + x]) * 0.5 * round; fl += (N[s * 4 + x] + N[t * 4 + x]) ** 2; }
    fl = Math.sqrt(fl) || 1; for (let x = 0; x < 3; x++) N[i * 4 + x] = Math.round(((N[s * 4 + x] + N[t * 4 + x]) / fl) * 127); N[i * 4 + 3] = (N[s * 4 + 3] + N[t * 4 + 3]) / 2;
    const some = []; for (let far = 1; far < 4 && some.length < 4; far++) { some.length = 0; near(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], (q, d) => { some.push([q, d]); }, far); }
    const best = some.length ? some.sort((x, y) => x[1] - y[1]).slice(0, 4).map(([q, d]) => [q, 1 / (d + 1e-6)]) : [[A[s], 1]]; A[i] = best[0][0]; holds(best, body.who, body.how, put, i); return i;
  };
  for (let pass = 0; pass < 5; pass++) {
    const out = []; let any = false;
    for (let t = 0; t < I.length; t += 3) {
      if (t % 1536 === 0) yield;
      const v = [I[t], I[t + 1], I[t + 2]], c = [0, 1, 2].map((k) => isLong(v[k], v[(k + 1) % 3])), many = c[0] + c[1] + c[2];
      if (!many) { out.push(...v); continue; } any = true; const m = c.map((yes, k) => (yes ? middle(v[k], v[(k + 1) % 3]) : -1));
      if (many === 3) out.push(v[0], m[0], m[2], m[0], v[1], m[1], m[2], m[1], v[2], m[0], m[1], m[2]);
      else if (many === 1) { const k = c.indexOf(true), [a, b, d] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]]; out.push(a, m[k], d, m[k], b, d); }
      else { const k = c.indexOf(false), [a, b, d] = [v[k], v[(k + 1) % 3], v[(k + 2) % 3]], bd = m[(k + 1) % 3], da = m[(k + 2) % 3]; if (len2(a, bd) < len2(b, da)) out.push(a, b, bd, a, bd, da, da, bd, d); else out.push(a, b, da, b, bd, da, da, bd, d); }
    }
    I = out; if (!any) break;
  }
  return { P: P.slice(0, n * 3), N: N.slice(0, n * 4), Q: Q.slice(0, n * 4), W: W.slice(0, n * 4), U: U.slice(0, n * 2), A: A.slice(0, n), I: Uint32Array.from(I) };
}

/**
 * For every point of the shorts the place on his skin it lies down on, and which way the skin faces there: the mean of the skin near it, so the cloth
 * stays smooth. lies: how much it may lie down, 0..1: wholly round the leg, not at all in the middle between them.
 * Q, W: the bones hold the cloth as they hold the skin under it, or it would sink into the fold of the hip; between the legs it keeps its own hold.
 * @param {{ P: Float32Array, Q: Uint8Array, W: Uint8Array }} cloth @param {{ P: Float32Array, N: Int8Array, Q: Uint8Array, W: Uint8Array }} skin
 * @returns {{ at: Float32Array, out: Float32Array, lies: Float32Array, Q: Uint8Array, W: Uint8Array }}
 */
export const lain = (cloth, skin) => whole(laying(cloth, skin));
function* laying({ P: cloth, Q: whose, W: much }, { P, N, Q, W }) {
  const n = cloth.length / 3, held = { who: whose.slice(), how: much.slice() }, both = { who: new Uint8Array(12), how: new Uint8Array(12) }, at = new Float32Array(n * 3), out = new Float32Array(n * 3), lies = new Float32Array(n), near = boxes(P, 0.03, (i) => P[i * 3 + 1] > 0.58 && P[i * 3 + 1] < 1.1 && Math.abs(P[i * 3]) < 0.28);
  for (let i = 0; i < n; i++) {
    if (i % 128 === 0) yield;
    const [x, y, z] = [cloth[i * 3], cloth[i * 3 + 1], cloth[i * 3 + 2]], some = []; let least = Infinity;
    for (let far = 1; far < 4 && !(least < (far * 0.03) ** 2); far++) { some.length = 0; near(x, y, z, (j, d) => { if (P[j * 3] * x < 0 && Math.abs(P[j * 3]) > 0.004) return; some.push([j, d]); least = Math.min(least, d); }, far); }
    const wide = 0.012, r = Math.sqrt(least); let all = 0, o = [0, 0, 0], q = [0, 0, 0];
    for (const [j, d] of some) { const g = Math.exp(-(((Math.sqrt(d) - r) / wide) ** 2) * 2); if (g < 0.01) continue; all += g; for (let k = 0; k < 3; k++) { q[k] += P[j * 3 + k] * g; o[k] += N[j * 4 + k] * g; } }
    const seat = glide(...LIE.seat, y) * glide(0.01, -0.05, z), own = Math.max(1 - glide(0.015, 0.06, Math.abs(x)), seat), hold = some.map(([j, d]) => [j, Math.exp(-(((Math.sqrt(d) - r) / wide) ** 2) * 2)]).filter(([, g]) => g >= 0.01);
    holds(hold, Q, W, both, 0); for (let k = 0; k < 4; k++) { both.who[4 + k] = whose[i * 4 + k]; both.how[4 + k] = much[i * 4 + k]; } holds([[0, 1 - own], [1, own]], both.who, both.how, held, i);
    q = q.map((v) => v / all); const l = Math.hypot(...o) || 1; o = o.map((v) => v / l);
    // the mean of points on a round leg lies inside it: out again to the plane of the nearest ones
    let skin = 0; for (const [j, d] of some) { const g = Math.exp(-(((Math.sqrt(d) - r) / wide) ** 2) * 2); if (g >= 0.01) skin = Math.max(skin, (P[j * 3] - q[0]) * o[0] + (P[j * 3 + 1] - q[1]) * o[1] + (P[j * 3 + 2] - q[2]) * o[2]); }
    // straight in from the cloth itself, so folds do not slide along the leg
    const off = (x - q[0]) * o[0] + (y - q[1]) * o[1] + (z - q[2]) * o[2] - skin; at[i * 3] = x - o[0] * off; at[i * 3 + 1] = y - o[1] * off; at[i * 3 + 2] = z - o[2] * off;
    out.set(o, i * 3); lies[i] = glide(0, 0.04, Math.abs(x)) * (1 - seat);
  }
  return { at, out, lies, Q: held.who, W: held.how };
}

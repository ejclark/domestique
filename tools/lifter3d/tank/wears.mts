/**
 * How the shirt sits on him, measured in every lift: is each strap one unbroken band, does cloth sink into him, does it stand off him? Numbers only, no picture, so the release
 * check can ask it (test/strength/lifter3d-tank.test.ts) and so can the film man's build. Made after the overhead press buried a strap in the shoulder (Dec 29).
 *
 *   node tools/lifter3d/tank/wears.mts [--skin] [--json] [lift ...]     a line a lift, narrowest strap first; --skin: with the skin's own shares, as it was before Dec 29
 */
import { body } from '../measure.mts';
import { layers, shares } from '../../../src/lifter3d/tank-file.ts';
import { perform } from '../../../src/lifter3d/lifts/move.ts';
import { loadLifts } from '../../../src/lifter3d/lifts/index.ts';
import { MOVED } from '../../../src/strength/in3d.ts';

/** What may be: how much of itself a strap keeps in each 2 cm of its length (a strap that sinks into the shoulder shrinks to half); how deep cloth may lie under skin, metres (the card draws it over skin that far, tank.ts OVER); how far it may stand off (a strap spans the hollow between neck and shoulder when the arm comes forward, as a real one does). */
export const MAY = { strap: [0.8, 1.25], sinks: 0.040, off: 0.050 };
const { pos, info, tank: { off, edge } } = body, name = info.bones.map((b) => b.name), skinIndex = body.index.slice(0, info.parts.skin), { cloth } = layers(skinIndex, edge, pos);
const ARM = name.map((n) => /^(upperarm|elbow|lowerarm|wrist|finger)/.test(n)), arms = (i) => [0, 1, 2, 3].reduce((s, k) => s + (ARM[body.who[i * 4 + k]] ? body.how[i * 4 + k] / 255 : 0), 0);
const high = (i) => pos[i * 3 + 1] > 1.18, worn = (t) => [0, 1, 2].every((k) => edge[cloth[t + k]] > 0 && high(cloth[t + k]));
const tris = Array.from({ length: cloth.length / 3 }, (_, t) => t * 3).filter(worn), points = [...new Set(tris.flatMap((t) => [cloth[t], cloth[t + 1], cloth[t + 2]]))];
/** All the skin round there; and his trunk's own, not the arm that may lie against it: only that can bury the cloth. */
const round = [...new Set(skinIndex)].filter((i) => pos[i * 3 + 1] > 1.12 && Math.abs(pos[i * 3]) < 0.32), trunk = new Uint8Array(edge.length); for (const i of round) trunk[i] = edge[i] > -0.06 && arms(i) < 0.4 ? 1 : 0;
/** Each strap in slices 2 cm long, front and back, left and right, up to where it lies on the shoulder's top. */
const slices = (() => { const by = new Map(); for (const t of tris) { const m = [0, 1, 2].map((k) => (pos[cloth[t] * 3 + k] + pos[cloth[t + 1] * 3 + k] + pos[cloth[t + 2] * 3 + k]) / 3); if (m[1] < 1.34 || Math.abs(m[0]) < 0.05) continue; const key = `${m[0] > 0 ? 'L' : 'R'}${m[2] > 0 ? 'front' : 'back'}${Math.floor(m[1] / 0.02)}`; by.set(key, [...(by.get(key) ?? []), t]); } return [...by].filter(([, l]) => l.length > 5); })();
const area = (P, t) => { const [a, b, c] = [cloth[t] * 3, cloth[t + 1] * 3, cloth[t + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]); return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; };
const restC = Float32Array.from(pos, (v, i) => v + off[i]);
const sum = (P, l) => l.reduce((s, t) => s + area(P, t), 0), whole = slices.map(([, l]) => sum(restC, l));

const matrices = (solved) => solved.bones.map(({ p, q: [x, y, z, w] }, i) => { const h = info.bones[i].head, r = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], o = [0, 1, 2].map((k) => p[k] - (r[k * 3] * h[0] + r[k * 3 + 1] * h[1] + r[k * 3 + 2] * h[2])); return [r[0], r[1], r[2], o[0], r[3], r[4], r[5], o[1], r[6], r[7], r[8], o[2]]; });
/** Where these points stand in a pose, lifted off by `lift`, carried by these shares. */
function stand(list, M, { who, how }, lift = null) {
  const out = new Float32Array(edge.length * 3), m = new Float64Array(12);
  for (const i of list) { m.fill(0); for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (w) { const b = M[who[i * 4 + k]]; for (let j = 0; j < 12; j++) m[j] += b[j] * w; } } const x = pos[i * 3] + (lift ? lift[i * 3] : 0), y = pos[i * 3 + 1] + (lift ? lift[i * 3 + 1] : 0), z = pos[i * 3 + 2] + (lift ? lift[i * 3 + 2] : 0); for (let k = 0; k < 3; k++) out[i * 3 + k] = m[k * 4] * x + m[k * 4 + 1] * y + m[k * 4 + 2] * z + m[k * 4 + 3]; }
  return out;
}
/** How much is left of the strap where it is narrowest and widest, and at the moments asked for how deep and how far off, metres. */
function sits(solved, cut, near) {
  const M = matrices(solved), C = stand(points, M, cut, off), kept = slices.map(([, l], i) => sum(C, l) / whole[i]), least = Math.min(...kept), most = Math.max(...kept), N = new Float32Array(C.length);
  if (!near) return { least, most, sinks: 0, off: 0 };
  for (const t of tris) { const [a, b, c] = [cloth[t] * 3, cloth[t + 1] * 3, cloth[t + 2] * 3], u = [0, 1, 2].map((k) => C[b + k] - C[a + k]), v = [0, 1, 2].map((k) => C[c + k] - C[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const p of [a, b, c]) for (let k = 0; k < 3; k++) N[p + k] += n[k]; }
  // the skin nearest to each point of cloth: found in a grid of 5 cm boxes, so farther off than that counts as 6 cm
  const S = stand(round, M, body), box = 0.05, grid = new Map(), key = (x, y, z) => (Math.floor(x / box) + 500) * 1e6 + (Math.floor(y / box) + 500) * 1e3 + Math.floor(z / box) + 500;
  for (const i of round) { const k = key(S[i * 3], S[i * 3 + 1], S[i * 3 + 2]); grid.get(k)?.push(i) ?? grid.set(k, [i]); }
  let sinks = 0, far = 0;
  for (let n1 = 0; n1 < points.length; n1 += 2) { const i = points[n1];
    const [x, y, z] = [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]], l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1, n = [N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l]; let best = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) for (const j of grid.get(key(x + a * box, y + b * box, z + c * box)) ?? []) {
      const d = [S[j * 3] - x, S[j * 3 + 1] - y, S[j * 3 + 2] - z], up = d[0] * n[0] + d[1] * n[1] + d[2] * n[2], all = Math.hypot(...d); best = Math.min(best, all); if (trunk[j] && up > sinks && Math.hypot(d[0] - up * n[0], d[1] - up * n[1], d[2] - up * n[2]) < 0.006) sinks = up;
    }
    far = Math.max(far, Math.min(best, 0.06));
  }
  return { least, most, sinks, off: far };
}
/**
 * Every lift, the worst moment of each measure. own: false with the skin's own shares, as the shirt was before; near: every how many moments depth is looked at too (it takes the longest).
 * */
export async function wears({ ids = MOVED, own = true, moments = 13, near = 6 }: { ids?: any; own?: boolean; moments?: number; near?: number } = {}): Promise<{ id: string, least: number, most: number, sinks: number, off: number, ok: boolean }[]> {
  const lifts = await loadLifts(ids), cut = own ? shares(body, cloth) : body;
  return ids.map((id) => {
    const show = perform(lifts[id], body), all = Array.from({ length: moments }, (_, m) => sits(show.by(m / (moments - 1), 0.3), cut, m % near === 0)), top = (k) => Math.max(...all.map((x) => x[k])), x = { id, least: Math.min(...all.map((a) => a.least)), most: top('most'), sinks: top('sinks'), off: top('off') };
    return { ...x, ok: x.least >= MAY.strap[0] && x.most <= MAY.strap[1] && x.sinks <= MAY.sinks && x.off <= MAY.off };
  });
}
if (process.argv[1]?.endsWith('tank/wears.mts')) {
  const ask = process.argv.slice(2), ids = ask.filter((a) => !a.startsWith('-')), all = await wears({ ...(ids.length && { ids }), own: !ask.includes('--skin') }), bad = all.filter((x) => !x.ok), mm = (v) => `${Math.round(v * 1000)} mm`;
  if (ask.includes('--json')) console.log(JSON.stringify(all)); else for (const x of all.sort((a, b) => a.least - b.least)) console.log(`${x.ok ? 'pass' : 'FAIL'} ${x.id}: straps keep ${Math.round(x.least * 100)} to ${Math.round(x.most * 100)}%, under the skin ${mm(x.sinks)}, off it ${mm(x.off)}`);
  if (!ask.includes('--json')) console.log(`${all.length - bad.length} of ${all.length} lifts pass`); process.exitCode = bad.length ? 1 : 0;
}

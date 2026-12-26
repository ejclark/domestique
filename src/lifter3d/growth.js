/**
 * How he grows as someone trains: 0 is day one, the same man lean and new to lifting; 1 is about three months of steady lifting, the body
 * as body.bin has it. Numbers only, no three.js. Day one is the baked body with each muscle a little thinner, so joints, clothes and face
 * stay where they are at every value.
 * How much is honest: muscle thickness after 12 weeks in people new to lifting went up 12 to 21% in men's upper bodies and 7 to 9% in their
 * legs (Abe and others 2000, doi 10.1007/s004210050027). THICK is how thick our own body's muscle is there, an estimate, so the most that
 * may come off is THICK times the top of that range.
 */
import { NAMES, PARTS, SHEET, FLANK, paintParts, parts } from './muscles.js';

/** Metres of muscle under the skin at the thickest place, our estimate for this body, and the share three months can add. */
export const THICK = { chest: 0.034, delt: 0.034, biceps: 0.036, brachialis: 0.02, triceps: 0.042, brachioradialis: 0.022, grip: 0.018, lats: 0.03, cuff: 0.018, traps: 0.024, erectors: 0.034, abs: 0.014, obliques: 0.016, glute: 0.05, quad: 0.058, adductors: 0.05, ham: 0.055, calf: 0.06 };
export const GAIN = { upper: 0.21, legs: 0.09 };
const LEGS = /^(glute|quad|adductors|ham|calf)/, kind = (name) => name.split('-')[0];
/** The most a part can be thinner on day one, metres. */
export const most = (name) => THICK[kind(name)] * (LEGS.test(name) ? GAIN.legs : GAIN.upper) / (1 + (LEGS.test(name) ? GAIN.legs : GAIN.upper));
/** Part by part, 0..1, from the groups or parts a page asks for; a part two groups share takes the higher. */
export function grownParts(want = {}) { const out = Object.fromEntries(NAMES.map((n) => [n, 0])); for (const [name, v] of Object.entries(want)) for (const p of Object.keys(parts(name))) out[p] = Math.max(out[p] ?? 0, Math.min(Math.max(v, 0), 1)); return out; }

/** Finds, once, which muscle lies under each point of the skin and how near its thickest place. Then shape(want) answers the points' places and, per point, how cut its muscle is, 0..1. */
export function grower({ info, pos, index }, pic = paintParts()) {
  const n = info.points, who = new Uint8Array(n), much = new Float32Array(n), normal = new Float32Array(n * 3), near = Array.from({ length: n }, () => new Set());
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]]; if (Math.max(a, b, c) >= n) continue; near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b);
    const u = [0, 1, 2].map((k) => pos[b * 3 + k] - pos[a * 3 + k]), v = [0, 1, 2].map((k) => pos[c * 3 + k] - pos[a * 3 + k]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) normal[i * 3 + k] += x[k];
  }
  // from the front, from the back, or for skin that faces outward from the side: the first that has a muscle there, the one it faces first
  const flank = Object.entries(PARTS).flatMap(([name, p]) => (p.side ?? []).map((h) => [NAMES.indexOf(name) + 1, h.edge]));
  const inside = (edge, x, y) => { let on = false; for (let i = 0, j = edge.length - 1; i < edge.length; j = i++) { const [a, b] = edge[i], [c, d] = edge[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; };
  for (let i = 0; i < n; i++) {
    const l = Math.hypot(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) normal[i * 3 + k] /= l;
    const x = Math.abs(pos[i * 3]), y = pos[i * 3 + 1], z = pos[i * 3 + 2], out = normal[i * 3] * Math.sign(pos[i * 3]), nz = normal[i * 3 + 2]; if (y > 1.47 || y < 0.12 || x > 0.56) continue;
    const at = Math.round((SHEET.high - y) * SHEET.rough) * pic.w + Math.round(x * SHEET.rough), v = nz >= 0 ? 0 : 1;
    if (out > 0.75) { const zz = z + (x > 0.2 && y > 1.15 ? FLANK.arm : FLANK.body); const hit = flank.find(([, e]) => inside(e, zz, y)); if (hit) { who[i] = hit[0]; much[i] = 0.6; continue; } }
    for (const w of [v, 1 - v]) { const p = pic.part[at * 2 + w]; if (p) { who[i] = p; much[i] = (0.35 + 0.65 * (pic.soft[at * 4 + 2 + w] / 255)) * (w === v ? 1 : 0.6); break; } }
  }
  const off = new Float32Array(n), firm = new Float32Array(n), next = new Float32Array(n);
  const spread = (list, passes) => { for (let pass = 0; pass < passes; pass++) { for (let i = 0; i < n; i++) { let s = list[i], c = 1; for (const j of near[i]) { s += list[j]; c++; } next[i] = s / c; } list.set(next); } };
  return (want) => {
    const have = want ? grownParts(want) : null, out = new Float32Array(pos); if (!have) return { pos: out, firm: firm.fill(1) };
    const mean = NAMES.reduce((t, m) => t + have[m], 0) / NAMES.length;
    for (let i = 0; i < n; i++) { const name = NAMES[who[i] - 1]; firm[i] = name ? have[name] : mean; off[i] = name ? most(name) * much[i] * (1 - have[name]) : 0; }
    // spread over about three centimetres, so no edge shows where one muscle ends
    spread(off, 14); spread(firm, 14);
    for (let i = 0; i < n * 3; i++) out[i] -= normal[i] * off[Math.floor(i / 3)];
    return { pos: out, firm };
  };
}

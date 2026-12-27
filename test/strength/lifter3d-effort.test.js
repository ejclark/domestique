/**
 * The muscles at work: "which muscle is it, all of it, and how hard is it working right now?" Reads the numbers and the
 * pictures the shader is given, with no page.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { FOLD, TONE, effort, shortness } from '../../src/lifter3d/effort.js';
import { NAMES, SHEET, paintParts, parts } from '../../src/lifter3d/muscles.js';
import { turn, add, sub } from '../../src/lifter3d/maths.js';
import { SHADES } from '../../src/lifter3d/lifts/shades.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { perform } from '../../src/lifter3d/lifts/move.js';

const body = await readBody(), LIFTS = await loadLifts(['curl', 'db-bench', 'goblet-squat', 'bodyweight-squat', 'ohp', 'row'].filter((id) => id !== 'db-bench')), pic = paintParts();
const at = (id, k, more = {}) => { const s = perform(LIFTS[id], body).by(k), out = effort(body.rig, s, { share: parts(LIFTS[id].muscles), load: k, ...more }); return { s, of: (name, side = 'L') => { const i = (NAMES.indexOf(name) + (side === 'R' ? NAMES.length : 0)) * 4; return { tint: out[i], tense: out[i + 1], out: out[i + 2], peak: out[i + 3] }; } }; };
/** The share of the skin between two lines across the upper arm, seen from the front with the arm hanging as at rest, that these parts cover. */
const covered = (names, [a, b], half, view = 0) => { const d = sub([...b, 0], [...a, 0]), l = Math.hypot(...d); let all = 0, in2 = 0; for (let u = 0.35; u <= 0.85; u += 0.02) for (let v = -half; v <= half; v += 0.002) { const x = a[0] + d[0] * u - (d[1] / l) * v, y = a[1] + d[1] * u + (d[0] / l) * v, i = Math.floor((SHEET.high - y) * SHEET.rough) * pic.w + Math.floor(x * SHEET.rough); all++; if (names.includes(NAMES[pic.part[i * 2 + view] - 1]) && pic.soft[i * 4 + view] > 128) in2++; } return in2 / all; };

test('the biceps is lit across the whole front of the upper arm, both heads, not a patch on its inner side', () => {
  assert.ok(covered(['biceps-long', 'biceps-short'], [[0.248, 1.348], [0.366, 1.202]], 0.024) > 0.9);
  for (const p of ['biceps-long', 'biceps-short']) assert.ok(covered([p], [[0.248, 1.348], [0.366, 1.202]], 0.024) > 0.3, p);
});
test('every part of a muscle runs to its neighbour: chest, shoulder, thigh and seat have no unlit gap wider than a finger', () => {
  const near = (a, b, view, most) => { const all = (n) => { const l = []; for (let i = 0; i < pic.w * pic.h; i++) if (pic.part[i * 2 + view] === NAMES.indexOf(n) + 1 && pic.soft[i * 4 + view] > 128) l.push([i % pic.w, Math.floor(i / pic.w)]); return l; }, A = all(a), B = all(b); let best = 1e9; for (const [x, y] of A) for (const [u, v] of B) best = Math.min(best, Math.hypot(x - u, y - v)); assert.ok(best / SHEET.rough < most, `${a} to ${b}: ${(best / SHEET.rough * 1000).toFixed(0)} mm`); };
  for (const [a, b, v] of [['chest-upper', 'chest-middle', 0], ['chest-middle', 'chest-lower', 0], ['delt-front', 'delt-side', 0], ['delt-side', 'delt-rear', 1], ['quad-front', 'quad-outer', 0], ['quad-front', 'quad-inner', 0], ['glute-upper', 'glute-lower', 1], ['triceps-long', 'triceps-outer', 1], ['calf-inner', 'calf-outer', 1], ['chest-upper', 'delt-front', 0]]) near(a, b, v, 0.015);
});
test('tint and tension grow with the load and never swap hands: left equals right in an even lift', () => {
  for (const id of ['curl', 'goblet-squat', 'ohp']) for (const k of [0, 0.5, 1]) { const m = at(id, k); for (const n of NAMES) for (const what of ['tint', 'tense', 'out', 'peak']) { const l = m.of(n)[what], r = m.of(n, 'R')[what]; assert.ok(Math.abs(l - r) <= 0.02 * Math.max(l, r, 1e-3), `${id} ${n} ${what} at ${k}: ${l} and ${r}`); } }
  const rest = at('curl', 0).of('biceps-long'), top = at('curl', 1).of('biceps-long'); assert.ok(rest.tint < 0.03 && top.tint > 0.45, `${rest.tint} at rest, ${top.tint} at the top`); assert.ok(top.out > 0.009 && top.peak > 1.5, 'the biceps peaks at the top of a curl'); assert.ok(rest.out < 0.002);
});
test('his arms match: the same flesh left and right at the same moment of a curl, the muscle standing out included', () => {
  const m = at('curl', 0.8), { pos, index, who, how, rig } = body, n = body.info.points, skin = (i) => [0, 1, 2, 3].reduce((p, k) => { const w = how[i * 4 + k] / 255, b = m.s.bones[who[i * 4 + k]], h = rig.bones[who[i * 4 + k]].head; return w ? add(p, turn(b.q, sub([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], h)).map((v, a) => (v + b.p[a]) * w)) : p; }, [0, 0, 0]);
  const size = (o) => { let v = 0; for (let t = 0; t < index.length; t += 3) { const T = [index[t], index[t + 1], index[t + 2]]; if (T.some((i) => i >= n || pos[i * 3] * o < 0.2 || pos[i * 3 + 1] < 1.0)) continue; const [a, b, c] = T.map(skin).map((p) => sub(p, m.s.joints[o > 0 ? 'L' : 'R'].elbow)); v += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6; } return Math.abs(v); };
  const l = size(1), r = size(-1); assert.ok(l > 0.0005 && Math.abs(l / r - 1) < 0.02, `${l} and ${r}`);
});
test('a muscle is short when its joint is closed: biceps bent, triceps straight, glutes standing', () => {
  const s = (id, k) => shortness(body.rig, at(id, k).s, 'L');
  assert.ok(s('curl', 1).biceps > s('curl', 0).biceps + 0.5); assert.ok(s('curl', 0).triceps > s('curl', 1).triceps); assert.ok(s('goblet-squat', 0).glute > s('goblet-squat', 1).glute + 0.4); assert.ok(s('ohp', 1).delt > s('curl', 0).delt + 0.4);
});
test('a braced part tightens and is not tinted; a told level wins over the load', () => {
  const share = { ...parts('biceps'), ...parts({ core: 0.2, grip: 0.2 }) }, m = at('curl', 1, { share }); for (const n of ['abs-upper', 'grip']) { assert.equal(m.of(n).tint, 0, n); assert.ok(m.of(n).tense > 0.1, n); }
  const told = at('curl', 0, { levels: { 'glute-upper': 0.6, 'biceps-long': { L: 1, R: 0 } } }); assert.equal(told.of('glute-upper').tint, 0); assert.ok(Math.abs(told.of('glute-upper').tense - 0.6) < 1e-6); assert.ok(told.of('biceps-long').tint > 0.45 && told.of('biceps-long', 'R').tint < 0.21);
});
test('every part a lift is counted for is one he has, and each 3D lift that is counted has a muscle that does the work', () => {
  for (const [id, share] of Object.entries(SHADES)) { const p = parts(share); if (Object.values(share).some((v) => v === 1)) assert.ok(Object.values(p).some((v) => v === 1) || id.includes('plank'), id); }
});

test('a bent arm keeps its fullness: what bending the skin takes away above the elbow, the pressed-out flesh gives back', () => {
  const { pos, who, how, rig } = body, n = body.info.points, along = [0.671, -0.741];
  /** How far the skin of the front of the upper arm, just above the elbow, lies from the bone. */
  const thick = (id, k) => { const s = perform(LIFTS[id], body).by(k), J = s.joints.R, axis = sub(J.elbow, J.shoulder), l = Math.hypot(...axis), u = axis.map((v) => v / l); let sum = 0, all = 0; for (let i = 0; i < n; i++) { const x = -pos[i * 3] - 0.2, y = pos[i * 3 + 1] - 1.39, z = pos[i * 3 + 2], t = (x * along[0] + y * along[1]) / 0.256; if (t < 0.75 || t > 0.95 || Math.abs(x * along[1] - y * along[0]) > 0.08 || z < 0.03) continue; let p = [0, 0, 0]; for (let q = 0; q < 4; q++) { const w = how[i * 4 + q] / 255; if (w) { const b = s.bones[who[i * 4 + q]]; p = add(p, add(b.p, turn(b.q, sub([pos[i * 3], pos[i * 3 + 1], z], rig.bones[who[i * 4 + q]].head))).map((v) => v * w)); } } const d = sub(p, J.shoulder), a = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]; sum += Math.hypot(...d.map((v, q) => v - u[q] * a)); all++; } assert.ok(all > 20); return sum / all; };
  for (const id of ['row', 'curl']) { const lost = thick(id, 0) - thick(id, 1); assert.ok(lost < FOLD, `${id}: ${(lost * 100).toFixed(1)} cm lost`); }
});

test('Q: "Is he sunburned?" the muscle that works gets light, not color, and no hue on offer is a red one', () => {
  const src = readFileSync(new URL('../../src/lifter3d/lifter.js', import.meta.url), 'utf8');
  assert.match(src, /lamp = \{ value: 1 \}/, 'light is what he starts with'); const [, rest, glow, cloth, even] = /LAMP = \{ rest: ([\d.]+), glow: ([\d.]+), cloth: ([\d.]+), even: ([\d.]+)/.exec(src).map(Number);
  assert.ok(rest >= 0.4 && rest <= 0.65, 'the rest of him steps back, never in the dark'); assert.ok(glow > 0.4 && glow < 0.55 && cloth > glow, 'bright, not washed out, and more of it where cloth swallows it'); assert.ok(even > 0.7 && even <= 1, 'a biceps in shade comes up as far as a chest under the lamp');
  const hues = /TINTS = (\{[^;]+\});/.exec(src)[1].match(/0x[0-9a-f]{6}/g); assert.ok(hues.length > 3); for (const h of hues) { const n = Number(h), [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]; assert.ok(r < Math.max(g, b), h); }
});

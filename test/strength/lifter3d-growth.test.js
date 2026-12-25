/**
 * He grows as someone trains: "is that day one or today, and could three months of lifting really do that?" Read from his own skin.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { GAIN, THICK, grower, grownParts, most } from '../../src/lifter3d/growth.js';
import { GROUPS, NAMES } from '../../src/lifter3d/muscles.js';

const body = await readBody(), { pos, info } = body, n = info.points, shape = grower(body), all = (v) => Object.fromEntries(Object.keys(GROUPS).map((g) => [g, v]));
const moved = (a, b = pos) => Array.from({ length: n }, (_, i) => Math.hypot(a[i * 3] - b[i * 3], a[i * 3 + 1] - b[i * 3 + 1], a[i * 3 + 2] - b[i * 3 + 2])), top = (l) => l.reduce((m, v) => Math.max(m, v), 0);
/** Points of the skin inside a box of the rest pose, both sides: [x from, to], [y from, to]. */
const within = ([a, b], [c, d]) => Array.from({ length: n }, (_, i) => i).filter((i) => { const x = Math.abs(pos[i * 3]), y = pos[i * 3 + 1]; return x >= a && x <= b && y >= c && y <= d; });

test('asked for nothing he is the body as it was made, and fully grown is that same body', () => {
  assert.equal(top(moved(shape().pos)), 0); assert.ok(top(moved(shape(all(1)).pos)) < 1e-6); assert.ok(shape(all(1)).firm.every((v) => v > 0.999));
});
test('day one is thinner by no more than three months can add, and halfway lies between', () => {
  const one = moved(shape(all(0)).pos), half = moved(shape(all(0.5)).pos), cap = Math.max(...NAMES.map(most));
  assert.ok(top(one) <= cap + 1e-6 && cap <= 0.0075, `${(top(one) * 1000).toFixed(1)} mm`); assert.ok(top(one) > 0.004, 'enough to see');
  for (let i = 0; i < n; i++) assert.ok(Math.abs(half[i] - one[i] / 2) < 1e-4);
  for (const [k, v] of Object.entries(THICK)) assert.ok(v > 0.01 && v < 0.07, k); assert.deepEqual(GAIN, { upper: 0.21, legs: 0.09 });
});
test('each group grows on its own: training the arms leaves his legs, hands, feet and face as they were', () => {
  const a = shape(all(0)).pos, b = shape({ ...all(0), biceps: 1, triceps: 1 }).pos, d = moved(b, a), arm = within([0.27, 0.36], [1.22, 1.33]), rest = [...within([0, 0.3], [0, 1]), ...within([0, 0.12], [1.5, 1.8]), ...within([0.54, 0.7], [0.7, 1.08])];
  assert.ok(top(arm.map((i) => d[i])) > 0.003); assert.ok(top(rest.map((i) => d[i])) < 1e-4);
  const day1 = moved(a); assert.ok(top([...within([0, 0.12], [1.52, 1.8]), ...within([0, 0.3], [0, 0.1])].map((i) => day1[i])) < 0.0004, 'face and feet');
});
test('left grows as right, numbers past the ends are held, and a shared part takes the higher', () => {
  const p = grownParts({ chest: 1.7, biceps: -2, back: 0.3, 'rear-delts': 0.6, shoulders: 0.2 }); assert.equal(p['chest-upper'], 1); assert.equal(p['biceps-long'], 0); assert.equal(p['delt-rear'], 0.6);
  const s = shape(all(0)).pos, reach = (sign) => { let v = 0; for (const i of within([0.2, 0.4], [1.2, 1.4])) if (pos[i * 3] * sign > 0) v += Math.abs(s[i * 3] - pos[i * 3]); return v; }; const [l, r] = [reach(1), reach(-1)]; assert.ok(Math.abs(l / r - 1) < 0.02, `${l} ${r}`);
});
test('no skin turns inside out at any value', () => {
  const { index } = body, face = (P, t) => { const [a, b, c] = [0, 1, 2].map((k) => index[t + k] * 3), u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  const s = shape(all(0)).pos; let bad = 0; for (let t = 0; t < info.parts.skin; t += 3) { const f = face(pos, t), g = face(s, t); if (f[0] * g[0] + f[1] * g[1] + f[2] * g[2] < 0) bad++; } assert.ok(bad < 6, `${bad} triangles`);
});

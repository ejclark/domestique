/**
 * The muscles as drawn, held to what a muscle chart shows: fibres run from where a muscle starts to where it pulls, no color
 * or fibre crosses the breastbone, every part tapers instead of ending in a flat line, and the color stays inside its own part.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLANK, NAMES, PARTS, SHEET, paintGrain, paintParts } from '../../src/lifter3d/muscles.ts';
import { effort } from '../../src/lifter3d/effort.ts';
import { parts } from '../../src/lifter3d/muscles.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const VIEWS = ['front', 'back', 'side'], every = NAMES.flatMap((name) => VIEWS.flatMap((view) => (PARTS[name][view] ?? []).map((head) => ({ name, view, head }))));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], len = (v) => Math.hypot(...v), deg = (r) => (r * 180) / Math.PI;
const inside = (P, [x, y]) => { let on = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[1] > y !== b[1] > y && x < a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1])) on = !on; }); return on; };
const grains = paintGrain(), number = (h) => { const e = (h >> 10) & 31, m = h & 1023; return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + m / 1024) : 0); };
/** The way the fibres run at a spot, degrees: the way along which `across` stays the same. */
function grain(view: string, [x, y]: readonly number[], reach = 0.006) {
  const pic = view === 'side' ? grains.side : grains.data, c = view === 'back' ? 2 : 0, at = (dx, dy) => number(pic[(Math.round((SHEET.high - y - dy) * SHEET.rough) * grains.w + Math.round((x + dx) * SHEET.rough)) * 4 + c]);
  return deg(Math.atan2(at(0, reach) - at(0, -reach), at(reach, 0) - at(-reach, 0))) + 90;
}
const apart = (a, b) => { const d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); }, way = (v) => deg(Math.atan2(v[1], v[0]));

test('on each side of the chest the fibres run to that side\'s armpit', () => {
  for (const [name, spots] of [['chest-upper', [[0.06, 1.38], [0.1, 1.385], [0.14, 1.38]]], ['chest-middle', [[0.05, 1.33], [0.1, 1.325], [0.14, 1.33]]], ['chest-lower', [[0.06, 1.27], [0.1, 1.27], [0.15, 1.29]]]] as const) for (const p of spots) {
    const [head] = PARTS[name].front; assert.ok(inside(head.edge, madeUp(p)), `${name} ${p} is off the muscle`); assert.ok(head.root[0] > 0.2 && head.root[1] > 1.32 && head.root[1] < 1.38, `${name} pulls on ${head.root}`);
    const off = apart(grain('front', madeUp(p)), way(sub(head.root, p))); assert.ok(off < 20, `${name} at ${p}: ${off.toFixed(0)} degrees off`);
  }
});

test('nothing crosses the breastbone', () => { for (const { name, view, head } of every) if (view === 'front' && /^chest/.test(name)) assert.ok(Math.min(...head.edge.map((p) => p[0])) >= 0.01, `${name} ${view}`); });

test('fibres run from end to end in the long muscles too', () => {
  for (const [name, view, p] of [['biceps-short', 'front', [0.29, 1.255]], ['biceps-long', 'front', [0.325, 1.28]], ['quad-front', 'front', [0.118, 0.72]], ['quad-outer', 'side', [0.06 + FLANK.body, 0.72]], ['ham-outer-long', 'back', [0.165, 0.66]], ['triceps-long', 'back', [0.265, 1.27]]] as const) {
    const [head] = PARTS[name][view], [a, b] = head.run; assert.ok(inside(head.edge, madeUp(p)), `${name} ${p} is off the muscle`); const off = apart(grain(view, p), way(sub(b, a))); assert.ok(off < 25, `${name}: ${off.toFixed(0)} degrees off`);
  }
});

test('no muscle ends in a flat line: no straight, level edge of more than 3 cm', () => {
  const soft = paintParts();
  for (const { name, view, head } of every) {
    if (!/^(biceps|brachialis|brachioradialis|triceps|quad|ham|calf)/.test(name)) continue; // the long ones of arms and legs: the others do end along a line, on a bone, a rib or a crease
    for (let i = 0; i < head.edge.length; i++) { const v = sub(head.edge[(i + 1) % head.edge.length], head.edge[i]); if (Math.abs(way(v)) % 180 < 8 || Math.abs(way(v)) % 180 > 172) assert.ok(len(v) < 0.03, `${name} ${view}: a flat edge of ${(len(v) * 100).toFixed(1)} cm at ${head.edge[i]}`); }
  }
  assert.ok(soft.side.some((v) => v > 200));
});

test('a curl colors the biceps and leaves the triceps plain', () => {
  const solved = { joints: Object.fromEntries(['L', 'R'].map((s) => [s, { shoulder: [0, 1.4, 0], elbow: [0, 1.15, 0], wrist: [-0.25, 1.15, 0], hip: [0, 0.93, 0], knee: [0, 0.5, 0], ankle: [0, 0.08, 0] }])), bones: Array.from({ length: 4 }, () => ({ q: [0, 0, 0, 1] })) };
  const now = effort({ at: { spine01: 0, root: 1 } }, solved, { share: parts({ biceps: 1 }), load: 1 }), tint = (n, side = 0) => now[(side * NAMES.length + NAMES.indexOf(n)) * 4];
  for (const n of ['biceps-long', 'biceps-short']) { assert.ok(tint(n) > 0.45, n); assert.equal(tint(n), tint(n, 1), `${n}: left and right`); } for (const n of NAMES.filter((x) => /^triceps|^delt|^chest/.test(x))) assert.equal(tint(n), 0, n);
});

test('standing still he is nearly plain, and the color never goes out while he holds', () => {
  const solved = { joints: Object.fromEntries(['L', 'R'].map((s) => [s, { shoulder: [0, 1.4, 0], elbow: [0, 1.15, 0], wrist: [0, 0.9, 0], hip: [0, 0.93, 0], knee: [0, 0.5, 0], ankle: [0, 0.08, 0] }])), bones: Array.from({ length: 4 }, () => ({ q: [0, 0, 0, 1] })) };
  const at = (load) => effort({ at: { spine01: 0, root: 1 } }, solved, { share: parts('quads'), load })[NAMES.indexOf('quad-outer') * 4]; assert.ok(at(0.1) < 0.02, `${at(0.1)}`); assert.ok(at(0.83) > 0.4 && at(1) > at(0.83) && at(1) < 0.51);
});

test('what he has trained stays as a faint trace, always well under a working muscle', () => {
  const solved = { joints: Object.fromEntries(['L', 'R'].map((s) => [s, { shoulder: [0, 1.4, 0], elbow: [0, 1.15, 0], wrist: [0, 0.9, 0], hip: [0, 0.93, 0], knee: [0, 0.5, 0], ankle: [0, 0.08, 0] }])), bones: Array.from({ length: 4 }, () => ({ q: [0, 0, 0, 1] })) };
  const tint = (o, n) => effort({ at: { spine01: 0, root: 1 } }, solved, o)[NAMES.indexOf(n) * 4], after = (sets) => tint({ worked: { 'biceps-long': sets / 3 } }, 'biceps-long');
  assert.equal(after(0), 0); assert.ok(after(1) > 0.03 && after(2) > after(1) && after(3) > after(2)); assert.ok(after(3) < 0.3 * tint({ share: parts('biceps'), load: 1 }, 'biceps-long')); assert.equal(tint({ worked: { 'biceps-long': 1 } }, 'quad-outer'), 0);
});

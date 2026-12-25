/** What the 3D lifter wears: outfits are plain data that name only real slots, never look like a teaching color, and both shoe shapes stand flat. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from '../../tools/lifter3d/measure.mjs';
import { OUTFITS, SHAPES, outfit } from '../../src/lifter3d/outfits.js';
import { makeBody, COLOR } from '../../src/lifter3d/lifter.js';
import { makeShoe } from '../../src/lifter3d/shoes.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { turn, add } from '../../src/lifter3d/maths.js';

const TEACH = { 'work green': [0x2ee36b, 45], 'the light on a muscle': [COLOR.work, 45], 'warning red': [COLOR.red, 35], amber: [0xffb020, 35], 'the app\'s own amber (--warn)': [0xe09a1c, 35] };
/** A color as the eye spaces them (CIE Lab), so a distance means how different it looks. */
const lab = (c) => {
  const [r, g, b] = [16, 8, 0].map((s) => { const v = ((c >> s) & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const [x, y, z] = [(0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089].map((v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
const apart = (a, b) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i])), hue = (c) => (typeof c === 'string' ? COLOR[c] : c);
const colorsOf = (o) => ({ ...Object.fromEntries(SHAPES[o.shoe.shape].map((s) => [`shoe ${s}`, o.shoe[s]])), shorts: o.shorts, waist: o.waist, stripe: o.stripe, socks: o.socks.color, ring: o.socks.ring, headband: o.headband });
const redOrOrange = (c) => { const [, a, b] = lab(c); return Math.hypot(a, b) > 25 && a > 15; };
const names = Object.keys(OUTFITS), shoeOf = (o) => Object.fromEntries(Object.entries(o.shoe).map(([k, c]) => [k, k === 'shape' ? c : hue(c)]));
/** Every point of a group in the room. */
const points = (g) => { const P = []; g.updateMatrixWorld(true); g.traverse((m) => { if (!m.isMesh) return; const a = m.geometry.attributes.position, e = m.matrixWorld.elements; for (let i = 0; i < a.count; i++) { const [x, y, z] = [a.getX(i), a.getY(i), a.getZ(i)]; P.push([0, 1, 2].map((k) => e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k])); } }); return P; };
const squat = perform((await loadLifts(['goblet-squat']))['goblet-squat'], body);

test('the four sets are there, and each names only shapes, slots and colors that exist', () => {
  assert.deepEqual(names, ['plain', 'red-black', 'blue-red-stripe', 'orange-navy']);
  for (const n of names) {
    const o = OUTFITS[n]; assert.ok(SHAPES[o.shoe.shape], n); assert.deepEqual(Object.keys(o.shoe).sort(), ['shape', ...SHAPES[o.shoe.shape]].sort(), `${n}: one color a slot`);
    assert.deepEqual(Object.keys(o).sort(), ['headband', 'shoe', 'shorts', 'socks', 'stripe', 'waist'], n); assert.ok(o.socks.rings.length <= 2);
    for (const [slot, c] of Object.entries(colorsOf(o))) assert.ok(c === null || (Number.isInteger(c) && c >= 0 && c <= 0xffffff) || COLOR[c] !== undefined, `${n} ${slot}: ${c}`);
  }
  assert.throws(() => outfit('nothing like it'), /plain, red-black/); assert.throws(() => outfit({ shoe: { shape: 'boot' } }), /low, high/);
});

test('plain is what he wore before there were outfits, and the default', () => {
  const o = outfit(); assert.equal(o.headband, null); assert.equal(o.stripe, null); assert.equal(o.socks.high, null); assert.equal(o.shoe.shape, 'low');
  assert.deepEqual([o.shorts, o.waist, o.socks.color, o.shoe.side, o.shoe.collar, o.shoe.tongue, o.shoe.laces, o.shoe.sole].map(hue), [COLOR.cloth, COLOR.band, COLOR.band, COLOR.cloth, COLOR.cloth, COLOR.band, COLOR.shoe, COLOR.shoe]);
  assert.equal(outfit({ shorts: 0x223344 }).waist, 'band', 'data says only what differs'); assert.equal(outfit({ shoe: { shape: 'high' } }).shoe.toe, 'cloth');
});

test('nothing he wears can be taken for work green, warning red or amber', () => {
  for (const n of names) for (const [slot, c] of Object.entries(colorsOf(OUTFITS[n]))) { if (c === null) continue; for (const [what, [t, least]] of Object.entries(TEACH)) { const d = apart(hue(c), t); assert.ok(d > least, `${n} ${slot} is only ${d.toFixed(0)} from ${what}`); } }
});

test('no red or orange on the ankle, where the warning light shows, and none that is bright', () => {
  for (const n of names) { const o = OUTFITS[n]; for (const c of [o.socks.color, o.shoe.collar]) assert.ok(!redOrOrange(hue(c)), n); for (const [slot, c] of Object.entries(colorsOf(o))) if (c !== null && redOrOrange(hue(c))) assert.ok(lab(hue(c))[0] < 45, `${n} ${slot} glows`); }
});

test('the light in a muscle stands out from the shorts of every set, by brightness too', () => {
  for (const n of names) for (const c of [OUTFITS[n].shorts, OUTFITS[n].stripe]) if (c !== null) assert.ok(lab(COLOR.work)[0] - lab(hue(c))[0] > 30, n);
});

test('names and shapes are nobody else\'s: no brand, team or player word', () => {
  const taken = /nike|jordan|adidas|puma|reebok|converse|vans|balance|asics|fila|ewing|jumpman|swoosh|air|bulls|knicks|pistons|sixers|warriors|suns|heat|lakers|celtics|\d/i;
  for (const n of [...names, ...Object.keys(SHAPES), ...Object.values(SHAPES).flat()]) assert.doesNotMatch(n, taken);
});

test('both shoe shapes: soles flat on the floor and level, left and right alike', () => {
  for (const n of ['plain', 'red-black']) {
    const made = makeBody(body, { outfit: n }), s = squat.by(0); made.pose(s);
    const [a, b] = made.group.children.filter((c) => !c.isMesh).map((g) => { const P = points(g), lo = Math.min(...P.map((p) => p[1])), down = P.filter((p) => p[1] < lo + 0.0004); return { lo, hi: Math.max(...P.map((p) => p[1])), long: Math.max(...down.map((p) => p[0])) - Math.min(...down.map((p) => p[0])) }; });
    for (const f of [a, b]) { assert.ok(Math.abs(f.lo) < 0.0015, `${n}: ${(f.lo * 1000).toFixed(1)} mm off the floor`); assert.ok(f.long > 0.2, `${n}: only ${f.long} m of the sole is down`); }
    assert.ok(Math.abs(a.long - b.long) < 0.003 && Math.abs(a.hi - b.hi) < 0.002, n);
  }
});

test('the high-top reaches over the ankle bone, and its cuff goes with the shin in a deep squat while the sole stays put', () => {
  const made = makeBody(body, { outfit: 'red-black' }), i = body.rig.at['foot.L'], shin = body.rig.at['lowerleg02.L'], group = () => made.group.children.filter((c) => !c.isMesh)[0];
  const look = (k) => { const s = squat.by(k); made.pose(s); const P = points(group()), foot = s.bones[i]; return { s, foot, P }; };
  const up = look(0), deep = look(1), bone = up.foot.p[1]; let far = 0, kept = 0;
  assert.ok(Math.max(...up.P.map((p) => p[1])) > bone + 0.06);
  // each point of the rim, carried from standing to deep by the shin's own turn about the ankle, lands where the cuff is
  const inv = ([x, y, z, w]) => [-x, -y, -z, w];
  up.P.forEach((p, n) => { const d = p.map((v, k) => v - up.foot.p[k]); if (d[1] > 0.066) { const want = add(deep.foot.p, turn(deep.s.bones[shin].q, turn(inv(up.s.bones[shin].q), d))); far = Math.max(far, Math.hypot(...want.map((v, k) => v - deep.P[n][k]))); } if (p[1] < 0.03) kept = Math.max(kept, Math.abs(p[1] - deep.P[n][1])); });
  assert.ok(far < 0.012, `the rim is ${(far * 1000).toFixed(0)} mm off the shin`); assert.ok(kept < 0.0005, 'the sole moved');
});

test('he changes on the spot: the same groups, another shoe in them', () => {
  const made = makeBody(body), before = made.group.children.filter((c) => !c.isMesh), count = (g) => { let n = 0; g.traverse((m) => { n += m.isMesh ? 1 : 0; }); return n; }, low = count(before[0]);
  assert.equal(made.meshes.band.visible, false); made.wear('blue-red-stripe'); made.pose(squat.by(1));
  assert.deepEqual(made.group.children.filter((c) => !c.isMesh), before); assert.notEqual(count(before[0]), low); assert.equal(made.meshes.band.visible, true);
  made.wear('plain'); assert.equal(count(before[0]), low); assert.equal(made.meshes.band.visible, false);
  const one = makeShoe(body.info, 1, shoeOf(OUTFITS.plain)); one.wear(shoeOf(OUTFITS['orange-navy'])); assert.ok(points(one.group).every((p) => p.every(Number.isFinite)));
});

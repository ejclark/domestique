/** The tank: does skin ever come through it, in any lift, at any moment? And does he change between tank and bare on the spot? */
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from '../../tools/lifter3d/measure.mjs';
import { layers, under } from '../../src/lifter3d/tank-file.js';
import { TANK, TOPS, outfit } from '../../src/lifter3d/outfits.js';
import { makeBody, COLOR } from '../../src/lifter3d/lifter.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { MOVED } from '../../src/strength/in3d.js';

const LIFTS = await loadLifts(MOVED), { off, edge } = body.tank, skinIndex = body.index.slice(0, body.info.parts.skin), { cloth, skin } = layers(skinIndex, edge, body.pos);
/** Points of skin that are still drawn though cloth lies over them, clear of the sewn edge itself. */
const band = [...new Set(skin)].filter((i) => edge[i] > 0.002 && edge[i] < under(body.pos, i));
/** Every bone's turn and move for a pose, twelve numbers each. */
const bonesOf = (solved) => solved.bones.map(({ p, q: [x, y, z, w] }, i) => { const h = body.info.bones[i].head, r = [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)]; return [0, 1, 2].flatMap((k) => { const [a, b, c] = r.slice(k * 3, k * 3 + 3); return [a, b, c, p[k] - a * h[0] - b * h[1] - c * h[2]]; }); });
const all = [...new Set([...cloth])];
/** Skin and cloth in a pose. */
function posed(solved) {
  const M = bonesOf(solved), S = new Float32Array(edge.length * 3), C = new Float32Array(edge.length * 3);
  for (const i of all) {
    const m = new Float64Array(12); for (let k = 0; k < 4; k++) { const w = body.how[i * 4 + k] / 255; if (w) M[body.who[i * 4 + k]].forEach((v, j) => { m[j] += v * w; }); }
    for (let k = 0; k < 3; k++) { let s = m[k * 4 + 3], c = s; for (let a = 0; a < 3; a++) { s += m[k * 4 + a] * body.pos[i * 3 + a]; c += m[k * 4 + a] * (body.pos[i * 3 + a] + off[i * 3 + a]); } S[i * 3 + k] = s; C[i * 3 + k] = c; }
  }
  return { S, C };
}
const normals = (P) => { const N = new Float32Array(P.length); for (let t = 0; t < cloth.length; t += 3) { const [a, b, c] = [cloth[t] * 3, cloth[t + 1] * 3, cloth[t + 2] * 3], u = [0, 1, 2].map((k) => P[b + k] - P[a + k]), v = [0, 1, 2].map((k) => P[c + k] - P[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const p of [a, b, c]) for (let k = 0; k < 3; k++) N[p + k] += n[k]; } return N; };
/** How many points of drawn skin stand outside the cloth over them. Where the skin itself is folded away (an armpit pressed shut) nothing of it can be seen. */
function through(solved) {
  const { S, C } = posed(solved), nc = normals(C), ns = normals(S);
  return band.filter((i) => { const side = (N) => { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; return [0, 1, 2].reduce((t, k) => t + ((C[i * 3 + k] - S[i * 3 + k]) * N[i * 3 + k]) / l, 0); }; return side(nc) < 0 && side(ns) > 0; }).length;
}

test('no skin comes through the tank, at 13 moments of every lift', () => {
  const worst = Object.fromEntries(MOVED.map((id) => { const show = perform(LIFTS[id], body); return [id, Math.max(...Array.from({ length: 13 }, (_, i) => through(show.by(i / 12, 0.3))))]; }));
  const bad = Object.entries(worst).filter(([, n]) => n > 0); assert.deepEqual(bad, [], `of ${band.length} points that could`);
});
test('the cloth stands clear of the skin at rest, closer than a hand is thick', () => {
  for (const i of all) if (edge[i] > 0) { const d = Math.hypot(off[i * 3], off[i * 3 + 1], off[i * 3 + 2]); assert.ok(d > 0.0025 && d < 0.045, `${i}: ${d}`); }
});
test('it covers the trunk and nothing else: no arm, no neck, no leg', () => {
  const at = all.filter((i) => edge[i] > 0).map((i) => [body.pos[i * 3], body.pos[i * 3 + 1]]);
  assert.ok(Math.max(...at.map(([x]) => Math.abs(x))) < 0.25); assert.ok(Math.max(...at.map(([, y]) => y)) < 1.5); assert.ok(Math.min(...at.map(([, y]) => y)) > 0.9);
});
test('drawing him in it costs no more triangles than bare', () => assert.ok(cloth.length + skin.length < skinIndex.length * 1.05, `${(cloth.length + skin.length) / 3} against ${skinIndex.length / 3}`));

test('tank, bare and back: the skin under the cloth goes and comes again', () => {
  const him = makeBody(body, { outfit: 'tank' }), { tank, skin: s } = him.meshes, less = s.geometry.index.array.length;
  assert.equal(tank.visible, true); him.pose(perform(LIFTS.curl, body).by(0.5, 0.3)); him.wear('bare'); assert.equal(tank.visible, false); assert.equal(s.geometry.index.array.length, skinIndex.length); assert.ok(less < skinIndex.length);
  him.wear('tank'); assert.equal(s.geometry.index.array.length, less); him.grown({ chest: 1 }); him.pose(perform(LIFTS.curl, body).by(1, 0.3));
  const own = makeBody(body, { bend: 'own', outfit: 'tank' }); own.pose(perform(LIFTS.row, body).by(1, 0.3)); own.grown({ chest: 0.5 }); assert.ok(own.meshes.tank.geometry.attributes.position.array.every(Number.isFinite));
  assert.equal(makeBody(body).meshes.tank.visible, false, 'the muscle map and the shadow stay bare');
});
test('without its file he is bare, and nothing breaks', () => { const him = makeBody({ ...body, tank: null }, { outfit: 'tank' }); assert.equal(him.meshes.tank, undefined); him.wear('bare'); });
test('the tank keeps clear of the colors that teach, and says no word', () => {
  assert.deepEqual(Object.keys(TOPS), ['tank', 'bare']); assert.equal(outfit('bare').top, null); assert.equal(outfit('tank').shorts, outfit().shorts);
  const [r, g, b] = [16, 8, 0].map((s) => (TANK.cloth >> s) & 255); assert.ok(b > g && g > r && b < 110, 'dark, and more blue than green'); assert.notEqual(TANK.mark, COLOR.work);
});
test('"can I choose?" a tank until somebody says bare; the word stays on the phone, and the pictures follow it', async () => {
  const { setWears, wears } = await import('../../src/strength/wears.js'), { stillUrl, bigUrl } = await import('../../src/strength/stills.js'), { TOPS } = await import('../../src/lifter3d/outfits.js');
  assert.equal(setWears(null), 'tank'); assert.equal(setWears('cape'), 'tank'); assert.match(stillUrl('row'), /stills\/row-far\.webp$/);
  assert.equal(setWears('bare'), 'bare'); assert.equal(wears(), 'bare'); assert.match(stillUrl('row'), /stills\/bare\/row-far\.webp$/); assert.match(bigUrl('row'), /stills\/bare\/big\/row-far\.webp$/);
  assert.deepEqual(Object.keys(TOPS), ['tank', 'bare']); setWears(null);
  const { StrengthStore } = await import('../../src/strength/store.js'), kept = new Map(), box = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v), removeItem: (k) => kept.delete(k) };
  new StrengthStore(box).setPrefs({ top: 'bare' }); assert.equal(new StrengthStore(box).data.top, 'bare');
});
test('"where do I change it?" in the lifting settings, under a heading that says whose it is, before the gear', async () => {
  const { readFileSync } = await import('node:fs'), page = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), panel = page.slice(page.indexOf('id="settings-panel"'));
  assert.match(panel, /<h2 id="top-title">Your lifter<\/h2>\s*<div id="top" class="st-seg" role="radiogroup" aria-labelledby="top-title">/); assert.ok(panel.indexOf('id="top"') < panel.indexOf('id="kit"'));
});

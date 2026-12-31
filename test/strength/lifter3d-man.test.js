/**
 * The film man on the app's own bones: does he wear what the app says, does he go away again, and does a workout still start without him?
 * For most of it he is put together here out of the app's own body: same shape, same bones, packed the way his files are.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { body } from '../../tools/lifter3d/measure.mjs';
import { MARK, long, points, ribbons, unfold } from '../../src/lifter3d/film-man-file.js';
import { column, pack, same, skins, sum, whole } from '../../tools/lifter3d/film-man/squeeze.mjs';
import { loadMan, makeMan } from '../../src/lifter3d/film-man.js';
import { filmed, tryBoth, each, calmly, FILMED } from '../../src/lifter3d/live.js';
import { coming, early, waitOn, waitsFor, MAN_BYTES } from '../../src/lifter3d/who.js';
import { BASE, makeBody } from '../../src/lifter3d/lifter.js';
import { layers } from '../../src/lifter3d/tank-file.js';
import { OVER } from '../../src/lifter3d/tank.js';
import { FILM, TANK, TOPS, apart, outfit } from '../../src/lifter3d/outfits.js';
import { LOOK, LOOKS } from '../../src/lifter3d/looks.js';
import { ShaderChunk } from '../../src/lifter3d/vendor/three.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';

const skinIndex = body.index.slice(0, body.info.parts.skin), many = skinIndex.reduce((a, b) => Math.max(a, b), 0) + 1;
/** The app's own skin as the film man's, a scrap of shorts, eyes and three hairs. */
function pretend() {
  const pos = body.pos.slice(0, many * 3), lo = [0, 1, 2].map((a) => pos.reduce((m, v, i) => (i % 3 === a ? Math.min(m, v) : m), 9)), step = 2.2 / 65535;
  const part = (n, index) => ({ lo, step, P: Uint16Array.from(pos.slice(0, n * 3), (v, i) => Math.round((v - lo[i % 3]) / step)), N: Uint8Array.from({ length: n * 4 }, (_, i) => (i % 4 === 1 ? 255 : 128)), I: Uint16Array.from(index), Q: body.who.slice(0, n * 4), W: body.how.slice(0, n * 4), U: new Uint16Array(n * 2).fill(9) });
  const scrap = () => part(3, [0, 1, 2]), skin = { ...part(many, skinIndex), A: Uint16Array.from({ length: many }, (_, i) => i) };
  const hair = { lo, step, wide: 0.0001, P: Uint16Array.of(1, 2, 3, 40, 50, 60, 100, 100, 100, 5, 5, 5, 9, 5, 5, 9, 9, 9, 9, 12, 9), R: Uint8Array.of(1, 2, 1, 1, 1, 1, 1), S: new Uint8Array(28).fill(200), L: Uint8Array.of(3, 2, 2), C: new Uint8Array(21).fill(80), D: Uint8Array.of(10, 60, 110) };
  const parts = { skin, shorts: scrap(), white: scrap(), iris: scrap(), dome: scrap(), hair }, image = { width: 1, height: 1, data: new Uint8Array(4) };
  return { head: body.info.bones.findIndex((b) => /head/i.test(b.name)), parts, color: image, normal: image, shade: image, iris: image, pores: image, make: makeMan };
}
const LIFTS = await loadLifts(['ohp', 'curl', 'row']), drawn = (man) => man.parts.skin.geometry.index.array.length;

const again = async (man) => { const { meta, bytes } = pack(man); return { meta, bytes, man: await unfold(JSON.parse(JSON.stringify(meta)), new Uint8Array(bytes)) }; };
test('nothing is lost: his file made small gives every number back, and one that is off is named', async () => {
  const man = pretend(), { bytes, man: back } = await again(man), raw = Object.values(man.parts).flatMap((p) => Object.values(p)).reduce((a, c) => a + (c.BYTES_PER_ELEMENT ? c.byteLength : 0), 0);
  assert.deepEqual(same(man, back), []); assert.ok(gzipSync(bytes).length < raw / 3, 'and it is small');
  const p = points(back.parts.skin); assert.equal(p.length, many * 3); for (let i = 0; i < p.length; i += 97) assert.ok(Number.isFinite(p[i]));
  for (const [part, col, at] of [['skin', 'P', 5000], ['skin', 'W', 77], ['skin', 'U', 9], ['skin', 'A', 3], ['shorts', 'N', 2], ['hair', 'S', 11], ['hair', 'D', 1], ['hair', 'C', 20]]) { back.parts[part][col][at] ^= 1; assert.deepEqual(same(man, back), [part], `${part} ${col}`); back.parts[part][col][at] ^= 1; }
  back.parts.skin.I.reverse(); assert.deepEqual(same(man, back), ['skin'], 'inside out');
});
test('two versions of him that are as long as each other are never mixed', async () => {
  const one = pack(pretend()), man = pretend(); man.parts.skin.P[5000] ^= 1; const two = pack(man); assert.equal(one.bytes.length, two.bytes.length);
  await unfold(two.meta, two.bytes); await assert.rejects(unfold(two.meta, one.bytes), /two versions/); await assert.rejects(unfold({ ...one.meta, v: 1 }, one.bytes), /two versions/);
});
test('shapes that no body has come back too: a cube cut open for its picture, three walls on one edge, a loose piece, the same piece twice, the longest steps', async () => {
  const quad = (a, b, c, d) => [a, b, c, a, c, d], at = [], place = [], index = [], end = (v) => (v ? 65535 : 0);
  for (const [axis, side] of [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]]) { const n = at.length; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0]; p[axis] = end(side); p[(axis + 1) % 3] = end(u); p[(axis + 2) % 3] = end(v); at.push(p); place.push([end(u) ^ (axis * 999), end(v) ^ (side * 77)]); } index.push(...(side ? quad(n, n + 1, n + 2, n + 3) : quad(n + 3, n + 2, n + 1, n))); }
  const n = at.length; at.push([9, 9, 9], [70, 9, 9], [9, 80, 9], [9, 9, 90], [9, 60, 60]); for (let i = 0; i < 5; i++) place.push([i, 65535 - i]); index.push(n, n + 1, n + 2, n + 1, n, n + 3, n + 1, n, n + 4, n, n + 1, n + 2);
  const total = at.length, bones = Uint8Array.from({ length: total * 4 }, (_, i) => (i * 7) % 50), much = Uint8Array.from({ length: total * 4 }, (_, i) => [200, 40, 15, 0][i % 4]), key = at.map((p) => p.join()), first = key.map((k) => key.indexOf(k));
  const of = (a, wide) => Uint8Array.from({ length: total * wide }, (_, i) => a[first[Math.floor(i / wide)] * wide + (i % wide)]); // a point on a seam is the same point
  const cube = { lo: [0, 0, 0], step: 1, P: Uint16Array.from(at.flat()), N: of(Uint8Array.from({ length: total * 4 }, (_, i) => (i * 31) & 255), 4), Q: of(bones, 4), W: of(much, 4), U: Uint16Array.from(place.flat()), I: Uint16Array.from(index) };
  const { hair } = pretend().parts, man = { head: 0, parts: { cube, hair } }, { meta, man: back } = await again(man); assert.deepEqual(same(man, back), []); assert.ok(meta.parts.cube.n < total, 'a point on a seam is kept once');
});
test('the maker\'s own file is read as it was packed: big steps, and steps down', () => {
  const list = [0, 65535, 3, 40000, 65535, 0, 12, 7], low = [], high = []; for (const c of [0, 1]) for (let i = 0, was = 0; i < 4; i++) { const v = list[i * 2 + c], s = ((v - was) << 16) >> 16, z = ((s << 1) ^ (s >> 15)) & 65535; was = v; low.push(z & 255); high.push(z >> 8); }
  const b = Uint8Array.of(...low, ...high, 250, 9, 252, 1); assert.deepEqual([...column(b, [0, 4, 2, 2])], list); assert.deepEqual([...whole({ head: 1, parts: { a: { step: 2, R: [16, 4, 1, 1] } } }, b).parts.a.R], [250, 3, 255, 0]);
});
test('three hairs as ribbons, and a share of them is an even one', () => {
  const { hair } = pretend().parts, all = ribbons(hair), fewer = ribbons(hair, 0.4); assert.equal(all.I.length, (7 - 3) * 6); assert.equal(fewer.I.length, 6, 'one strand of three'); assert.ok(all.P.every(Number.isFinite) && Math.max(...all.I) === 13);
  const long = { ...hair, L: new Uint8Array(1000).fill(2), P: new Uint16Array(6000), R: new Uint8Array(2000), S: new Uint8Array(8000), C: new Uint8Array(6000), D: Uint8Array.from({ length: 1000 }, (_, i) => Math.floor(i / 10)) }, lots = ribbons(long, 0.3).T.filter((_, i) => i % 16 === 3);
  assert.equal(lots.length, 300); for (let i = 0; i < 100; i++) assert.equal(lots.filter((v) => v === i).length, 3, 'as many from every stretch of the file: near hairs stand together there');
});
test('in the tank the skin under it is gone, bare it is back, and the drawn man never shows beside him', () => {
  const him = makeBody(body, { outfit: 'tank' }), man = makeMan(pretend(), him, body), solved = perform(LIFTS.ohp, body).by(1, 0.3); him.pose(solved); man.pose();
  const { skin } = layers(skinIndex, body.tank.edge, body.pos), shown = drawn(man), left = new Set(Array.from({ length: skin.length / 3 }, (_, t) => skin.slice(t * 3, t * 3 + 3).join())); assert.ok(shown >= skin.length && shown < man.parts.skin.geometry.attributes.position.count * 6, 'less skin than he has');
  // where he bends his skin has more points than his file (film-man-bend.js): of the ones both have, he shows what the app leaves on its own body
  { const index = man.parts.skin.geometry.index.array; for (let t = 0; t < index.length; t += 3) { const three = Array.from(index.slice(t, t + 3)); if (three.every((v) => v < many)) assert.ok(left.has(three.join()), `${three} is under the tank`); } } assert.equal(him.meshes.skin.visible, false); assert.equal(him.meshes.tank.visible, true);
  him.wear('bare'); man.pose(); assert.ok(drawn(man) >= skinIndex.length); him.wear('tank'); man.pose(); assert.equal(drawn(man), shown);
});
/** What a material's own words become once ours are put in. */
const written = (material) => { const sh = { uniforms: {}, vertexShader: ShaderChunk.meshphysical_vert, fragmentShader: ShaderChunk.meshphysical_frag }; material.onBeforeCompile(sh); return sh; };
test('the tank lies over skin in every lift: skin that folds over a strap does not tear it', () => {
  const him = makeBody(body, { outfit: 'tank' }), { vertexShader } = written(him.meshes.tank.material), [, low, more] = vertexShader.match(/1\.0 - \(([\d.]+) \+ ([\d.]+) \* smoothstep/).map(Number);
  assert.ok(low >= 0.01 && low + more >= 0.04, `${low} m on the trunk, ${low + more} m at the straps: at 4 mm the overhead press tore on both men`); assert.ok(low + more < 0.06, 'more, and it would show through a neck');
  assert.match(OVER('0.01'), /gl_Position\.z = /); assert.doesNotMatch(OVER('0.01'), /gl_Position(\.[xyw]+)? = /, 'he keeps his place in the picture');
});
test('every line of his skin and shorts still finds its place in the three.js we ship: one that finds none would vanish without a word', () => {
  const him = makeBody(body, { outfit: 'tank' }), man = makeMan(pretend(), him, body), skin = written(man.parts.skin.material), shorts = written(man.parts.shorts.material);
  for (const words of ['vGrow = grow', 'vRest = position']) assert.ok(skin.vertexShader.includes(words), words);
  for (const words of ['cloth, smoothstep', 'open1 = sr.r', 'broadN = normalize', 'reflectedLight.directDiffuse += deep', 'specularColor *= 0.75', 'vec3 ao3', 'totalEmissiveRadiance += red']) assert.ok(skin.fragmentShader.includes(words), words);
  assert.ok(shorts.vertexShader.includes('over1') && shorts.fragmentShader.includes('float band'));
});
test('"are those shorts or a suit?" shirt, shorts and skin are three things, in lightness first, and the pair that blended would fail', () => {
  const { cloth, skin } = { ...BASE, ...LOOKS[LOOK].body }, two = (a, b) => apart(a, b)[0] >= 25;
  assert.ok(two(TANK.cloth, FILM.shorts)); assert.ok(!two(TANK.cloth, cloth), 'the navy ones he wore until Dec 29'); assert.ok(apart(FILM.shorts, skin)[1] >= 15); assert.ok(two(TANK.cloth, skin)); assert.ok(apart(FILM.shorts, FILM.waist)[0] >= 15);
  assert.deepEqual(apart(0xffffff, 0x000000).map(Math.round), [100, 100]); assert.deepEqual(apart(0x123456, 0x123456), [0, 0]); assert.ok(apart(0x00ff00, 0xff0000)[1] > 150);
  assert.equal({ ...outfit('tank'), ...FILM }.top, TOPS.tank.top, 'the choice of top stays his');
});
test('a phone that keeps up is not turned away: pictures are timed one behind the other, not with a wait after each', () => {
  // a card that needs 12 ms a picture, and 40 more every time somebody stands and waits for it
  let now = 0, asked = 0; const draw = () => { asked++; }, wait = () => { now += asked * 12 + 40; asked = 0; };
  assert.equal(each(draw, wait, 8, () => now), (8 * 12 + 40) / 8); assert.equal(each(draw, wait, 1, () => now), 52, 'one at a time it looks four times as slow');
});
test('thirty pictures a second are enough for a lift: every other one at 60, no time lost, the first and the one after a small picture at once', () => {
  const run = (by, n) => { const b = calmly(), got = Array.from({ length: n }, () => b.due(by)); return [got.filter(Boolean).length, got.reduce((x, y) => x + y, 0)]; };
  assert.equal(run(1000 / 60, 60)[0], 30); assert.equal(run(1000 / 90, 90)[0], 30); assert.ok(Math.abs(run(1000 / 47, 470)[0] - 300) <= 2, 'a page that only turns 47 times a second still gets 30, not 24'); assert.equal(run(40, 25)[0], 25, 'a slow phone draws all it can');
  assert.ok(Math.abs(run(1000 / 60, 61)[1] - 61000 / 60) < 1e-6, 'he moves by the same clock');
  const b = calmly(); assert.ok(b.due(16)); assert.equal(b.due(16), 0); b.next(); assert.equal(b.due(4), 20);
});
test('he grows as the body under him does, and goes away without a trace', () => {
  const him = makeBody(body, { outfit: 'bare' }), man = makeMan(pretend(), him, body), at = man.parts.skin.geometry.attributes.position.array, was = at.slice();
  him.grown({ chest: 1 }); man.grown(); let far = 0; for (let i = 0; i < many * 3; i++) far = Math.max(far, Math.abs(at[i] - was[i] - (him.flesh.pos[i] - body.pos[i]))); assert.ok(far < 1e-6); assert.ok(at.some((v, i) => Math.abs(v - was[i]) > 0.001), 'his chest is bigger');
  man.off(); assert.equal(man.group.parent, null); assert.equal(him.meshes.skin.visible, true);
});
test('"does my workout still start?" without his files, or with a broken one, there is no film man and nothing throws', async () => {
  const real = globalThis.fetch; try {
    globalThis.fetch = async () => new Response('', { status: 404 }); assert.equal(await loadMan('phone'), null);
    globalThis.fetch = async () => { throw new Error('no network'); }; assert.equal(await loadMan('laptop'), null);
    globalThis.fetch = async () => new Response('<html>'); assert.equal(await loadMan('phone'), null);
  } finally { globalThis.fetch = real; }
});
test('his two files belong together, in both sizes: one left over from an older version is no film man, never a garbled one', async () => {
  const read = (f) => readFileSync(new URL(`../../src/lifter3d/man/${f}`, import.meta.url)), real = globalThis.fetch;
  for (const size of ['phone', 'laptop']) assert.equal(gunzipSync(read(`${size}/shape.bin`)).length, long(JSON.parse(read(`${size}/shape.json`))) + MARK, size);
  for (const size of ['phone', 'laptop']) { const meta = JSON.parse(read(`${size}/shape.json`)); assert.equal(sum(await unfold(meta, new Uint8Array(gunzipSync(read(`${size}/shape.bin`))))), meta.sum, 'read as it was written: a changed guess needs new files (squeeze.mjs)');
    assert.equal(skins(fileURLToPath(new URL(`../../src/lifter3d/man/${size}`, import.meta.url))), meta.skins, 'a new picture on him goes through squeeze.mjs too, or the pictures made ahead stay old'); }
  try { globalThis.createImageBitmap = async () => ({ width: 1, height: 1 });
    const from = (json) => async (url) => new Response(read(/shape\.json$/.test(url) ? json : String(url).split('/man/')[1]));
    globalThis.fetch = from('phone/shape.json'); assert.ok(await loadMan('phone')); assert.equal(await loadMan('phone', undefined, () => true), null, 'here, but too late'); globalThis.fetch = from('laptop/shape.json'); assert.equal(await loadMan('phone'), null);
  } finally { globalThis.fetch = real; delete globalThis.createImageBitmap; }
});
test('his files are fetched once, however early they were begun, and never for the drawn man', async () => {
  const asked = [], load = async (size) => { asked.push(size); return { size, n: asked.length }; };
  early('phone', true, load); early('phone', true, load); assert.deepEqual(asked, ['phone']);
  assert.deepEqual(await coming(true, 'phone', load)(Infinity), { size: 'phone', n: 1 }); assert.equal(asked.length, 1, 'the ones already on their way');
  assert.deepEqual(await coming(true, 'phone', load)(Infinity), { size: 'phone', n: 2 }, 'a second stage gets its own'); early('laptop', false, load); assert.equal(await coming(false, 'laptop', load)(Infinity), null); assert.equal(asked.length, 2);
  let late; const his = coming(true, 'laptop', (_, l) => { late = l; return new Promise(() => {}); }); assert.equal(late(), false); assert.equal(await his(5), null, 'too slow a line: the drawn man, in time'); assert.equal(late(), true, 'and nobody works out the other one beside him');
});
test('on a line that can\'t bring him in time nobody waits for him: the body before him says how fast it is', () => {
  const body = (sec, transferSize = 290000) => [{ name: 'https://x/src/lifter3d/body/body.bin?v=1', requestStart: 1000, responseEnd: 1000 + sec * 1000, transferSize }];
  for (const size of ['phone', 'laptop']) {
    assert.equal(waitOn(size, body(12)), 0, `${size}: a slow line`); assert.equal(waitOn(size, body(0.4)), waitsFor(size), `${size}: a quick one`);
    assert.equal(waitOn(size, body(12, 0)), waitsFor(size), 'the body was kept from last time, so is he'); assert.equal(waitOn(size, []), waitsFor(size), 'nothing known');
    const dir = fileURLToPath(new URL(`../../src/lifter3d/man/${size}/`, import.meta.url)), all = readdirSync(dir).reduce((a, f) => a + statSync(dir + f).size, statSync(`${dir}../pores.webp`).size);
    assert.ok(Math.abs(MAN_BYTES[size] / all - 1) < 0.1, `${size}: his files are ${all} bytes, and the page reckons with ${MAN_BYTES[size]}`);
  }
  assert.equal(waitOn('phone', body(4.8)), 0, 'a page tester\'s slow phone network, 60 KB a second'); assert.equal(waitOn('phone', body(1)), waitsFor('phone'));
});
test('too slow with him, the drawn man is tried before the flat figure; fast enough, nobody swaps', async () => {
  const run = async (list, most, can = true) => { let swaps = 0, n = 0; const ms = await tryBoth(async () => list[n++], most, () => { if (!can || swaps) return false; swaps++; return true; }); return [ms, swaps, n]; };
  assert.deepEqual(await run([60, 12], 34), [12, 1, 2]); assert.deepEqual(await run([20], 34), [20, 0, 1]); assert.deepEqual(await run([34], 34), [34, 0, 1], 'just fast enough'); assert.deepEqual(await run([60], 34, false), [60, 0, 1], 'already the drawn one'); assert.deepEqual(await run([900], undefined), [900, 0, 1], 'a check that asks for him however slow');
});
test('he is on for everybody, and the address turns either man on for one page', () => {
  assert.equal(FILMED, true); assert.equal(filmed(''), true); assert.equal(filmed('?man=drawn'), false); assert.equal(filmed('?man=film'), true); assert.equal(filmed('?man=drawn', true), false); assert.equal(filmed('?lifter=3d', true), true); assert.equal(filmed('?man=toString', false), false);
});

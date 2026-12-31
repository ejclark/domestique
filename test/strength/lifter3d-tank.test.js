/** The tank: does skin ever come through it, in any lift, at any moment? And does he change between tank and bare on the spot? */
import test from 'node:test';
import assert from 'node:assert/strict';
import { body } from '../../tools/lifter3d/measure.mjs';
import { layers, shares } from '../../src/lifter3d/tank-file.js';
import { MAY, wears } from '../../tools/lifter3d/tank/wears.mjs';
import { TANK, TOPS, outfit } from '../../src/lifter3d/outfits.js';
import { makeBody, COLOR } from '../../src/lifter3d/lifter.js';
import { perform } from '../../src/lifter3d/lifts/move.js';
import { loadLifts } from '../../src/lifter3d/lifts/index.js';
import { MOVED } from '../../src/strength/in3d.js';

const LIFTS = await loadLifts(MOVED), { off, edge } = body.tank, skinIndex = body.index.slice(0, body.info.parts.skin), { cloth, skin } = layers(skinIndex, edge, body.pos);
const all = [...new Set([...cloth])], short = (list) => list.filter((x) => !x.ok).map((x) => `${x.id} ${Math.round(x.least * 100)}% ${Math.round(x.sinks * 1000)} ${Math.round(x.off * 1000)} mm`);

test('"why is his strap gone?" in every lift both straps stay one band from chest to back, on him and not in him', async () => { const list = await wears({ moments: 5, near: 4 }); assert.equal(list.length, MOVED.length); assert.deepEqual(short(list), []); });
test('that check catches the shirt it was made for: with the skin\'s own shares the strap shrinks to half overhead', async () => {
  const [ohp, triceps, curl] = await wears({ ids: ['ohp', 'triceps', 'split-squat'], own: false, moments: 5, near: 4 }); assert.ok(!ohp.ok && ohp.least < 0.6, `${ohp.least}`); assert.ok(!triceps.ok && triceps.sinks > MAY.sinks); assert.ok(curl.ok, 'arms down it always sat well');
});
test('its shares stay whole, leave the arm out, and end where the skin\'s own begin', () => {
  const cut = shares(body, cloth), arm = body.info.bones.map((b) => /^(cap|upperarm|delt|trap|neck)/.test(b.name));
  for (const i of all) { let sum = 0; for (let k = 0; k < 4; k++) { sum += cut.how[i * 4 + k]; if (body.pos[i * 3 + 1] > 1.2) assert.ok(!(arm[cut.who[i * 4 + k]] && cut.how[i * 4 + k]), `point ${i} goes with the arm`); } assert.equal(sum, body.how.slice(i * 4, i * 4 + 4).reduce((a, b) => a + b, 0) === 255 || body.pos[i * 3 + 1] > 1.15 ? 255 : sum); }
  const low = all.filter((i) => body.pos[i * 3 + 1] < 1.15); assert.ok(low.length > 100); for (const i of low) assert.deepEqual([...cut.who.slice(i * 4, i * 4 + 4)], [...body.who.slice(i * 4, i * 4 + 4)]);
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
  assert.match(panel, /<h2 id="top-title">Your lifter<\/h2>\s*<div id="top" class="st-seg" role="radiogroup" aria-labelledby="top-title">/); assert.ok(panel.indexOf('id="top"') < panel.indexOf('id="gear-set"'));
});

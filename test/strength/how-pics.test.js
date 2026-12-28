/** "When I tap a lift, is it the same man as on the list?" Every step of every how-to page shows the 3D lifter (src/strength/how-pics.js), and shows what he really does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { MOVED } from '../../src/strength/in3d.js';
import { HOW } from '../../src/lifter3d/how/index.js';
import { DAYS } from '../../src/strength/program.js';
import { moveFor } from '../../src/strength/technique.js';
import { cardsOf, farCard } from '../../src/strength/card.js';
import { howPic, howFilm, standIn, closer } from '../../src/strength/how-pics.js';
import { filesOf } from '../../tools/lifter3d/how/scenes.js';
import { stale } from '../../tools/lifter3d/how.mjs';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { setWears, wears, wearsSaved } from '../../src/strength/wears.js';
import { file as loopFile, hasLoop } from '../../src/lift-loop.js';

/** Which sets are drawn. */
const MADE = ['tank', 'bare'];
const DIR = new URL('../../src/lifter3d/how/', import.meta.url), SETS = MADE.map((top) => (top === 'tank' ? DIR : new URL(`${top}/`, DIR)));
/** Steps that have their words alone, on purpose: nothing true to show yet. */
/** The days whose lifts have all their pictures. The others follow; until then they have the one from the list. */
const DONE = ['f3a', 'u4a', 'l4a'], his = [...new Set(DONE.flatMap((d) => DAYS[d].items.map((i) => i.ex)))];
const WORDS = { 'cs-row': ['finish'], 'face-pull': ['finish', 'mistake'], 'calf-raise-bw': ['mistake'] };

setWears(MADE[0]);
test('every lift has the 3D lifter on its how-to page, and the days that are done every step of it', () => {
  for (const id of MOVED) assert.match(howPic(id, farCard(moveFor(id))), /lifter3d\/(how|stills)\//, id);
  for (const id of his) assert.deepEqual(cardsOf(moveFor(id)).filter((c) => !howPic(id, c)), WORDS[id] ?? [], id);
});
test('no drawing can stand on the page: nothing there draws one, whether a picture comes or not', () => {
  const src = readFileSync(new URL('../../src/strength/technique-ui.js', import.meta.url), 'utf8'), sheet = src.slice(src.indexOf('function face('), src.indexOf('The lift whose sheet is up'));
  assert.ok(sheet.length > 1000); assert.doesNotMatch(sheet, /cardSvg|waySvg|flat\(|<svg/);
  assert.match(src, /'st-how'\) told\(n\)/, 'a picture that never comes leaves the words');
});
test('each picture shows what he does today, in the tank and bare, and none is left over (else: node tools/lifter3d/how.mjs)', async () => {
  for (const top of MADE) assert.deepEqual(await stale(top), [], top);
  const body = await readBody(); for (const id of Object.keys(HOW)) assert.deepEqual(HOW[id].steps, await filesOf(id, body), id);
  for (const dir of SETS) assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith('.webp')).sort(), [...new Set(Object.values(HOW).flatMap((l) => Object.values(l.steps)))].map((f) => `${f}.webp`).sort());
});
test('every lift moves on its how-to page: a rep on a tap, or the loop from two sides, in the tank and bare', () => {
  assert.deepEqual(MOVED.filter((id) => !hasLoop(id, { view: 'angles' }) && !howFilm(id)), []);
  for (const dir of SETS) for (const id of Object.keys(HOW)) if (HOW[id].film) assert.ok(statSync(new URL(`${id}.mp4`, dir)).size > 10_000, id);
});
test('light on a phone: a page of pictures under 250 KB, a film under 400 KB and only on a tap', () => {
  for (const dir of SETS) { const size = (f) => statSync(new URL(f, dir)).size;
  for (const id of Object.keys(HOW)) { assert.ok([...new Set(Object.values(HOW[id].steps))].reduce((a, f) => a + size(`${f}.webp`), 0) < 250_000, id); if (HOW[id].film) assert.ok(size(`${id}.mp4`) < 400_000, `${id} film`); } }
  assert.match(howPic('rdl', 'start'), /loading="lazy"/);
});
test('bare is followed on the how-to too: pictures, the moving rep and the loop, and only that set is asked for', () => {
  const all = () => [howPic('rdl', 'start'), howFilm('rdl'), standIn(moveFor('rdl'), 0.2), loopFile('row-angles', 'mp4'), loopFile('row-side', 'webp')];
  setWears('bare'); for (const x of all()) assert.match(x, /\/bare\//); setWears(null); for (const x of all()) assert.doesNotMatch(x, /\/bare\//);
  const kept = (v) => ({ getItem: () => v }); assert.equal(wearsSaved(kept('{"top":"bare"}')), 'bare', 'the front page reads what the lifting settings kept'); assert.equal(wearsSaved(kept('{oops')), 'tank'); assert.equal(wearsSaved(kept(null)), 'tank'); assert.equal(wears(), 'tank');
  for (const f of ['today/main.js', 'apps/main.js']) assert.match(readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8'), /setWears\(store\.data\.top\)|wearsSaved\(phone\)/, f);
});
test('wherever else a lift is shown he is the same man: the week, the usual weights, a weight question, the stopped screens, Today and the front page', () => {
  const src = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
  for (const f of ['strength/week-ui.js', 'strength/usual-ui.js', 'strength/ask-ui.js', 'strength/still-ui.js', 'strength/live-ui.js', 'today/lift.js', 'apps/list.js']) assert.doesNotMatch(src(f), /cardSvg|waySvg/, f);
  for (const f of ['strength/week-ui.js', 'strength/ask-ui.js', 'strength/still-ui.js', 'today/lift.js', 'apps/list.js']) assert.match(src(f), /stillPic\(/, f);
});
test('a set or a rest where he can\'t be drawn live shows his picture, and it changes at the turn', () => {
  for (const id of MOVED) { const up = standIn(moveFor(id), 0.2), far = standIn(moveFor(id), 0.8); assert.match(up, /^<svg [^>]*>.*<image /, id); assert.doesNotMatch(up, /<path|<circle/); if (HOW[id]) { assert.notEqual(up, far, id); assert.match(far, new RegExp(`how/(bare/)?${id}-start\\.webp"[^>]*opacity="0"`)); } }
  const page = readFileSync(new URL('../../src/strength/technique-ui.js', import.meta.url), 'utf8'), demo = page.slice(page.indexOf('export function showDemo'));
  assert.match(demo, /standsStill\(\)\) \{ host\.innerHTML = [^;]*standIn\(move, 1\)/); assert.match(demo, /real = standIn\(move, k\)/);
});
test('a laptop looks at him closer, and all of him stays in the picture: one box for all of a lift\'s pictures', () => {
  for (const [id, { box: [x, y, w, h] }] of Object.entries(HOW)) { // the box lies in the picture, and it is no guess: a lifter fills a fair part of it
    assert.ok(x - w / 2 > -0.002 && x + w / 2 < 1.002 && y - h / 2 > -0.002 && y + h / 2 < 1.002, id); assert.ok(w > 0.3 && h > 0.5, id);
  }
  assert.equal(closer('db-squat', 7).rows, 1, 'a standing lift: all steps abreast, so he has the height of the page'); assert.equal(closer('push-up', 6).rows, 2, 'a lying one: two rows, so he has the width');
  assert.match(closer('nobody', 7).style, /--bw: 1; --bh: 1/, 'a lift with no box is seen whole');
});

/** "When I tap a lift, is it the same man as on the list?" Every step of every how-to page shows the 3D lifter (src/strength/how-pics.js), and shows what he really does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { MOVED } from '../../src/strength/in3d.js';
import { HOW } from '../../src/lifter3d/how/index.js';
import { DAYS } from '../../src/strength/program.js';
import { moveFor } from '../../src/strength/technique.js';
import { cardsOf, farCard } from '../../src/strength/card.js';
import { howPic } from '../../src/strength/how-pics.js';
import { filesOf } from '../../tools/lifter3d/how/scenes.js';
import { stale } from '../../tools/lifter3d/how.mjs';
import { readBody } from '../../tools/lifter3d/body.mjs';

const DIR = new URL('../../src/lifter3d/how/', import.meta.url), files = readdirSync(DIR);
/** Steps that have their words alone, on purpose: nothing true to show yet. */
/** The days whose lifts have all their pictures. The others follow; until then they have the one from the list. */
const DONE = ['f3a', 'u4a', 'l4a'], his = [...new Set(DONE.flatMap((d) => DAYS[d].items.map((i) => i.ex)))];
const WORDS = { 'cs-row': ['finish'], 'face-pull': ['finish', 'mistake'], 'calf-raise-bw': ['mistake'] };

test('every lift has the 3D lifter on its how-to page, and the days that are done every step of it', () => {
  for (const id of MOVED) assert.match(howPic(id, farCard(moveFor(id))), /lifter3d\/(how|stills)\//, id);
  for (const id of his) assert.deepEqual(cardsOf(moveFor(id)).filter((c) => !howPic(id, c)), WORDS[id] ?? [], id);
});
test('no drawing can stand on the page: nothing there draws one, whether a picture comes or not', () => {
  const src = readFileSync(new URL('../../src/strength/technique-ui.js', import.meta.url), 'utf8'), sheet = src.slice(src.indexOf('function face('), src.indexOf('The lift whose sheet is up'));
  assert.ok(sheet.length > 1000); assert.doesNotMatch(sheet, /cardSvg|waySvg|flat\(|<svg/);
  assert.match(src, /'st-how'\) told\(n\)/, 'a picture that never comes leaves the words');
});
test('each picture shows what he does today, none is left over (else: node tools/lifter3d/how.mjs)', async () => {
  assert.deepEqual(await stale(), []);
  const body = await readBody(); for (const id of Object.keys(HOW)) assert.deepEqual(HOW[id].steps, await filesOf(id, body), id);
  assert.deepEqual(files.filter((f) => f.endsWith('.webp')).sort(), [...new Set(Object.values(HOW).flatMap((l) => Object.values(l.steps)))].map((f) => `${f}.webp`).sort());
});
test('light on a phone: a page of pictures under 250 KB, a film under 400 KB and only on a tap', () => {
  const size = (f) => statSync(new URL(f, DIR)).size;
  for (const id of Object.keys(HOW)) { assert.ok([...new Set(Object.values(HOW[id].steps))].reduce((a, f) => a + size(`${f}.webp`), 0) < 250_000, id); if (HOW[id].film) assert.ok(size(`${id}.mp4`) < 400_000, `${id} film`); }
  assert.match(howPic('rdl', 'start'), /loading="lazy"/);
});

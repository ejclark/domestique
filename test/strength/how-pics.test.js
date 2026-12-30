/** "When I tap a lift, is it the same man as on the list?" Every step of every how-to page shows the 3D lifter (src/strength/how-pics.js), and shows what he really does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { MOVED } from '../../src/strength/in3d.js';
import { HOW } from '../../src/lifter3d/how/index.js';
import { DAYS } from '../../src/strength/program.js';
import { moveFor } from '../../src/strength/technique.js';
import { cardsOf, farCard } from '../../src/strength/card.js';
import { howUrl, standIn, wrongIn } from '../../src/strength/how-pics.js';
import { momentsOf, shownOf } from '../../tools/lifter3d/how/scenes.js';
import { stale } from '../../tools/lifter3d/how.mjs';
import { readBody } from '../../tools/lifter3d/body.mjs';
import { avoids } from '../../src/strength/part-film.js';
import { setWears } from '../../src/strength/wears.js';
import { file as loopFile, hasLoop } from '../../src/lift-loop.js';

/** Which sets are drawn. */
const MADE = ['tank', 'bare'];
const DIR = new URL('../../src/lifter3d/how/', import.meta.url), SETS = MADE.map((top) => (top === 'tank' ? DIR : new URL(`${top}/`, DIR)));
/** Steps that have their words alone, on purpose: nothing true to show yet. */
/** The days whose lifts have all their pictures. The others follow; until then they have the one from the list. */
const DONE = ['f3a', 'u4a', 'l4a'], his = [...new Set(DONE.flatMap((d) => DAYS[d].items.map((i) => i.ex)))];
const WORDS = { 'cs-row': ['finish'], 'face-pull': ['finish', 'mistake'], 'calf-raise-bw': ['mistake'] };

setWears(MADE[0]);
test('every lift has the 3D lifter on its how-to page, and the days that are done both ends of the rep and the mistake', () => {
  for (const id of MOVED) assert.match(howUrl(id, farCard(moveFor(id))), /lifter3d\/(how|stills)\//, id);
  for (const id of his) assert.deepEqual(['start', farCard(moveFor(id)), 'mistake'].filter((c) => !howUrl(id, c)), (WORDS[id] ?? []).filter((c) => c === 'mistake'), id);
});
test('no drawing can stand on the page: nothing there draws one, whether a picture comes or not', () => {
  const src = readFileSync(new URL('../../src/strength/technique-ui.js', import.meta.url), 'utf8'), sheet = src.slice(src.indexOf('let shows = '), src.indexOf('The lift whose sheet is up'));
  assert.ok(sheet.length > 1000); assert.doesNotMatch(sheet, /cardSvg|waySvg|flat\(|<svg/);
  assert.match(src, /'st-how'\) e\.target\.remove\(\)/, 'a picture that never comes leaves the words');
});
test('each picture shows what he does today, in the tank and bare, and none is left over (else: node tools/lifter3d/how.mjs)', async () => {
  for (const top of MADE) assert.deepEqual(await stale(top), [], top);
  const body = await readBody(); for (const id of Object.keys(HOW)) assert.deepEqual(HOW[id].steps, await shownOf(id, body), id);
  for (const dir of SETS) assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith('.webp')).sort(), [...new Set(Object.entries(HOW).flatMap(([id, l]) => [...Object.values(l.steps), ...(l.pair ? [`${id}-pair`] : [])]))].map((f) => `${f}.webp`).sort());
});
test('Q: "Rounding your back, it says. Is that what he does?" the back is bent, and his hips and knees are where the good rep has them', async () => {
  const body = await readBody(), rounds = Object.keys(HOW).filter((id) => avoids(id) === 'Rounding your back'); assert.ok(rounds.includes('rdl'));
  const q = (s, name) => s.bones[body.info.bones.findIndex((x) => x.name === name)].q, bend = (s) => (2 * Math.acos(Math.min(1, Math.abs(q(s, 'spine01').reduce((a, v, k) => a + v * q(s, 'spine05')[k], 0)))) * 180) / Math.PI;
  for (const id of rounds) {
    const far = farCard(moveFor(id)), m = await momentsOf(id, body, { cards: [far, 'mistake'] }), [good, bad] = [m[far].solved, m.mistake.solved];
    assert.ok(bend(bad) > bend(good) + 40, `${id}: ${bend(good)} to ${bend(bad)}`);
    for (const s of ['L', 'R']) assert.ok(Math.abs(bad.off[s].kneeBend - good.off[s].kneeBend) < 6, `${id} knee: ${good.off[s].kneeBend} to ${bad.off[s].kneeBend}`);
    assert.match(wrongIn(moveFor(id)), /rounding your back/, 'read aloud, the picture has the same words');
  }
});
test('every lift moves on its how-to page: a rep from its own side, or from two, in the tank and bare', () => {
  assert.deepEqual(MOVED.filter((id) => !hasLoop(id, { view: 'angles' }) && !hasLoop(id, { view: 'rep' })), []);
  for (const dir of SETS) for (const id of Object.keys(HOW)) if (HOW[id].film) assert.ok(statSync(new URL(`${id}.mp4`, dir)).size > 10_000, id);
});
test('light on a phone: a page of pictures under 250 KB, a film under 400 KB, one that holds him twice under 600', () => {
  for (const dir of SETS) { const size = (f) => statSync(new URL(f, dir)).size;
  for (const id of Object.keys(HOW)) { assert.ok([...new Set(Object.values(HOW[id].steps))].reduce((a, f) => a + size(`${f}.webp`), 0) < 250_000, id); if (HOW[id].film) assert.ok(size(`${id}.mp4`) < 400_000, `${id} film`); if (HOW[id].pair) { assert.ok(size(`${id}-pair.mp4`) < 600_000, `${id} pair`); assert.ok(size(`${id}-pair.webp`) < 40_000); } } }
});
test('bare is followed on the how-to too: pictures, the moving rep and the loop, and only that set is asked for', () => {
  const all = () => [howUrl('rdl', 'start'), loopFile('rdl-rep', 'mp4'), loopFile('rdl-rep', 'webp'), standIn(moveFor('rdl'), 0.2), loopFile('row-angles', 'mp4'), loopFile('row-side', 'webp')];
  setWears('bare'); for (const x of all()) assert.match(x, /\/bare\//); setWears(null); for (const x of all()) assert.doesNotMatch(x, /\/bare\//);
  assert.match(readFileSync(new URL('../../src/today/main.js', import.meta.url), 'utf8'), /setWears\(store\.data\.top\)/);
});
test('wherever else a lift is shown he is the same man: the week, the usual weights, a weight question, the stopped screens, and Today', () => {
  const src = (f) => readFileSync(new URL(`../../src/${f}`, import.meta.url), 'utf8');
  for (const f of ['strength/week-ui.js', 'strength/usual-ui.js', 'strength/ask-ui.js', 'strength/still-ui.js', 'strength/live-ui.js', 'today/lift.js']) assert.doesNotMatch(src(f), /cardSvg|waySvg/, f);
  for (const f of ['strength/week-ui.js', 'strength/ask-ui.js', 'strength/still-ui.js', 'today/lift.js']) assert.match(src(f), /stillPic\(/, f);
});
test('a set or a rest where he can\'t be drawn live shows his picture, and it changes at the turn', () => {
  for (const id of MOVED) { const up = standIn(moveFor(id), 0.2), far = standIn(moveFor(id), 0.8); assert.match(up, /^<svg [^>]*>.*<image /, id); assert.doesNotMatch(up, /<path|<circle/); if (HOW[id]) { assert.notEqual(up, far, id); assert.match(far, new RegExp(`how/(bare/)?${id}-start\\.webp"[^>]*opacity="0"`)); } }
  const page = readFileSync(new URL('../../src/strength/technique-ui.js', import.meta.url), 'utf8'), demo = page.slice(page.indexOf('export function showDemo'));
  assert.match(demo, /standsStill\(\)\) \{ host\.innerHTML = [^;]*standIn\(move, 1\)/); assert.match(demo, /real = standIn\(move, k\)/);
});

/** The body map on the page: the row, taps on the names and on the figure itself, and a picked area through the coach to what is saved. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byId, storage, nothingHurts } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { BOX } from '../../src/strength/body-map.js';

const T0 = new Date(2026, 11, 23, 7, 30).getTime();
const saved = (name, sets) => ({ name, sets });
storage.set(KEY, JSON.stringify({ buddy: false, watch: false, startAt: T0 - 7 * 864e5, sessions: [
  { dayId: 'f3b', at: T0 - 2 * 864e5, coached: true, lifts: [saved('Dumbbell hip thrust', '3 × 10, 10, 10 at 25 lb'), saved('Incline dumbbell press', '3 × 10, 10, 10 at 15 lb each hand'), saved('Seated dumbbell shoulder press', '3 × 9, 9, 9 at 15 lb each hand'), saved('Dumbbell kickback', '2 × 12, 12 at 5 lb'), saved('Goblet squat', '3 × 10, 10, 10 at 25 lb dumbbell')] },
] }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: T0 });
await import('../../src/strength/main.js');

const $ = (id) => byId[id];
const kept = () => JSON.parse(storage.get(KEY));
const lit = () => Object.keys({ back: 1, shoulders: 1, chest: 1, arms: 1, core: 1, legs: 1 }).filter((a) => $(`body-${a}`).attrs['aria-pressed'] === 'true');
/** A thumb on the figure, drawn 180 x 366 at (100, 50) on the page: x and y in the figure's own units. */
$('body-fig').getBoundingClientRect = () => ({ left: 100, top: 50, width: BOX.w, height: BOX.h });
const thumb = (x, y) => { for (const fn of $('body-fig').listeners.click) fn({ clientX: 100 + x - BOX.x, clientY: 50 + y - BOX.y }); };

test('the row says which area has had the least of its share, and opens the map with it picked, seen from behind', () => {
  assert.equal($('body-row-title').textContent, 'Pick what to work ›');
  assert.equal($('body-row-sub').textContent, 'Next to fill in: back');
  $('body-row').click();
  assert.equal($('body').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.deepEqual(lit(), ['back']);
  assert.equal($('body-pick').textContent, 'Back is next to fill in');
  assert.equal($('body-line').textContent, '0 of 9 planned sets in the last 7 days.');
  assert.match($('body-fig').innerHTML, /from behind/);
  assert.equal($('body-go').childElementCount, 3, 'each lift by itself, and both');
  assert.deepEqual([$('body-back').dataset.far, $('body-chest').dataset.far], ['false', 'true'], 'the chest is on the other side now');
});

test('the names and the body itself both pick; turning shows the other side; the core has lifts of its own', () => {
  $('body-chest').click();
  assert.deepEqual(lit(), ['chest']);
  assert.match($('body-fig').innerHTML, /from the front/, 'the chest shows from the front');
  thumb(80, 215);
  assert.deepEqual(lit(), ['legs']);
  thumb(100, 135);
  assert.deepEqual(lit(), ['core']);
  assert.equal($('body-line').textContent, 'Not part of your week: extra, whenever you like.');
  assert.equal($('body-go').childElementCount, 3);
  $('body-turn').click();
  thumb(85, 120);
  assert.deepEqual(lit(), ['back']);
  $('body-close').click();
  assert.equal($('body').hidden, true);
  assert.equal($('pick').hidden, false);
});

test('one lift runs with the coach, is saved with its sets, fills the map, and Day C is still next', () => {
  const next = $('start').textContent;
  $('body-row').click();
  assert.match($('body-go').children[0].textContent, /^One-arm dumbbell rowStart, 10 min$/);
  assert.match($('body-go').children[1].textContent, /^Chest-supported rowStart, \d+ min$/);
  assert.match($('body-go').children[2].textContent, /^Start both, \d+ min$/);
  $('body-go').children[0].click();
  nothingHurts(mock);
  assert.equal($('body').hidden, true);
  assert.equal($('live').hidden, false);
  for (let k = 0; k < 300 && $('summary').hidden; k++) {
    for (let t = 0; t < 1000; t += 250) mock.timers.tick(250);
    if (!$('done').hidden) $('done').click();
    else if ($('live').dataset.screen === 'rest') $('skip').click();
    else if (!$('ask').hidden) $('rir-row').children[2].click();
  }
  const s = kept().sessions[0];
  assert.deepEqual([s.dayId, s.name, s.lifts.length, s.lifts[0].done, s.lifts[0].ex], [null, 'Back', 1, 3, s.lifts[0].ex]);
  $('again').click();
  assert.equal($('start').textContent, next);
  assert.doesNotMatch($('body-row-sub').textContent, /back/, 'the back has had some now');
});

test('"I did it without the coach" fills the map too', () => {
  $('mark').click();
  assert.ok(kept().sessions[0].lifts.length > 4);
  assert.match(kept().sessions[0].lifts[0].sets, /planned$/);
});

test('no button on the body page can be read as "go back": the muscle says "Back muscles", turning the figure says "Turn around"', () => {
  const html = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), sheet = html.slice(html.indexOf('<section id="body"'), html.indexOf('</section>', html.indexOf('<section id="body"')));
  const names = [...sheet.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)].map((m) => m[1].replace(/<[^>]+>/g, '').trim());
  assert.ok(names.includes('Back muscles') && names.includes('Turn around')); assert.deepEqual(names.filter((n) => /\bback\b/i.test(n)), ['Back muscles']);
});

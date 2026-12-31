/**
 * The first screen of Lifting on a phone held upright. Eric, Dec 29: "There is way to much text on the main page, before users can see the thumbnails", then his pick, "C, both in one": every lift of the
 * day at once with its picture and its weight, and the one tapped has the screen. The whole page with a phone's media answers; what is seen of it: tools/e2e/lift-front.mjs. Made-up numbers.
 */
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byId, storage } from '../strength/page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { LOW, repBox } from '../../src/strength/rep-box.js';
import { HOW } from '../../src/lifter3d/how/index.js';
import { bigName, frontLine, places, rowsOf, shortLoad } from '../../src/strength/front.js';

let held = true; const turns = []; // a phone held upright, or on its side
globalThis.matchMedia = (q) => ({ get matches() { return held && /portrait/.test(q); }, addEventListener: (_, f) => { if (/portrait/.test(q)) turns.push(f); } });
const turn = (up) => { held = up; for (const f of turns) f(); };
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.parse('2026-12-29T09:14:00') });
storage.set(KEY, JSON.stringify({ days: 4, was: 3, planAt: Date.parse('2026-12-29T00:00:00'), startAt: Date.parse('2026-12-01T00:00:00'), sessions: [{ dayId: 'f3a', name: 'Day A', at: Date.parse('2026-12-27T09:00:00'), setsDone: 18, setsPlanned: 20, minutes: 40 }] }));
const { here, go, leave } = await import('../../src/strength/places.js');
await import('../../src/strength/main.js');
const $ = (id) => byId[id], css = readFileSync(new URL('../../lift-phone-start.css', import.meta.url), 'utf8');
const row = () => $('plan-row').children, tile = (ex) => $('plan').all().find((e) => e.dataset.lift === ex && e.tagName === 'BUTTON');

test('Q: "What am I doing today?" One word, the lifts in the order they come with what is done together together, and Start says how long', () => {
  assert.equal($('front-name').textContent, 'Bench');
  assert.deepEqual($('plan').children.map((li) => li.all().filter((e) => e.className === 'st-tile-name').map((e) => e.textContent)), [['1ABench press', '1BOne-arm row'], ['2AClose-grip press', '2BHammer curl'], ['3Lateral raise']]);
  assert.match($('start').dataset.min, /^2\d min$/); assert.equal($('front-date').textContent, 'Tue, Dec 29', 'the real date, no "day 1"');
  assert.equal($('plan').all().filter((e) => e.tagName === 'SELECT').length, 5, 'each with its own weight, the control the sets have');
});

test('Q: "Show me him." A tap on a lift makes it large, one in the row changes to it, and Back is the way out', () => {
  tile('hammer-curl').click();
  assert.deepEqual([here(), $('pick').dataset.one, $('front-back').hidden, $('tech').hidden], ['#lift-hammer-curl', 'hammer-curl', false, true]);
  assert.deepEqual(row().filter((b) => b.attrs['aria-current'] === 'true').map((b) => b.dataset.ex), ['hammer-curl']);
  assert.deepEqual(row().map((b) => b.children[1].textContent), ['20 lb', '20 lb', '12.5 lb', '12.5 lb', '5 lb']);
  row()[0].click(); assert.equal($('pick').dataset.one, 'db-bench');
  leave(); assert.deepEqual([here(), $('pick').dataset.one, $('front-back').hidden], ['', '', true], 'one step back, however many were looked at');
});

test('Q: "How is it done?" The large one, tapped, opens its how-to; Close is the large one again', () => {
  tile('db-bench').click(); tile('db-bench').click();
  assert.deepEqual([here(), $('tech').hidden, $('pick').hidden], ['#how-db-bench', false, true]);
  $('tech-close').click(); assert.deepEqual([here(), $('pick').dataset.one, $('pick').hidden], ['#lift-db-bench', 'db-bench', false]); leave();
});

// Eric, Dec 30: "The 'how to' button is not clickable.. the click area is an invisible area above the link". The words were the style sheet's, on a line no finger can touch.
test('Q: "Do the words How to open it?" They are a button of their own, on every lift, whether its weight can be set here or not', () => {
  const hows = $('plan').all().filter((e) => e.className === 'st-tile-how'); assert.equal(hows.length, $('plan').all().filter((e) => e.className === 'st-lift-card').length);
  for (const b of hows) { assert.deepEqual([b.tagName, b.textContent], ['BUTTON', 'How to ›']); assert.match(b.attrs['aria-label'], /^How to do it: \S/); }
  tile('db-bench').click(); hows[0].click(); assert.deepEqual([here(), $('tech').hidden], ['#how-db-bench', false]);
  $('tech-close').click(); assert.equal(here(), '#lift-db-bench'); leave();
  assert.doesNotMatch(css, /content: '[^']*›/, 'a word that looks like a button is never the style sheet\'s');
});

test('Q: "I tapped a second lift while the first was still growing: did something break?" No, the first move is cut short and that is all', async () => {
  const short = () => Promise.reject(new DOMException('Transition was skipped', 'AbortError')); // as Chrome does it; one nobody catches fails this test
  document.startViewTransition = (move) => { move(); return { ready: short(), finished: Promise.resolve() }; };
  try { tile('hammer-curl').click(); row()[0].click(); await new Promise((ok) => setImmediate(ok)); assert.equal($('pick').dataset.one, 'db-bench'); } finally { delete document.startViewTransition; leave(); }
});

test('Q: "Does + open the picture?" No: the weight changes, and the page stays as it is', () => {
  const more = () => $('plan').all().find((e) => e.dataset.aim === 'db-bench+');
  more().click(); assert.deepEqual([here(), $('pick').dataset.one, row()[0].children[1].textContent], ['', '', '22.5 lb']);
  assert.ok($('plan').textContent.includes('was 20'));
});

test('a lift that is not one of today\'s, in a link: the first screen, no empty large one', () => { go('#lift-goblet-squat'); assert.deepEqual([here(), $('pick').dataset.one], ['', '']); });

test('Q: "What is that line on top?" One thing at a time, the most pressing first, and nothing on an ordinary day', () => {
  const vm = (o = {}) => ({ days: 4, note: null, easy: { offer: false, title: 'Back after a break? Start easy' }, ...o, today: { id: 'u4a', rest: null, part: '', ...o.today } });
  const say = (v, o) => frontLine(v, o)?.say ?? null, plan = { kind: 'plan' };
  assert.equal(say(vm()), null);
  assert.equal(say(vm({ note: plan })), 'Your week is now 4 days');
  assert.equal(say(vm({ note: plan }), { left: 'Bench and rows', setsLeft: 7 }), '7 sets left');
  assert.equal(say(vm({ today: { rest: { did: 'x', when: 'tomorrow' } } })), 'Done today. Next one tomorrow');
  assert.equal(say(vm({ today: { rest: { did: '', when: 'on Monday' } } })), 'Rest day. Next one on Monday');
  assert.equal(say(vm({ note: { kind: 'miss', id: 'u4a' } })), 'Moved here from a missed day');
  assert.equal(say(vm({ note: plan }), { mic: { title: "Gym buddy can't chat", tone: 'warn' } }), "Gym buddy can't chat");
  assert.equal(frontLine(vm({ easy: { offer: true, title: 'First lift in a while? Start easy' } })).to, 'easy');
  assert.deepEqual([bigName('Thighs and calves'), bigName('Day A'), bigName('Bonus')], [['Thighs', ' and calves'], ['Day A', ''], ['Bonus', '']]);
  assert.deepEqual([rowsOf(5), rowsOf(6), rowsOf(7), rowsOf(8)], [1, 1, 2, 2]);
  assert.deepEqual([shortLoad({ load: 'band', weight: 1 }), shortLoad({ load: 'body', weight: 0 }), shortLoad({ load: 'plates', weight: 12.5 })], ['Light', 'no weight', '12.5 lb']);
});

test('Q: "Where did the rest go?" The week, its note, what to get out, the settings and the progress all stand under the lifts, and Plan goes there', () => {
  const order = (sel) => Number(new RegExp(`${sel.replace(/[.#()]/g, '\\$&')}[^{]*\\{ order: (\\d+)`).exec(css)?.[1]);
  for (const s of ['#strip', '#week-note', '#build-up', '#today-gear', '.st-rows', '.st-below']) assert.ok(order(s) > 4, s);
  assert.match($('note-title').textContent, /four short days/); assert.equal($('week-note').hidden, false);
  assert.match(css, /#today-title, #today-did, #today-next\)[^{]*\{[^}]*clip-path/, 'a screen reader still hears the day in full');
  assert.match($('front-why').textContent, /can't (chat|listen here)\. \S/, 'what is wrong with the gym buddy, and the way out of it'); assert.equal($('front-why').hidden, false);
});

test('Q: "Do his hands stay in the picture?" Every lift with films knows where its whole rep is, and a film drawn anew must be measured anew', () => {
  assert.deepEqual(Object.keys(HOW).filter((id) => !(id in LOW)), []); assert.deepEqual(Object.keys(LOW).filter((id) => !(id in HOW)), []);
  for (const id of Object.keys(HOW)) { const b = repBox(id), [x, , w] = HOW[id].box; assert.ok(b.l <= Math.max(0, x - w / 2) && b.r >= Math.min(1, x + w / 2) - 0.001 && b.t < b.low && b.low <= Math.max(b.b, LOW[id]) && LOW[id] <= b.b + 0.03, `${id} ${JSON.stringify(b)}`); }
});

test('two to a row: what is done together stays together, and one with nobody beside him has the width', () => {
  assert.deepEqual(places([2, 2, 1]), ['pair', 'pair', 'whole']); assert.deepEqual(places([1, 1, 1, 1, 1]), ['half', 'half', 'half', 'half', 'whole']); assert.deepEqual(places([1, 2, 1, 1]), ['whole', 'pair', 'half', 'half']);
});

test('Q: "I turned the phone, where are the words?" On its side the tiles are the list\'s own again, and the large ones come back upright', () => {
  const framed = () => $('plan').all().filter((e) => /st-rep/.test(e.className)).length;
  assert.equal(framed(), 5); turn(false); assert.equal(framed(), 0, 'a picture framed for the first screen lay over the names (seen Dec 29)'); turn(true); assert.equal(framed(), 5);
});

/**
 * Lifting's first screen and its days (ADR 0156). Eric, Dec 31: "I still liked when those were clickable", and on a rest day things "I want to add" or "pull into the day"; of a reset button: it "might be too much".
 * The whole page, pressed. What it looks like in every state: tools/e2e/lift-day.mts. Made-up numbers.
 */
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from '../strength/page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { K } from '../../src/saved-keys.js';
import { DAYS, resolveDay } from '../../src/strength/program.js';
import { startWeek } from '../../src/strength/start-week.js';

const MON = new Date(2027, 1, 1).getTime(), at = (n        , h = 9) => new Date(2027, 1, 1 + n, h).getTime();
const did = (dayId        , n        ) => ({ dayId, name: DAYS[dayId].name, at: at(n, 8), coached: true, setsDone: 19, setsPlanned: 19, minutes: 44, lifts: [] });
const mine = Object.fromEntries(['u4a', 'l4a', 'u4b', 'l4b', 'easy'].flatMap((id) => resolveDay(id, { kit: DEFAULT_KIT }).items).map((it) => [it.ex, { weight: it.weight, reps: it.reps, tempo: false, guess: false, last: 'hold' }])); // his own weights, so nothing has to be said about them
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: at(2) });
storage.set(KEY, JSON.stringify({ days: 4, startAt: at(-20), planAt: MON, buddy: false, gearSeen: true, usual: { at: 1, weights: {} }, lifts: mine, sessions: [did('l4a', 1), did('u4a', 0)] }));
await import('../../src/strength/main.js');
const $ = (id        ) => byId[id], text = (id        ) => $(id).textContent, kept = () => storage.get(KEY);
const week = () => $('day-week').children.map((c) => c.textContent), press = (wd        ) => $('day-week').children.find((c) => c.textContent.startsWith(wd)).control.click();
const lifts = () => $('plan').all().filter((e) => e.className === 'st-tile-go').length;
/** The workout by name in each place that says one: the title, the big word, the lit day, the button. */
const names = () => [text('today-title').split(' · ')[1], text('front-name'), $('day-week').children.find((c) => c.control.checked).textContent.slice(3), $('start').hidden ? '' : text('start').replace(/^(Start|Carry on) /, '')];
const PLAN = ['MonBench', 'TueThighs', 'WedRest', 'ThuIncline', 'FriHips', 'SatRest', 'SunRest'];

test('Q: "What is Friday?" One press on it: its name, its lifts and its minutes, and the day it is stays today', () => {
  assert.deepEqual(week(), PLAN);
  press('Fri');
  assert.match(text('today-title'), /^Friday · Hips and core · about \d+ min$/);
  assert.deepEqual([lifts() > 3, $('start').hidden, $('day-do').hidden, text('day-do')], [true, true, false, 'Do it today'], 'one button, and it says what it does');
  assert.deepEqual(names().slice(0, 3), ['Hips and core', 'Hips', 'Hips']);
  assert.equal($('day-week').children.findIndex((c) => c.control.dataset.today === 'true'), 2, 'Wednesday is still today');
});

test('Q: "I have time today. Can I do Friday\'s?" Do it today: Start has its name, the week moves on, and Undo brings it all back; nothing is saved before Start', () => {
  const was = kept();
  $('day-do').click();
  assert.deepEqual(names(), ['Hips and core', 'Hips', 'Hips', 'Hips and core']);
  assert.match(text('today-title'), /^Today, Wednesday/);
  assert.deepEqual(week().slice(0, 3), ['MonBench', 'TueThighs', 'WedHips']);
  assert.equal(week().filter((w) => /Hips/.test(w)).length, 1, 'it isn\'t due twice');
  assert.deepEqual([$('day-undo').hidden, $('day-do').hidden], [false, true]);
  press('Thu'); assert.equal($('day-undo').hidden, true, 'another day has nothing to undo'); press('Wed');
  $('day-undo').click();
  assert.deepEqual([week(), text('today-title'), $('day-undo').hidden], [PLAN, 'Today, Wednesday · Rest', true]);
  assert.equal(kept(), was);
});

test('Q: "Nothing today?" It says why, and has three to take in, each a press', () => {
  assert.equal(text('front-line'), 'A day off between workouts');
  assert.deepEqual([$('start').hidden, $('day-do').hidden, lifts(), text('day-add-title')], [true, true, 0, 'Add a workout']);
  assert.deepEqual($('day-add-list').children.map((li) => li.textContent.replace(/\d+ min$/, '')), ['Incline', 'Easy day', 'Bonus']);
  for (const [k, name] of ['Incline and curls', 'Easy day', 'Bonus'].entries()) { $('day-add-list').children[k].children[0].click(); assert.equal(text('start'), `Start ${name}`); $('day-undo').click(); }
});

test('Q: "I want Monday\'s again." A done day shows what it was, and can be done again today; a free day further on offers the same three', () => {
  press('Mon');
  assert.equal(text('today-title'), 'Monday · Bench and rows · done');
  assert.equal(text('day-do'), 'Do it again');
  $('day-do').click(); assert.equal(text('start'), 'Start Bench and rows'); $('day-undo').click();
  press('Sat'); assert.deepEqual([text('day-add-title'), $('day-add').hidden], ['Do one today', false]);
  press('Wed');
});

test('Q: "I pulled one in and started. Is it that one?" The workout that runs is the one on the button, and only now is something written down', () => {
  press('Fri'); $('day-do').click();
  const was = kept(); startWell(mock);
  assert.equal(JSON.parse(kept()).sessions.length, JSON.parse(was).sessions.length, 'no workout before a set is done');
  for (let t = 0; t < 20; t += 1) mock.timers.tick(500);
  $('done').click(); for (let t = 0; t < 8; t += 1) mock.timers.tick(500);
  assert.equal(JSON.parse(storage.get(K.liftOpen)).dayId, 'l4b');
});

test('the week: Monday to Sunday while something is left in it, the next seven days once nothing is, and a missed day keeps its name', () => {
  const cell = (n        , id             , state        ) => ({ at: new Date(2027, 1, 1 + n).getTime(), id, state }), plan = (n        ) => cell(n, 'u4a', 'plan'), off = (n        ) => cell(n, null, 'open');
  const says = (behind                           , ahead                           ) => startWeek(behind, ahead).map((r) => r.wd + (r.today ? '*' : '')).join(' ');
  assert.equal(says([cell(0, 'u4a', 'missed')], [1, 2, 3, 4, 5, 6, 7].map(plan)), 'Mon Tue* Wed Thu Fri Sat Sun');
  assert.equal(says([0, 1, 2, 3].map((n) => cell(n, 'u4a', 'done')), [4, 5, 6].map(off).concat([7, 8, 9, 10].map(plan))), 'Fri* Sat Sun Mon Tue Wed Thu');
  assert.equal(startWeek([cell(0, 'u4a', 'missed')], [1, 2, 3, 4, 5, 6, 7].map(plan))[0].name, 'Bench and rows');
  assert.equal(startWeek([cell(0, 'from-a-newer-version', 'done')], [1, 2, 3, 4, 5, 6, 7].map(plan))[0].name, 'Done', 'a day only a newer version knows was still done');
});

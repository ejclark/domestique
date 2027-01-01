/** The four-day week on the page: the note about the change, a missed day answered in one tap, and the bonus from its row. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';

const SAT = new Date(2026, 11, 26, 9).getTime();
storage.set(KEY, JSON.stringify({ days: 3, buddy: false, watch: false, gearSeen: true, startAt: SAT - 6 * 864e5, lifts: { 'db-bench': { weight: 25, reps: 9 } }, sessions: [{ dayId: 'easy', name: 'Easy day', at: SAT - 14 * 36e5, coached: true, setsDone: 13, minutes: 33, lifts: [] }] }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: SAT });
await import('../../src/strength/main.ts');
const $ = (id) => byId[id];
const kept = () => JSON.parse(storage.get(KEY));
const say = () => ($('front-line').hidden ? '' : $('front-line').textContent);
const buttons = () => $('note-options').children;
/** Move the clock to a day and have the page look again. */
const on = (n, h = 7) => { mock.timers.setTime(new Date(2026, 11, n, h).getTime()); $('superset').checked = true; $('superset').change(); };

test('the phone opens on four days on a Saturday, his weights and last lift intact, with the way back in reach', () => {
  const next = () => $('day-add-list').children.map((li) => li.textContent);
  assert.equal($('today-title').textContent, 'Today, Saturday · Rest');
  assert.deepEqual([$('day-add').hidden, $('start').hidden, $('plan').children.length], [false, true, 0], 'nothing to start, and three to take in');
  assert.match(next()[0], /^Bench27 min$/, 'the first week, with fewer sets');
  assert.equal(say(), 'Your week is now 4 days ›', 'one quiet line, and the question behind it');
  assert.match($('note-title').textContent, /four short days/);
  assert.match($('build-up').textContent, /^Week 1 of 2, lighter on purpose/);
  $('ease').checked = false;
  $('ease').change();
  assert.match(next()[0], /^Bench41 min$/, 'all of it, one switch away; his bench is heavier than the row, so the dials turn');
  assert.equal($('build-up').textContent, '');
  assert.equal(kept().ease, false);
  $('ease').checked = true;
  $('ease').change();
  assert.equal(kept().sessions.length, 1);
  buttons()[1].click();
  assert.match($('today-title').textContent, /Day A/);
  assert.notEqual(say(), 'Your week is now 4 days ›');
  $('days').children[2].click();
  assert.equal(kept().planAt, new Date(2026, 11, 26).getTime(), 'it begins the day it is picked, and nothing of it is left this week');
  assert.doesNotMatch(say(), /week is now/, 'picked by hand: nothing to explain');
});

test('Tuesday, after a missed Monday: one tap answers, the strip shows where it went, and the same reason twice works on the cause', () => {
  on(29);
  assert.equal($('today-title').textContent, 'Today, Tuesday · Bench and rows · about 27 min', 'the first week, with fewer sets');
  const week = () => $('day-week').children;
  assert.deepEqual(week().map((c) => c.control.dataset.state), ['missed', 'plan', 'plan', 'plan', 'plan', 'open', 'open'], 'the whole week, the missed day in it');
  assert.deepEqual(week().map((c) => c.textContent), ['MonBench', 'TueBench', 'WedThighs', 'ThuIncline', 'FriHips', 'SatRest', 'SunRest'], 'every day keeps its own name');
  assert.deepEqual(week().filter((c) => c.control.dataset.today === 'true').map((c) => c.control.attrs['aria-label']), ['Tuesday, today: Bench and rows']);
  assert.equal(say(), 'You missed a day. What happened? ›');
  assert.match($('note-title').textContent, /Monday's Bench and rows didn't happen/);
  assert.equal(buttons().length, 6);
  buttons()[1].click();
  assert.equal(buttons().length, 0);
  assert.match($('note-title').textContent, /^It happens\./); assert.doesNotMatch(say(), /missed/);
  assert.deepEqual(kept().misses.map((m) => m.why), ['time']);
  on(30);
  assert.match($('note-title').textContent, /Tuesday's Bench and rows didn't happen/);
  buttons()[1].click();
  assert.match($('note-title').textContent, /^Twice now it was time\./);
});

test('a missed day that did happen: one tap marks it on its own day, and the week carries on from there', () => {
  on(31);
  assert.match($('note-title').textContent, /Wednesday's Bench and rows didn't happen/);
  buttons()[4].click();
  const s = kept().sessions[0];
  assert.deepEqual([s.dayId, new Date(s.at).getDate(), s.coached, s.lifts.length], ['u4a', 30, false, 5]);
  assert.equal($('today-title').textContent.split(' · ')[1], 'Thighs and calves');
  assert.equal(kept().misses.length, 2, 'no reason kept: nothing got in the way');
});

test('a spare day offers the bonus, and it starts like any workout without moving the week', () => {
  on(31);
  $('mark').click(); // Thighs and calves on Thursday
  mock.timers.setTime(new Date(2027, 0, 2, 7).getTime());
  $('mark').click(); // Incline and curls on Saturday: its last day
  mock.timers.setTime(new Date(2027, 0, 3, 7).getTime());
  $('superset').change();
  assert.equal($('today-title').textContent.split(' · ')[1], 'Hips and core');
  $('mark').click();
  mock.timers.setTime(new Date(2027, 0, 6, 7).getTime());
  $('superset').change();
  assert.equal($('day-add').hidden, true, 'Wednesday, but Monday slid onto it');
  assert.ok($('week').children.some((b) => /Spare day.*Bonus/.test(b.textContent)), 'it is always under This week');
});

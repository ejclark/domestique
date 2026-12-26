/** The first screen of Your progress: a box for every workout, how far off it is, and what to do next. Invented workouts only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, dayStart, mainLifts, progressView } from '../../src/strength/finish-line.js';
import { SPLITS } from '../../src/strength/program.js';
import { madeUpLifter } from './made-up-lifter.js';

const noon = (day) => dayStart(day) + 12 * 3600000;
const see = (day, o = {}, days = 4) => { const { rows, body } = madeUpLifter(noon(day), o); return progressView({ rows, sessions: [], days, body, now: noon(day) }); };
/** The same, opened in the morning: what is planned that day is still to come. */
const morning = (day, o = {}) => { const now = dayStart(day) + 8 * 3600000, { rows, body } = madeUpLifter(now - 86400000, o); return progressView({ rows, sessions: [], days: 4, body, now }); };
const MARK = { done: '#', missed: 'x', today: 'T', next: 'N', todo: '.', before: '-', none: '_' };
const drawn = (v) => v.grid.rows.map((r, k) => `${r.day} ${r.name} ${v.grid.cells[k].map((c) => MARK[c]).join('')}`);
const did = (day, dayId) => ({ at: noon(day), dayId, setsDone: 20, setsPlanned: 20 });
const list = (sessions, day, o = {}) => progressView({ rows: [], sessions, days: 4, body: { tape: [], energy: [] }, now: noon(day), ...o });
const MISS = { miss: [7, 11, 14, 15] };

test('Q: "How far off am I, and how do I get back?" The pace says it, and never the misses still to spare', () => {
  const v = morning('2027-01-25', MISS);
  assert.deepEqual([v.verdict.title, v.verdict.text], ['Not on track', '3 workouts short at this pace.'], '12 of 16 is 27 of 36, and the goal is 30');
  assert.deepEqual(v.next, { label: 'To get back on track', text: 'Miss none for 2 weeks. First: today, upper body' });
  assert.doesNotMatch(JSON.stringify([v.verdict, v.next]), /can miss/, 'beside "Not on track" it read as a second answer');
});

test('doing what the page says brings it back on track, whatever was missed and whenever it is read', () => {
  let off = 0;
  for (let seed = 1; seed < 400; seed += 1) {
    const miss = Array.from({ length: 36 }, (_, i) => i).filter((i) => (seed * 7919 + i * i * 104729 + i * 31) % 100 < 30);
    const week = 2 + (seed % 6), monday = (n) => dayOf(dayStart('2026-12-28') + n * 7 * 86400000 + 43200000);
    const v = morning(monday(week), { miss });
    if (v.workouts.state !== 'no' || !/Miss none for/.test(v.next.text)) continue;
    off += 1;
    const weeks = Number(/(\d+) weeks/.exec(v.next.text)?.[1] ?? 1);
    if (week + weeks > 8) continue;
    const after = morning(monday(week + weeks), { miss: miss.filter((i) => i < week * 4) });
    assert.notEqual(after.workouts.state, 'no', `seed ${seed}: ${v.next.text}`);
  }
  assert.ok(off > 50, `${off} made-up lifters were off track`);
});

test('Q: "What is one box?" Every workout stands on its own day in its own week, and the boxes add up to the numbers', () => {
  const v = morning('2027-01-25', MISS);
  assert.deepEqual(drawn(v), ['Mon upper ####T....', 'Tue lower ####.....', 'Thu upper ###x.....', 'Fri lower #xxx.....']);
  for (const [day, o] of [['2027-01-24', MISS], ['2027-01-22', {}], ['2027-02-05', { miss: [2, 5, 8, 9] }], ['2027-03-05', { miss: [1] }]]) {
    const w = see(day, o), n = (is) => w.grid.cells.flat().filter((c) => c === is).length;
    assert.deepEqual([n('done'), n('missed'), w.grid.cells.flat().length], [w.workouts.done, w.workouts.missed, 36], day);
  }
});

test('today is marked as today; another day is only next; once the nine weeks are over nothing is', () => {
  const four = [did('2026-12-28', 'u4a'), did('2026-12-29', 'l4a')];
  assert.match(drawn(list(four, '2026-12-31'))[2], /^Thu upper T/);
  assert.equal(list(four, '2026-12-31').next.text, 'Upper body, today');
  assert.match(drawn(list(four, '2026-12-30'))[2], /^Thu upper N/);
  assert.doesNotMatch(drawn(see('2027-03-05')).join(), /[TN]\./);
});

test('a workout moved to another day keeps its box; the easy day has the first one; one too many gets a row of its own', () => {
  assert.deepEqual(drawn(list([did('2026-12-28', 'easy'), did('2026-12-30', 'l4a')], '2027-01-04')).map((r) => r.slice(-9)[0]), ['#', '#', 'x', 'x']);
  const five = [...SPLITS[4].days.map((id, i) => did(`2027-01-0${4 + i}`, id)), did('2027-01-09', 'u4a')];
  const v = list(five, '2027-01-11');
  assert.equal(drawn(v)[4], ' extra _#_______');
  assert.equal(v.workouts.done, 5);
});

test('nobody is shown a miss from before they began, and another plan’s days are not given this one’s names', () => {
  const late = list([did('2027-01-07', 'u4b'), did('2027-01-08', 'l4b')], '2027-01-11');
  assert.deepEqual(drawn(late), ['Mon upper --T......', 'Tue lower --.......', 'Thu upper -#.......', 'Fri lower -#.......']);
  const three = list([did('2026-12-28', 'f3a')], '2026-12-29', { days: 3 });
  assert.deepEqual([three.grid.rows[0], three.next.text], [{ day: '', name: '1 of 4' }, 'Day B']);
});

test('off track for another reason says what helps that one; on hold and on track just say what is next', () => {
  assert.match(see('2027-02-07', { stall: mainLifts(4) }).next.text, /^Try for one more rep on each main lift\. First: tomorrow, upper body$/);
  assert.deepEqual(see('2027-02-07', { miss: [2, 5, 8, 9, 13, 15, 18] }).next, { label: 'To end as close to it as you can', text: 'Miss none from here. First: tomorrow, upper body' });
  assert.equal(list([did('2026-12-28', 'u4a'), did('2026-12-29', 'l4a'), did('2026-12-31', 'u4b'), did('2027-01-01', 'l4b'), did('2027-01-04', 'u4a'), did('2027-01-05', 'l4a')], '2027-01-12').next.label, 'To pick it up again');
  assert.deepEqual(see('2027-01-24').next, { label: 'Next', text: 'Upper body, tomorrow' });
});

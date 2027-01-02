/** Which day it is (src/day.ts): the calendar's, and a day of lifting. Where each goes from one to the next, that only one file works it out, and that Lifting asks for its own. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dayAt, daysAgo, dowOf, greenwichDay, liftDay, localDay, mondayOf, noonOf } from '../src/day.ts';
import { HOME } from './lessons/a-day-of-its-own.ts';

const t = (d, h = 12, m = 0) => new Date(2027, 2, d, h, m).getTime(); // March 1 is a Monday

test('the calendar\'s day turns at midnight, a day of lifting at 3', () => {
  assert.deepEqual([t(1, 23, 59), t(2, 0), t(2, 2, 59), t(2, 3)].map(localDay), ['2027-03-01', '2027-03-02', '2027-03-02', '2027-03-02']);
  assert.deepEqual([t(1, 23, 59), t(2, 0), t(2, 2, 59), t(2, 3)].map((x) => localDay(liftDay(x))), ['2027-03-01', '2027-03-01', '2027-03-01', '2027-03-02']);
});

test('half past midnight after Sunday is that week\'s; 3 in the morning is the next one\'s', () => {
  assert.equal(mondayOf(liftDay(t(8, 0, 30))), t(1, 0)); assert.equal(mondayOf(liftDay(t(8, 3))), t(8, 0));
  assert.deepEqual([t(1), t(7), t(8, 0)].map(dowOf), [0, 6, 0]);
});

test('days are counted on by the calendar, over a clock change and a year too', () => {
  assert.equal(dayAt(t(1, 23, 59)), t(1, 0));
  for (const [y, m, d] of [[2027, 2, 13], [2027, 10, 6], [2026, 11, 30]]) for (let n = 0; n < 4; n++) assert.equal(dayAt(new Date(y, m, d, 23, 30).getTime(), n), new Date(y, m, d + n).getTime());
  assert.equal(localDay(liftDay(noonOf(t(14, 0)))), '2027-03-14', 'noon of a day is that day, for lifting as well');
  assert.equal(daysAgo('2027-03-01', t(2, 0, 1)), 1);
});

/** Every script of the app. */
const app = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts') && !f.startsWith('vendor')).map((f) => [f.replaceAll('\\', '/'), readFileSync(`src/${f}`, 'utf8')]);

test('one file works it out, and the day in Greenwich has three who may ask for it', () => {
  assert.deepEqual(app.filter(([, c]) => HOME.test(c)).map(([f]) => f), ['day.ts']);
  // icu.ts, strength/watch-icu.ts: a range asked of a service, with a day to spare; mock.ts: counts on from a written day. Nobody keeps it or shows it
  assert.deepEqual(app.filter(([f, c]) => f !== 'day.ts' && /\bgreenwichDay\b/.test(c)).map(([f]) => f).sort(), ['icu.ts', 'mock.ts', 'strength/watch-icu.ts']);
  assert.equal(greenwichDay(Date.UTC(2027, 2, 1, 23, 59)), '2027-03-01');
});

/** In Lifting, a saved moment's calendar day, asked for on purpose: the file, and why. */
const CALENDAR = { 'strength/not-counted-ui.ts': 'the date stands beside the clock time of that moment' };
/** The day of something's `.at`, and no liftDay round it. A cell of the plan (c, cell, planned) is a day already, as its midnight, and liftDay round that would be the evening before. Not seen: a moment put in a name of its own first. */
const astray = (c) => [...c.matchAll(/\b(localDay|dayAt|mondayOf|dowOf|dayLabel|longDay)\((?!(?:c|cell|planned|cells\[0\]|week\.cells\[0\])\.at\b)(?:[\w$]+(?:\[[^\]]*\])?\??\.)+(?:at|endedAt|startedAt|past\[)|\bliftDay\((?:c|cell|planned)\.at\b/g)].map((m) => m[0]);
test('Lifting asks for the day of lifting: a workout\'s own moment never goes by the calendar', () => {
  assert.equal(astray('a(dayAt(s.at)) + localDay(run.session.startedAt)').length, 2); assert.deepEqual(astray('localDay(liftDay(s.at)) + localDay(ride.sum) + dowOf(c.at)'), []);
  assert.equal(astray('dayLabel(sessions[0].at) + dayLabel(last?.at) + longDay(this.history.past[q.area]) + liftDay(cell.at)').length, 4, 'ways a fresh reader found past it');
  const own = app.filter(([f, c]) => /^(strength|today\/lift)/.test(f) && astray(c).length).map(([f, c]) => `${f}: ${astray(c)}`);
  assert.deepEqual(own.filter((x) => !CALENDAR[x.split(':')[0]]), [], 'go by liftDay, or name the file in CALENDAR with why');
  for (const f of Object.keys(CALENDAR)) assert.ok(own.some((x) => x.startsWith(f)), `${f}: take its line out`);
});

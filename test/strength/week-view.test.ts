/** The week's own screen, in words: where a missed day went, what comes after a week all done, and what a settings choice changes. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { programView } from '../../src/strength/render.ts';
import { KEY } from '../../src/strength/store.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const at = (day, h = 7) => new Date(2027, 1, day, h).getTime(); // February 1 is a Monday
const did = (dayId, day, more = {}) => ({ dayId, name: dayId, at: at(day), setsDone: 18, setsPlanned: 18, minutes: 36, lifts: [], ...more });
const week = (now, sessions, more = {}) => programView({ days: 4, phase: 'build', superset: true, kit: DEFAULT_KIT, lifts: {}, startAt: at(1), planAt: at(1), now, sessions, ...more }).weekScreen;
const line = (c) => [c.when, c.name, c.state].filter(Boolean).join(' ');

test('Q: "I missed Thursday. What now?" The day is struck, says where it went, and the one after it moved too', () => {
  const w = week(at(5), [did('l4a', 2), did('u4a', 1)]);
  assert.deepEqual(w.columns.map(line), ['Mon Bench and rows done', 'Tue Thighs and calves done', 'Wed Rest', 'Thu Incline and curls missed, now Fri', 'Fri Incline and curls today', 'Sat Hips and core moved from Fri', 'Sun Rest']);
  assert.equal(w.sub, '2 of 4 done. Next: Incline and curls, today.');
  const [mon, , , , fri, sat] = w.columns;
  assert.deepEqual([mon.minutes, mon.act, fri.act, sat.act], ['36 min', 'See it ›', 'Go to Start ›', 'See it ›']);
});

test('Q: "All four are done. Which one is lit?" Next week\'s first, on a card of its own; Monday\'s stays done', () => {
  const w = week(at(6), [did('l4b', 5), did('u4b', 4), did('l4a', 2), did('u4a', 1)]);
  assert.equal(line(w.columns.at(-1)), 'Next Mon Bench and rows');
  assert.deepEqual(w.columns.filter((c) => c.on).map((c) => c.when), ['Next Mon']);
  assert.equal(w.sub, 'All 4 done. Next: Bench and rows, Monday.');
});

test('every workout of the split is there to pick, whatever the week was: two in one day, an easy day on a plan day, days with no room left', () => {
  for (const [now, sessions] of [[at(3), [did('l4a', 2, { at: at(2, 18) }), did('u4a', 2)]], [at(2), [did('easy', 1)]], [at(7), []], [at(1), []]]) {
    assert.deepEqual([...new Set(week(now, sessions).columns.filter((c) => c.kind === 'day').map((c) => c.id))].sort(), ['l4a', 'l4b', 'u4a', 'u4b']);
  }
  assert.deepEqual(week(at(3), [did('u4a', 1, { minutes: 0, coached: false })]).columns[0].minutes, '', 'marked by hand: no time is made up');
});

test('Q: "Can I look at 3 days without losing my week?" Back to 4 on the same screen, and the week goes on where it was', async () => {
  globalThis.fetch = madeUp(async () => ({ ok: false }));
  storage.set(KEY, JSON.stringify({ days: 4, startAt: at(1), planAt: at(1), buddy: false, gearSeen: true, usual: { at: 1, weights: {} }, sessions: [did('l4a', 2), did('u4a', 1)] }));
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: at(4) });
  await import('../../src/strength/main.ts');
  const next = () => byId['settings-next'].textContent;
  byId['settings-row'].click();
  assert.match(next(), /^Incline and curls, today, /);
  byId.days.children[1].click();
  assert.match(next(), /^Day A, today, /);
  byId.days.children[2].click();
  assert.match(next(), /^Incline and curls, today, /);
  assert.equal(JSON.parse(storage.get(KEY)).planAt, at(1));
});

/** The start screen's week strip: it begins with today, and what is on for today (a made-up lifter, made-up dates). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { programView } from '../../src/strength/render.js';
import { EASY, BONUS } from '../../src/strength/program.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';

const at = (day, h = 9) => new Date(2025, 5, day, h).getTime(); // June 2025: the 7th is a Saturday
const view = (o) => programView({ days: 4, phase: 'build', short: false, superset: false, kit: DEFAULT_KIT, lifts: {}, sessions: [], startAt: at(6), planAt: new Date(2025, 5, 9).getTime(), now: at(7), ...o });
const told = (v) => v.strip.map((c) => `${c.day}${c.today ? '*' : ''} ${c.half || '-'} ${c.state}`);

test('Q: My plan starts Monday and I picked the easy day for today. Does the week say so?', () => {
  assert.deepEqual(told(view({ pick: EASY, pickAt: at(7) })).slice(0, 4), ['Today* Easy plan', 'Sun - open', 'Mon Bench plan', 'Tue Thighs plan']);
  assert.equal(view({ pick: EASY, pickAt: at(7) }).strip.length, 7);
});

test('Q: And once it is done?', () => {
  const sessions = [{ dayId: EASY, name: 'Easy day', at: at(7, 8), coached: true, setsDone: 13, minutes: 33, lifts: [] }];
  assert.equal(told(view({ sessions }))[0], 'Today* Easy done');
});

test('Q: In a week that is under way, an open day shows the bonus I picked, and a planned day the easy day I picked instead', () => {
  const o = { startAt: at(1), planAt: at(2), now: at(7), sessions: [['u4a', 2], ['l4a', 3], ['u4b', 5], ['l4b', 6]].map(([dayId, d]) => ({ dayId, name: dayId, at: at(d), coached: true, setsDone: 12, minutes: 40, lifts: [] })) };
  assert.equal(told(view({ ...o, pick: BONUS, pickAt: at(7) }))[0], 'Today* Bonus plan');
  const monday = told(view({ ...o, sessions: [], now: at(2), pick: EASY, pickAt: at(2) }));
  assert.match(monday[0], /^Today\* Easy plan/, 'what Start starts (Q19 in strength.test.js)');
  assert.equal(monday.length, 7);
});

test('Q: Is the page dark on a phone, a laptop and a TV, whatever the computer is set to?', () => {
  assert.doesNotMatch(readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), /prefers-color-scheme|dataset\.theme|data-theme/);
});

test('Q: It is Saturday, my plan starts Monday and I have never lifted. What does the page open on?', () => {
  const v = view({});
  assert.equal(v.today.id, EASY);
  assert.equal(v.today.header.replace(/\d+/, 'n'), 'Today, Saturday · Easy day · about n min');
  assert.deepEqual([v.start, v.today.rest, v.easy.offer, v.bonus.offer], ['Start Easy day', null, false, false], 'one Start, nothing beside it');
  assert.equal(told(v)[0], 'Today* Easy plan', 'the week says the same');
});

test('Q: I put a workout down last night after two lifts, and four days a week start tomorrow. Does today send me back to the same lifts?', () => {
  const sessions = [{ dayId: 'f3a', name: 'Day A', at: at(7, 20), coached: true, setsDone: 6, setsPlanned: 22, minutes: 15, lifts: [] }];
  const v = view({ sessions, now: at(8, 10) });
  assert.equal(v.today.id, 'u4a', 'the plan leads, not an easy day of the same lifts');
  assert.equal(v.today.rest.word, 'Rest day');
  assert.match(v.today.rest.next, /^Next: Bench and rows tomorrow/);
  assert.equal(v.easy.offer, false);
  assert.equal(view({ sessions, now: at(9) }).easy.offer, false, 'nor on the Monday: "Back after a break?"');
  assert.equal(view({ sessions: [{ ...sessions[0], setsDone: 2 }], now: at(8, 10) }).today.id, EASY, 'two sets are not a workout yet');
});

test('Q: And on Monday, after a lift, or when I open another day myself?', () => {
  assert.equal(view({ now: at(9) }).today.id, 'u4a', 'a day with a workout keeps it');
  const done = [{ dayId: EASY, name: 'Easy day', at: at(7, 8), coached: true, setsDone: 13, minutes: 33, lifts: [] }];
  assert.equal(view({ sessions: done, now: at(8) }).today.id, 'u4a', 'once I have lifted, the plan leads');
  assert.equal(view({ pick: 'u4b', pickAt: at(7) }).today.id, 'u4b', 'my own pick stands');
});

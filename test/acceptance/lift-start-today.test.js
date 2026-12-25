/** The start screen's week strip: today is always on it, with what is on for today (a made-up lifter, made-up dates). */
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
  assert.deepEqual(told(view({ pick: EASY, pickAt: at(7) })).slice(0, 4), ['Sat* Easy plan', 'Sun - open', 'Mon Upper plan', 'Tue Lower plan']);
  assert.equal(view({ pick: EASY, pickAt: at(7) }).strip.length, 7);
});

test('Q: And with nothing picked, or once it is done?', () => {
  assert.equal(told(view({}))[0], 'Sat* - open', 'today is still marked');
  const sessions = [{ dayId: EASY, name: 'Easy day', at: at(7, 8), coached: true, setsDone: 13, minutes: 33, lifts: [] }];
  assert.equal(told(view({ sessions }))[0], 'Sat* Easy done');
});

test('Q: In a week that is under way, an open day shows the bonus I picked, and a planned day keeps its plan', () => {
  const o = { startAt: at(1), planAt: at(2), now: at(7), sessions: [['u4a', 2], ['l4a', 3], ['u4b', 5], ['l4b', 6]].map(([dayId, d]) => ({ dayId, name: dayId, at: at(d), coached: true, setsDone: 12, minutes: 40, lifts: [] })) };
  assert.equal(told(view({ ...o, pick: BONUS, pickAt: at(7) }))[5], 'Sat* Bonus plan');
  const monday = told(view({ ...o, sessions: [], now: at(2), pick: EASY, pickAt: at(2) }));
  assert.match(monday[0], /^Mon\* Upper plan/);
  assert.equal(monday.length, 7);
});

test('Q: Is the page dark on a laptop or a TV, whatever the computer is set to?', () => {
  assert.match(readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), /prefers-color-scheme: light\) and \(max-width: 999px\)/);
});

/** The times kept with a set, and what a change of lift took. Made-up numbers only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from '../../src/strength/session.js';
import { buildSteps } from '../../src/strength/planner.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { DAYS } from '../../src/strength/program.js';
import { changeTimes } from '../../tools/strength/change-times.mjs';

const T = 1800000000000;
const two = { straight: true, items: DAYS.easy.items.slice(0, 2).map((it) => ({ ...it, sets: 2, warm: undefined })) };

test('a set keeps when GO was called; the first of a lift when it began to be set up, and when they said ready', () => {
  const s = new Session(buildSteps(two, { kit }));
  s.start(T);
  s.done(T + 40e3);
  s.tick(T + 40e3 + 90e3);
  s.done(T + 170e3);
  s.skipRest(T + 290e3, true);
  s.done(T + 330e3);
  const [a, b, c] = s.log;
  assert.deepEqual([a.go, a.wait, a.ready], [T, undefined, undefined]);
  assert.deepEqual([b.go, b.wait], [T + 130e3, undefined], 'the same lift again: nothing was set up');
  assert.deepEqual([c.wait, c.ready, c.go], [T + 170e3, T + 290e3, T + 290e3]);
  assert.deepEqual(changeTimes({ log: s.log }), [{ ex: c.ex, name: c.name, min: 2, setupMin: 2 }]);
});

test('by buttons there is no ready; Undo keeps the times, a page closed in between is left out; an old workout has none', () => {
  let s = new Session(buildSteps(two, { kit }));
  s.start(T);
  s.done(T + 1e3); s.skipRest(T + 2e3);
  s.done(T + 3e3);
  s = Session.restore(JSON.parse(JSON.stringify(s.snapshot())), { now: T + 60e3, savedAt: T + 4e3 });
  s.tick(T + 93e3);
  s.done(T + 100e3);
  s.undo(T + 101e3);
  s.done(T + 110e3);
  const row = s.log.at(-1);
  assert.deepEqual([row.wait, row.ready, row.go, row.t], [T + 59e3, undefined, T + 93e3, T + 110e3]);
  assert.deepEqual(changeTimes({ log: [{ ex: 'row', t: T }] }), []);
  assert.deepEqual(changeTimes({}), []);
  assert.equal(row.away, 56);
  const old = s.snapshot(); delete old.times;
  assert.deepEqual(Session.restore(old, { now: T, savedAt: T }).times, {}, 'a workout left open by the page before this one');
});

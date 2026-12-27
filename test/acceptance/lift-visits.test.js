/** W-strength: a workout in two or three goes inside 24 hours (ADR 0108). Every lifter, day and number here is made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT as kit, EXERCISES } from '../../src/strength/library.js';
import { didDay, nextDay, resolveDay } from '../../src/strength/program.js';
import { buildSteps } from '../../src/strength/planner.js';
import { missedDay, planWeek, dayAt } from '../../src/strength/week-plan.js';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.js';
import { OPEN_MS, goOn, restOf, stillOpen, whole } from '../../src/strength/visits.js';
import { leftWords, menuOf, restWords } from '../../src/strength/visits-ui.js';
import { endWords } from '../../src/strength/still-ui.js';
import { StrengthStore, memoryStorage } from '../../src/strength/store.js';
import { forTheRoad } from '../../src/home/sync.js';

const H = 3600000, MON = new Date(2027, 0, 11).getTime(), at = MON + 7 * H; // a made-up Monday, 7 AM
const setsOf = (did) => Object.entries(did).flatMap(([ex, n]) => Array.from({ length: n }, (_, k) => ({ kind: 'work', ex, set: k + 1, reps: 10, weight: 20, rir: 2 })));
/** One go, as it is saved. */
const go = (when, dayId, did, more = {}) => {
  const { items, name } = resolveDay(dayId, { kit }), log = setsOf(did);
  return { id: when, at: when, dayId, name, coached: true, items, log, setsDone: log.length, setsPlanned: items.reduce((n, it) => n + it.sets, 0), minutes: 10, reps: 0, upCount: 0, lifts: items.map((it) => ({ ex: it.ex, name: it.ex, done: did[it.ex] ?? 0 })), end: when + 10 * 60000, ...more };
};
const next = (id, day) => ({ id, at: day, items: resolveDay(id, { kit }).items });
const names = (open) => open?.left.map((x) => x.item.ex) ?? null;
const two = { 'db-bench': 4, row: 4 };

test('Q: "I did two lifts before work. What is left tonight?" The other three, until 24 hours after my first set, and then nothing', () => {
  const rows = [go(at, 'u4a', two)];
  assert.deepEqual(names(stillOpen(rows, { now: at + 11 * H })), ['close-press', 'hammer-curl', 'lateral-raise']);
  assert.ok(stillOpen(rows, { now: at + OPEN_MS - 1 }));
  assert.equal(stillOpen(rows, { now: at + OPEN_MS }), null, 'gone by itself');
  assert.equal(stillOpen([go(at, 'u4a', { 'db-bench': 4, row: 4, 'close-press': 4, 'hammer-curl': 4, 'lateral-raise': 3 })], { now: at + H }), null, 'all of it done');
});

test('Q: "And in a third go?" What two goes did is off the list; a lift stopped halfway has only its last sets left, counted on from there', () => {
  const rows = [go(at + 5 * H, 'u4a', { 'close-press': 2 }, { partOf: at }), go(at, 'u4a', two)];
  const open = stillOpen(rows, { now: at + 11 * H });
  assert.deepEqual(open.left.map((x) => [x.item.ex, x.left]), [['close-press', 2], ['hammer-curl', 4], ['lateral-raise', 3]]);
  const w = restOf(open), steps = goOn(buildSteps(w, { kit }), w.items).filter((s) => s.kind === 'work' && s.ex === 'close-press');
  assert.deepEqual(steps.map((s) => `${s.set} of ${s.of}`), ['3 of 4', '4 of 4']);
  assert.equal(stillOpen(rows, { now: at + OPEN_MS }), null, 'a later go doesn’t stretch the 24 hours');
});

test('Q: "I swapped a lift the second time. Is the first one still asked for?" No: the one that stood in for it counts', () => {
  const swap = go(at + 5 * H, 'u4a', { curl: 4 }, { partOf: at });
  swap.items = [{ ...swap.items.find((it) => it.ex === 'hammer-curl'), ex: 'curl', slot: 'hammer-curl' }];
  assert.deepEqual(names(stillOpen([go(at, 'u4a', two), swap], { now: at + 6 * H })), ['close-press', 'lateral-raise']);
});

test('Q: "Sunday, and Monday has bench. Do I bench today?" No, it comes back Monday; the legs are still there. In the four-day week itself nothing ever clashes', () => {
  const sat = MON - 2 * H, rows = [go(sat - 10 * H, 'f3a', { 'split-squat': 3, row: 3 })], sunday = sat;
  const open = stillOpen(rows, { now: sunday, next: next('u4a', MON) });
  assert.deepEqual(names(open), ['rdl', 'leg-extension', 'band-pull-apart']);
  assert.deepEqual(open.back, ['db-bench', 'ez-curl', 'lateral-raise']);
  assert.equal(names(stillOpen(rows, { now: sunday, next: next('u4a', MON + 24 * H) })).length, 6, 'not before the day after tomorrow');
  for (const [a, b] of [['u4a', 'l4a'], ['l4a', 'u4b'], ['u4b', 'l4b'], ['l4b', 'u4a']]) assert.deepEqual(stillOpen([go(at, a, { [resolveDay(a, { kit }).items[0].ex]: 1 })], { now: at + H, next: next(b, MON + 24 * H) }).back, []);
});

test('Q: "It’s Tuesday morning and yesterday isn’t finished. What does the page open on?" Tuesday’s own workout; yesterday’s rest is a row. On a free day the rest leads, unless I put it aside', () => {
  const rows = [go(at + 11 * H, 'u4a', two)], tue = MON + 31 * H;
  assert.equal(stillOpen(rows, { now: tue, next: next('l4a', MON + 24 * H) }).leads, false);
  assert.equal(stillOpen(rows, { now: at + 13 * H, next: next('l4a', MON + 24 * H) }).leads, true);
  assert.equal(stillOpen(rows, { now: at + 13 * H, letGo: at + 11 * H }).leads, false, 'put aside, and still there as a row');
});

test('Something hurt, it wasn’t to count, or a newer workout began: nothing of it is offered', () => {
  const row = go(at, 'u4a', two);
  assert.equal(stillOpen([row], { now: at + H, shut: at }), null);
  assert.equal(stillOpen([{ ...row, discarded: 1 }], { now: at + H }), null);
  assert.equal(stillOpen([row, go(at + H, 'l4a', { 'db-squat': 3, 'leg-curl': 3, 'sl-rdl': 3, rdl: 3, 'leg-extension': 3, 'calf-raise': 3 })], { now: at + 2 * H })?.dayId ?? null, null);
  assert.equal(stillOpen([], { now: at }), null);
  assert.equal(stillOpen([row, { id: at + H, at: at + H, dayId: 'u4a', coached: false, items: row.items }], { now: at + 2 * H }), null, 'marked done by hand since');
});

test('Q: "Does a workout in two goes count as one?" One, on the day it began, also past midnight; and half done and put down is never asked about as missed', () => {
  const late = MON + 21 * H, first = go(late, 'u4a', { 'db-bench': 4 }), second = go(late + 10 * H, 'u4a', { row: 4, 'close-press': 4 }, { partOf: late });
  assert.equal(didDay(first), false);
  const [one, ...others] = whole([second, first]);
  assert.deepEqual([one.at, one.setsDone, didDay(one), one.minutes, others.length], [late, 12, true, 20, 0]);
  assert.equal(one.lifts.find((l) => l.ex === 'row').done, 4);
  const s = { days: 4, planAt: MON, sessions: [one], now: MON + 32 * H };
  assert.deepEqual(planWeek(s).cells.slice(0, 2).map((c) => [c.id, c.state]), [['u4a', 'done'], ['l4a', 'plan']]);
  assert.equal(nextDay(4, [one]), 'l4a');
  assert.equal(missedDay({ ...s, sessions: [first] }), null);
  assert.ok(missedDay({ ...s, sessions: [] }), 'a day with nothing at all is still asked about');
  assert.deepEqual(whole([first]), [first], 'one go is given back as it was');
  assert.equal(whole([second]).length, 1, 'the first one thrown away: the second stands on its own');
});

test('A second go saves beside the first, moves only its own weights, and travels with the time of the first', () => {
  const store = new StrengthStore(memoryStorage(), MON), first = go(at, 'u4a', two), rest = restOf(stillOpen([go(at, 'u4a', { ...two, 'close-press': 1 })], { now: at + H }));
  store.addSession(first, { 'db-bench': { weight: 25 }, 'close-press': { weight: 12.5 } });
  const updates = liftUpdates(rest, nextForWorkout(rest, setsOf({ 'close-press': 3, 'hammer-curl': 4 }), kit));
  assert.deepEqual(Object.keys(updates), ['hammer-curl'], 'a lift begun in the first go keeps the weight that one left');
  store.addSession(go(at + 9 * H, 'u4a', { 'hammer-curl': 4 }, { partOf: at }), updates);
  assert.equal(store.data.sessions.length, 2);
  assert.equal(store.sessions.length, 1);
  assert.equal(store.lifts['db-bench'].weight, 25);
  assert.equal(forTheRoad('lift', store.data.sessions[0]).partOf, at);
});

test('Phone, laptop, phone, each with the last copy late: every set of all three is kept, and what is left is what nobody did', () => {
  const goes = [go(at, 'u4a', { 'db-bench': 4 }), go(at + 4 * H, 'u4a', { row: 4 }, { partOf: at }), go(at + 11 * H, 'u4a', { 'close-press': 4 }, { partOf: at })];
  for (const rows of [goes, goes.toReversed()]) {
    assert.deepEqual(names(stillOpen(rows, { now: at + 12 * H })), ['hammer-curl', 'lateral-raise']);
    assert.equal(whole(rows)[0].setsDone, 12);
  }
});

test('Q: "What does it say?" How many are left and until when, the lifts bright or faded, and nothing about what I didn’t do', () => {
  const now = at + 11 * H, open = stillOpen([go(at, 'u4a', two)], { now });
  const words = leftWords(open, { now, minutes: 22, next: 'Next is Thighs and calves' }), end = restWords(open, now);
  assert.equal(words.title, '3 left');
  assert.match(words.sub, /^Bench and rows\. Open until 7:00\s?AM tomorrow\.$/);
  assert.equal(end.title, 'Done for now');
  assert.match(end.still, /^3 lifts left, open until/);
  assert.match(end.say, /^Good work\. The other three keep until/);
  const menu = menuOf(open.goes, open, kit, now);
  assert.deepEqual(menu.map((l) => [l.did, l.brief ?? '']), [[true, ''], [true, ''], [false, '4 sets'], [false, '4 sets'], [false, '3 sets']]);
  assert.match(endWords({ setsDone: 8, setsTotal: 19 }, 'Bench and rows', '', null, '7:00 AM tomorrow').sub, /The rest keeps until 7:00 AM tomorrow\./);
  assert.doesNotMatch(JSON.stringify([words, end, menu]), /only|miss|fail|didn|skip|incomplete|behind|early/i);
  assert.ok(open.left.every((x) => EXERCISES[x.item.ex]) && dayAt(now) === MON);
});

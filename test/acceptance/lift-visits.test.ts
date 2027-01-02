/** W-strength: a workout in two or three goes before the day is over (ADR 0109). Every lifter, day and number here is made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { DEFAULT_KIT as kit, EXERCISES } from '../../src/strength/library.ts';
import { didDay, nextDay, resolveDay } from '../../src/strength/program.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { missedDay, planWeek } from '../../src/strength/week-plan.ts';
import { dayAt } from '../../src/day.ts';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.ts';
import { closesAt, goOn, restOf, stillOpen, whole, wholeRows } from '../../src/strength/visits.ts';
import { leftWords, menuOf, openWord, restWords, wholeDay } from '../../src/strength/visits-ui.ts';
import { endWords } from '../../src/strength/still-ui.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { forTheRoad, pack, sync } from '../../src/home/sync.ts';
import { memoryRows, records } from '../../src/saved.ts';
import { keepLift, takeIn } from '../../src/strength/lift-rows.ts';
import { lastTime } from '../../src/strength/last-time.ts';
import { liftsView, progressView } from '../../src/strength/finish-line.ts';
import { resultLine } from '../../src/strength/finish/line.ts';
import { summaryView } from '../../src/strength/render.ts';
import { summarize } from '../../src/strength/summary.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const H = 3600000, MON = new Date(2027, 0, 11).getTime(), at = MON + 7 * H; // a made-up Monday, 7 AM
const setsOf = (did) => Object.entries<number>(did).flatMap(([ex, n]) => Array.from({ length: n }, (_, k) => ({ kind: 'work', ex, set: k + 1, reps: 10, weight: 20, rir: 2 })));
/** One go, as it is saved. */
const go = (when, dayId, did, more = {}) => {
  const { items, name } = resolveDay(dayId, { kit }), log = setsOf(did);
  return { id: when, at: when, dayId, name, coached: true, items, log, setsDone: log.length, setsPlanned: items.reduce((n, it) => n + it.sets, 0), minutes: 10, reps: 0, upCount: 0, lifts: items.map((it) => ({ ex: it.ex, name: it.ex, done: did[it.ex] ?? 0 })), end: when + 10 * 60000, ...more };
};
const next = (id, day) => ({ id, at: day, items: resolveDay(id, { kit }).items });
const names = (open) => open?.left.map((x) => x.item.ex) ?? null;
const two = { 'db-bench': 4, row: 4 };

test('Q: "I did two lifts before work. What is left tonight?" The other three, until the day is over, and then nothing', () => {
  const rows = [go(at, 'u4a', two)];
  assert.deepEqual(names(stillOpen(rows, { now: at + 11 * H })), ['close-press', 'hammer-curl', 'lateral-raise']);
  assert.ok(stillOpen(rows, { now: closesAt(at) - 1 }));
  assert.equal(stillOpen(rows, { now: closesAt(at) }), null, 'gone by itself');
  assert.equal(stillOpen([go(at, 'u4a', { 'db-bench': 4, row: 4, 'close-press': 4, 'hammer-curl': 4, 'lateral-raise': 3 })], { now: at + H }), null, 'all of it done');
});

test('Q: "And in a third go?" What two goes did is off the list; a lift stopped halfway has only its last sets left, counted on from there', () => {
  const rows = [go(at + 5 * H, 'u4a', { 'close-press': 2 }, { partOf: at }), go(at, 'u4a', two)];
  const open = stillOpen(rows, { now: at + 11 * H });
  assert.deepEqual(open.left.map((x) => [x.item.ex, x.left]), [['close-press', 2], ['hammer-curl', 4], ['lateral-raise', 3]]);
  const w = restOf(open), steps = goOn(buildSteps(w, { kit }), w.items).filter((s) => s.kind === 'work' && s.ex === 'close-press');
  assert.deepEqual(steps.map((s) => `${s.set} of ${s.of}`), ['3 of 4', '4 of 4']);
  assert.equal(stillOpen(rows, { now: closesAt(at) }), null, 'a later go doesn’t stretch the day');
});

test('Q: "It was too heavy, so I went lighter, then had to leave. What do I pick up tonight?" The lighter one', () => {
  const first = go(at, 'u4a', two);
  first.log.push(...setsOf({ 'close-press': 2 }).map((l) => ({ ...l, weight: 10 })));
  const [press, curl] = restOf(stillOpen([first], { now: at + 5 * H })).items;
  assert.deepEqual([press.ex, press.weight, press.sets], ['close-press', 10, 2]);
  assert.equal(curl.weight, first.items.find((it) => it.ex === 'hammer-curl').weight, 'one not begun: the day’s own');
});

test('Q: "I did a set for my stomach in between. Is the rest still there?" It is; only that day marked done, or a new one begun, closes it', () => {
  const extra = go(at + 3 * H, 'u4a', {}, { dayId: null, name: 'Core', items: [{ ex: 'dead-bug', sets: 1, low: 8, high: 12, reps: 8, weight: 0 }], log: setsOf({ 'dead-bug': 1 }), setsDone: 1 });
  assert.equal(names(stillOpen([extra, go(at, 'u4a', two)], { now: at + 5 * H })).length, 3);
  assert.equal(stillOpen([extra], { now: at + 5 * H }), null);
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
  const words = leftWords(open, { now: sunday, minutes: 19 });
  assert.deepEqual([words.title, words.sub, words.moved], ['3 for now', '3 moved to Monday', 'Monday: Bench press, EZ curl and lateral raise']);
  assert.deepEqual(menuOf(open.goes, open, kit).map((l) => [l.id, l.did]), [['split-squat', true], ['row', true], ['rdl', false], ['leg-extension', false], ['band-pull-apart', false]], 'what moved is not among today’s');
  assert.match(restWords(open, sunday).still, /^3 lifts left, open today\. 3 moved to Monday\.$/);
  const all = stillOpen([...rows, go(sunday - H, 'f3a', { rdl: 3, 'leg-extension': 3, 'band-pull-apart': 2 }, { partOf: rows[0].at })], { now: sunday, next: next('u4a', MON) });
  assert.deepEqual([all.left.length, restWords(all, sunday).still, menuOf(all.goes, all, kit).every((l) => l.did)], [0, '3 moved to Monday.', true], 'today’s done, and nothing in it reads as skipped');
  assert.equal(names(stillOpen(rows, { now: sunday, next: next('u4a', MON + 24 * H) })).length, 6, 'not before the day after tomorrow');
  for (const [a, b] of [['u4a', 'l4a'], ['l4a', 'u4b'], ['u4b', 'l4b'], ['l4b', 'u4a']]) assert.deepEqual(stillOpen([go(at, a, { [resolveDay(a, { kit }).items[0].ex]: 1 })], { now: at + H, next: next(b, MON + 24 * H) }).back, []);
});

test('Q: "Until when is it open?" Until the day is over, at 3 at night; begun in the evening, through the next day. In words, never by the clock', () => {
  const on = (d, h, m = 0) => new Date(2027, 0, d, h, m).getTime();
  for (const [from, until, why] of [
    [on(11, 7), on(12, 3), '7 AM: today'], [on(11, 17, 59), on(12, 3), '5:59 PM: today'], [on(11, 18), on(13, 3), '6 PM: through tomorrow'],
    [on(11, 23, 20), on(13, 3), '11:20 PM: through tomorrow'], [on(12, 1), on(13, 3), '1 AM counts as the evening before'], [on(12, 3), on(13, 3), '3 AM: a new day'],
  ] as const) assert.equal(closesAt(from), until, why);
  assert.equal(openWord(closesAt(on(11, 23, 20)), on(11, 23, 50)), 'through tomorrow');
  assert.equal(openWord(closesAt(on(11, 23, 20)), on(12, 0, 30)), 'through tomorrow', 'half past midnight is the same evening');
  assert.equal(openWord(closesAt(on(11, 23, 20)), on(12, 10)), 'today');
  assert.equal(openWord(closesAt(on(11, 7)), on(12, 1)), 'today');
});

test('The clocks change: it still closes at 3 by the phone’s own clock', () => {
  const code = `import { closesAt } from './src/strength/visits.ts'; const t = (...a) => new Date(...a).getTime(); const h = (x) => { const d = new Date(x); return [d.getDate(), d.getHours()].join(':'); };
    console.log(JSON.stringify([h(closesAt(t(2027, 2, 13, 9))), h(closesAt(t(2027, 2, 13, 22))), h(closesAt(t(2027, 10, 6, 9))), h(closesAt(t(2027, 10, 6, 22))), h(closesAt(t(2027, 10, 7, 1, 30)))]));`;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', code], { env: { ...process.env, TZ: 'America/Chicago' }, cwd: new URL('../../', import.meta.url), encoding: 'utf8' });
  assert.deepEqual(JSON.parse(out), ['14:3', '15:3', '7:3', '8:3', '8:3']);
});

test('Ended for good, nothing of it is offered; until then a day with a workout of its own changes nothing but what trains the same muscles', () => {
  const rows = [go(MON + 19 * H, 'u4a', two)], tue = MON + 31 * H;
  assert.equal(names(stillOpen(rows, { now: tue, next: next('l4a', MON + 24 * H) })).length, 3);
  assert.equal(stillOpen(rows, { now: tue, letGo: MON + 19 * H }), null);
});

test('It wasn’t to count, or a newer workout began: nothing of it is offered', () => {
  const row = go(at, 'u4a', two);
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
  const updates = liftUpdates(rest, nextForWorkout(rest, setsOf({ 'close-press': 3, 'hammer-curl': 4 }), kit), {});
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

test('One go not counted: the other one still is, and nothing of the one left out comes back through it', () => {
  const a = go(at, 'u4a', two), b = go(at + 4 * H, 'u4a', { 'close-press': 4, 'hammer-curl': 4 }, { partOf: at, setsPlanned: 11 }), c = go(at + 6 * H, 'u4a', { 'lateral-raise': 3 }, { partOf: at, setsPlanned: 3 });
  const done = (rows, sessions) => progressView({ rows, sessions, days: 4, body: { tape: [], energy: [], hard: [] }, now: at + 30 * H }).workouts.done;
  assert.equal(done([a, b], [b, a]), 1);
  assert.equal(done([a, { ...b, discarded: 9 }], [a]), done([a], [a]), 'its sets are out');
  assert.equal(done([{ ...a, discarded: 9 }, b], [b]), 1, 'and the go that stays is a workout');
  assert.equal(whole([c, b]).length, 1, 'two goes left of three are one');
});

test('Q: "Last week I did this lift in two halves. What do I have to beat?" Every set of it, and it was one time, not two', () => {
  const W = 7 * 24 * H, half = { 'db-bench': 2 };
  const rows = [0, 1].flatMap((k) => { const b = go(at + k * W + 4 * H, 'u4a', half, { partOf: at + k * W }); b.log.forEach((l) => { l.set += 2; }); return [go(at + k * W, 'u4a', half), b]; });
  for (const set of [1, 2, 3, 4]) assert.equal(lastTime(wholeRows(rows), { ex: 'db-bench', set })?.reps, 10);
  const bench = liftsView(rows, 4).lifts.find((l) => l.slot === 'db-bench');
  assert.deepEqual([bench.n, bench.state], [2, 'soon'], 'not four, and so not stalled');
});

test('A device with an older version drops whose go it is: the list gets it from the row, and the row keeps it when a copy comes without', async () => {
  const a = go(at, 'u4a', two), b = go(at + 4 * H, 'u4a', { 'close-press': 4 }, { partOf: at });
  const listed = ({ items, log, id, end, ...s }) => s, without = ({ partOf, ...s }: { partOf?: number; [k: string]: unknown }) => s;
  const storage = memoryStorage(), rows = records('lift', { rows: memoryRows() }), store = new StrengthStore(storage, MON);
  for (const g of [a, b]) await rows.put(g, { changed: g.at });
  store.edit((d) => { d.sessions = [b, a].map((g) => madeUp(without(listed(g)))); });
  assert.equal(store.sessions.length, 2);
  await takeIn(store, rows);
  assert.equal(new StrengthStore(storage, MON).sessions.length, 1);
  const late = b.at + 5000, bytes = await pack(without({ ...b, changed: late }));
  const ask = async (path) => (path.startsWith('/since/') ? { json: async () => (path === '/since/0' ? [{ kind: 'lift', id: String(b.at), changed: late, seq: 1, gone: null }] : []) } : { arrayBuffer: async () => bytes.buffer });
  await sync(madeUp({ ask, storage, person: 1, rows: { ride: null, lift: rows }, busy: () => false, came: () => {} }));
  const row = await rows.get(b.at);
  assert.deepEqual([row.changed, row.partOf], [late, at]);
  assert.ok(await keepLift(store, rows, madeUp({ ...listed(a), items: a.items, log: a.log })));
});

test('Q: "What does it say?" How many are left and until when, the lifts bright or faded, and nothing about what I didn’t do', () => {
  const now = at + 11 * H, open = stillOpen([go(at, 'u4a', two)], { now });
  const words = leftWords(open, { now, minutes: 22 }), end = restWords(open, now);
  assert.deepEqual([words.title, words.sub, words.moved], ['3 left', 'Bench and rows', '']);
  assert.deepEqual(words.later, ['Later', 'Open today'], 'what it does, and no other workout in it');
  assert.equal(end.title, 'Done for now');
  assert.equal(end.still, '3 lifts left, open today.');
  assert.equal(end.say, 'Good work. The other three stay open today.');
  const menu = menuOf(open.goes, open, kit);
  assert.deepEqual(menu.map((l) => [l.did, l.brief ?? '']), [[true, ''], [true, ''], [false, '4 sets'], [false, '4 sets'], [false, '3 sets']]);
  assert.match(endWords({ setsDone: 8, setsTotal: 19 }, 'Bench and rows', '', 'through tomorrow').sub, /The rest stays open through tomorrow\./);
  assert.doesNotMatch(JSON.stringify([words, end, menu]), /only|miss|fail|didn|skip|incomplete|behind|early/i);
  assert.ok(open.left.every((x) => EXERCISES[x.item.ex]) && dayAt(now) === MON);
});

test('Q: "All eight are ticked, and it says 7 sets in 18 minutes?" The end counts the whole workout, over every visit', () => {
  const was = go(at, 'u4a', two), rest = { ...was, items: was.items.slice(2) };
  const now = { ...go(at + 5 * H, 'u4a', { 'close-press': 4, 'hammer-curl': 4, 'lateral-raise': 3 }, { partOf: at }), items: rest.items };
  const last = summarize({ name: was.name, items: rest.items }, now.log, kit, { startedAt: now.at, endedAt: now.at + 21 * 60000, setsPlanned: 11 });
  const day = wholeDay([was, now], last, kit), vm = summaryView(day, { dayId: 'u4a' });
  assert.equal(resultLine(day), '19 sets in 31 minutes');
  assert.deepEqual([vm.title, vm.facts[0], vm.facts[2]], [`${was.name} done`, '19 sets', '31 min']);
  assert.equal(vm.lifts.length, 5, 'each of them under Details');
  assert.deepEqual(day.lifts.slice(2).map((l) => l.nextText), last.lifts.map((l) => l.nextText), 'next time is as it was saved');
  const early = wholeDay([was, { ...now, log: setsOf({ 'close-press': 2 }) }], summarize({ name: was.name, items: rest.items }, setsOf({ 'close-press': 2 }), kit, { startedAt: now.at, endedAt: now.at + 9 * 60000, setsPlanned: 11 }), kit);
  assert.equal(summaryView(early, { dayId: 'u4a' }).facts[0], '10 of 19 sets', 'stopped once more: so far, of the whole');
});

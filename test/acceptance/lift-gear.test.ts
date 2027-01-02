/**
 * "This warrants a system to effectively manage ability to adjusting equipment" (Dec 31). What a lifter asks when their gear changes:
 * do my lifts stay, what comes in for what goes, are my weights safe, is today only today, and can I take it back. Made-up lifter.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { DEFAULT_KIT, EXERCISES, fitLoad, perSide, weightsFor } from '../../src/strength/library.ts';
import { SPLITS, resolveDay } from '../../src/strength/program.ts';
import { changeWords, changed, haveWords } from '../../src/strength/kit.ts';
import { comesIn, effectOf, headline, leanWords, lines, sayEffect } from '../../src/strength/gear-change.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { programView } from '../../src/strength/render.ts';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.ts';
import { FITS } from '../../src/home/sets-fit.ts';
import { gearView } from '../../src/strength/gear.ts';
import { underOf } from '../../src/strength/teaching/under.ts';

const NOW = new Date(2026, 5, 15, 9).getTime(); // a Monday
const L = (weight, reps, more?) => ({ weight, reps, guess: false, last: 'up', ...more });
const LIFTS = { 'db-bench': L(35, 9), row: L(35, 10), 'close-press': L(22.5, 11), 'hammer-curl': L(17.5, 10), 'lateral-raise': L(7.5, 15) };
const day = (kit, lifts = LIFTS, id = 'u4a') => resolveDay(id, { kit, lifts }).items;
const it = (items, ex) => items.find((i) => i.ex === ex);
const state = (more = {}) => ({ days: 4, startAt: NOW - 28 * 864e5, planAt: NOW - 28 * 864e5, now: NOW, ease: false, usual: null, sessions: [], lifts: LIFTS, phase: 'build', superset: true, ...more });
const no = (...ids) => changed(DEFAULT_KIT, ids.map((id) => ({ id, on: false })));

test('Q: I swapped my dumbbells for pairs in tens. Does it ever ask for a weight I don’t have? Every lift, every day', () => {
  for (const fixed of [[10, 20, 30, 40, 50], [5, 10, 15, 20, 25, 30], [20], [8, 15], [12, 24]]) {
    const kit = changed(DEFAULT_KIT, [{ id: 'dumbbells', on: false }, { id: 'lightdb', set: fixed }]);
    for (const { days } of Object.values(SPLITS)) for (const id of days) for (const i of day(kit, LIFTS, id)) assert.ok(weightsFor(EXERCISES[i.ex], kit).includes(i.weight) || EXERCISES[i.ex].load === 'body', `${id} ${i.ex} at ${i.weight} with ${fixed}`);
  }
});
test('Q: The lift stays when one of my weights is near enough: lighter, with the reps to match, never heavier than my number', () => {
  const tens = changed(DEFAULT_KIT, [{ id: 'dumbbells', on: false }, { id: 'lightdb', set: [8, 10, 20, 30, 40] }]);
  const bench = it(day(tens), 'db-bench');
  assert.deepEqual([bench.weight, bench.reps, bench.made], [30, 13, { weight: 35, reps: 9 }]);
  assert.equal(fitLoad(EXERCISES['lateral-raise'], { ...DEFAULT_KIT, dumbbells: false, fixed: [20] }, { weight: 5, reps: 15 }), null, 'a 20 for a lateral raise at 5');
  assert.equal(fitLoad(EXERCISES['db-bench'], { ...DEFAULT_KIT, dumbbells: false, fixed: [15] }, { weight: 45, reps: 10 }), null, '15 is no bench press for someone at 45');
});
test('Q: I only own fixed pairs, nothing with a dial. Do I get dumbbell lifts, or push-ups for everything?', () => {
  const kit = changed(DEFAULT_KIT, [{ id: 'dumbbells', on: false }, { id: 'lightdb', set: [5, 10, 15, 20, 25, 30, 35, 40] }]);
  assert.deepEqual(day(kit).map((i) => i.ex), day(DEFAULT_KIT).map((i) => i.ex));
});
test('Q: No bench, for weeks. Does the floor press get my own numbers the second time, or a guess for ever?', () => {
  const kit = no('bench');
  const [first] = [it(day(kit), 'floor-press')];
  assert.ok(first.guess && first.swappedFrom === 'db-bench');
  const log = [1, 2, 3, 4].map(() => ({ kind: 'work', ex: 'floor-press', reps: first.reps, weight: first.weight, rir: 2 }));
  const lifts = { ...LIFTS, ...liftUpdates({ items: [first] }, nextForWorkout({ items: [first] }, log, kit), LIFTS) };
  const next = it(day(kit, lifts), 'floor-press');
  assert.ok(!next.guess);
  assert.deepEqual([next.weight, next.reps], [first.weight, first.reps + 1]);
});
test('Q: The bench comes back. Are my bench numbers where I left them?', () => {
  const back = changed(no('bench'), [{ id: 'bench', on: true }]);
  assert.deepEqual(day(back), day(DEFAULT_KIT));
});
test('Q: Nothing but the floor. Is it push-ups five times over?', () => {
  const kit = no('dumbbells', 'lightdb', 'ezbar', 'bench', 'legext', 'legcurl', 'bands');
  const plan = resolveDay('u4a', { kit, lifts: {} });
  assert.equal(new Set(plan.items.map((i) => i.ex)).size, plan.items.length, 'no lift twice');
  assert.deepEqual(plan.without, ['row', 'close-press', 'hammer-curl', 'lateral-raise']);
});
test('Q: Which plates? Two pairs of a size count, and the biggest first doesn’t lead into a corner', () => {
  assert.deepEqual(perSide(40, [25, 20, 20]), [20, 20]);
  assert.deepEqual(perSide(32.5, [45, 25, 10, 5, 2.5]), [25, 5, 2.5]);
  const two = changed(DEFAULT_KIT, [{ id: 'plates', add: [45] }]);
  assert.ok(Math.max(...weightsFor(EXERCISES['ez-rdl'], two)) === Math.max(...weightsFor(EXERCISES['ez-rdl'], DEFAULT_KIT)) + 90);
});

test('Q: Before I say yes, does it name what goes, what comes in, why, and how much stays?', () => {
  const e = effectOf(state(), DEFAULT_KIT, no('bench'), { day: 'u4a' });
  assert.equal(headline(e), '3 of today’s 5 lifts stay as they are.');
  assert.deepEqual(lines(e).map((l) => [l.out, l.in, l.why]), [['Bench press', 'Floor press', 'needs the bench'], ['Close-grip press', 'Overhead triceps extension', 'needs the bench']]);
  assert.equal(sayEffect(e), 'Bench press becomes floor press and close-grip press becomes overhead triceps extension. The rest stays.');
});
test('Q: The one-arm row stays without the bench. What do I lean on?', () => { // a fresh reader, Dec 31: its picture has a knee on the bench
  assert.equal(leanWords(effectOf(state(), DEFAULT_KIT, no('bench'), { day: 'u4a' })), 'One-arm row: without the bench, lean a hand on a chair.');
  assert.equal(leanWords(effectOf(state(), DEFAULT_KIT, no('ezbar'))), '');
  assert.match(underOf('row', 0, no('bench')), /chair/);
  assert.match(underOf('row', 0, DEFAULT_KIT), /on the bench/);
});
test('Q: I bought 60s and nothing changes. When do I get to use them?', () => {
  assert.equal(comesIn(DEFAULT_KIT, changed(DEFAULT_KIT, [{ id: 'lightdb', add: [60] }])), 'The 60 lb pair comes in once a lift is past 52.5 lb.');
  assert.equal(comesIn(DEFAULT_KIT, no('bench')), '');
});
test('Q: Heavier dumbbells came. Does that shuffle my lifts?', () => {
  const kit = changed(DEFAULT_KIT, [{ id: 'lightdb', add: [60] }]);
  assert.equal(headline(effectOf(state(), DEFAULT_KIT, kit)), 'All your lifts stay.');
  assert.deepEqual(changeWords(DEFAULT_KIT, kit), ['Fixed dumbbells: 60 lb added']);
  assert.equal(haveWords('lightdb', kit), '8, 15 and 60 lb pairs');
});

test('Q: "Just today": is tomorrow’s plan untouched, and does a lighter day leave my number alone?', () => {
  const store = new StrengthStore(memoryStorage(), NOW - 28 * 864e5);
  store.setPrefs({ days: 4 }); store.setLifts(LIFTS);
  const view = (now) => programView({ ...store.data, kit: store.kitAt(now), own: store.data.kit, away: store.away(now), lifts: store.lifts, sessions: store.sessions, now, pick: 'u4a', pickAt: now });
  store.setGear(changed(store.data.kit, [{ id: 'dumbbells', on: false }, { id: 'lightdb', set: [10, 20, 30] }]), { today: true, now: NOW });
  const today = view(NOW).workout;
  assert.equal(it(today.items, 'db-bench').weight, 30);
  const log = [1, 2, 3, 4].map(() => ({ kind: 'work', ex: 'db-bench', reps: 13, weight: 30, rir: 2 }));
  assert.equal(liftUpdates(today, nextForWorkout(today, log, store.kitAt(NOW)), store.lifts)['db-bench'], undefined, 'a 30 because the 35s are away is no news about the 35');
  assert.equal(it(view(NOW + 864e5).workout.items, 'db-bench').weight, 35, 'over by itself the next day');
  assert.deepEqual(store.data.kit, DEFAULT_KIT);
});
test('Q: Undo, after today and after for good', () => {
  const store = new StrengthStore(memoryStorage(), NOW);
  store.setGear(no('bench'), { now: NOW });
  assert.equal(store.kitAt(NOW).bench, false);
  assert.ok(store.undoGear(NOW));
  assert.equal(store.kitAt(NOW).bench, true);
  assert.ok(!store.undoGear(NOW), 'once');
  store.setGear(no('bench'), { today: true, now: NOW });
  store.undoGear(NOW);
  assert.equal(store.kitAt(NOW).bench, true);
});
test('Q: Does my laptop know about the 60s, and about today?', () => {
  assert.deepEqual(FITS.kit({ kit: { ...DEFAULT_KIT, fixed: [8, 60] }, seen: true }, true).kit.fixed, [8, 60]);
  assert.deepEqual(FITS.today({ away: { at: NOW, kit: { bench: false } } }, true).away.kit, { bench: false });
  assert.throws(() => FITS.today({ away: { at: NOW, kit: { bench: 'x' } } }, true));
});
test('Q: The cards that name the parts: mine, and only of what I have?', () => {
  const kit = changed(no('legext', 'legcurl', 'bands'), [{ id: 'lightdb', set: [10, 20] }]);
  const vm = gearView(kit);
  assert.deepEqual(vm.cards, ['1 Adjustable dumbbells', '2 Fixed dumbbells', '3 Bench notches', '6 EZ bar']);
  assert.match(vm.steps[1].text, /a pair of 10 lb and a pair of 20 lb/);
});

/** The coach with a page behind it that keeps the gear as the store would. */
async function coach(id = 'u4a') {
  let kit = { ...DEFAULT_KIT }, was = null;
  const done = [];
  const g = gym({ workout: { name: 'T', items: day(kit, LIFTS, id) }, key: null });
  g.buddy.gear = { kit: () => kit, effect: (to, today) => effectOf(state(), kit, to, today ? { day: id } : {}), do: (to, today) => { if (!to) { if (!was) return false; kit = was; was = null; return true; } was = kit; kit = to; done.push(today ? 'today' : 'always'); return true; } };
  await g.wait(20);
  const say = async (line) => { await g.say(line); await g.wait(9); return g.last(); };
  return { g, say, done, kit: () => kit };
}
test('Q: I say "no bench today". What do I hear, and does it wait for my yes?', async () => {
  const c = await coach();
  assert.match(await c.say('no bench today'), /Bench press becomes floor press.*Just today\?/);
  assert.deepEqual(c.done, []);
  assert.match(await c.say('yes'), /No bench, just today/);
  assert.deepEqual([c.done, c.kit().bench], [['today'], false]);
  assert.match(await c.say('undo the gear'), /back as it was/);
  assert.equal(c.kit().bench, true);
});
test('Q: "The bench is broken": does it guess for how long?', async () => {
  const c = await coach();
  assert.match(await c.say('the bench is broken'), /Just today, or until you change it\?/);
  assert.match(await c.say('from now on'), /becomes.*Until you change it\?/);
  await c.say('yes');
  assert.deepEqual(c.done, ['always']);
});
test('Q: A change that moves no lift needs no yes; a piece no lift uses gets a straight answer; and no means no', async () => {
  const c = await coach();
  await c.say('I got 60 pound dumbbells');
  assert.match(c.g.all(), /60 lb added\. Your lifts stay\./);
  assert.deepEqual(c.done, ['always']);
  assert.match(await c.say('I got a kettlebell'), /No lift here uses a kettlebell yet/);
  await c.say('no bench today');
  assert.match(await c.say('no'), /stays as it was/);
  assert.equal(c.kit().bench, true);
});

const fresh = () => new StrengthStore(memoryStorage() as unknown as Storage, NOW);
test('Q: No bench today, and then the 60s came, for good. Is the bench still mine tomorrow?', () => {
  const store = fresh(), tomorrow = NOW + 864e5;
  store.setGear({ ...store.kitAt(NOW), bench: false }, { today: true, now: NOW });
  store.setGear({ ...store.kitAt(NOW), fixed: [8, 15, 60] }, { now: NOW });
  assert.deepEqual([store.kitAt(NOW).bench, store.kitAt(tomorrow).bench, store.kitAt(tomorrow).fixed], [false, true, [8, 15, 60]]);
  store.undoGear(NOW);
  assert.deepEqual([store.kitAt(NOW).bench, store.kitAt(NOW).fixed], [false, [8, 15]], 'and undo takes back the 60s alone');
});

test('Q: I undo the 60s on my phone, after the laptop told it of a pull-up bar. Does the bar go with them?', () => {
  const store = fresh();
  store.setGear({ ...store.kitAt(NOW), fixed: [8, 15, 60] }, { now: NOW });
  store.setKit({ pullbar: true }); // as a copy from another device writes it
  store.undoGear(NOW);
  assert.deepEqual([store.data.kit.pullbar, store.data.kit.fixed], [true, [8, 15]]);
});

test('Q: "Put the gear back", said the day after. Does yesterday’s missing bench come back to haunt today?', () => {
  const store = fresh(), tomorrow = NOW + 864e5;
  store.setGear({ ...store.kitAt(NOW), bench: false }, { today: true, now: NOW });
  store.setGear({ ...store.kitAt(NOW), bands: false }, { today: true, now: NOW });
  assert.equal(store.undoGear(tomorrow), false, 'a change for one day is over with it');
  assert.deepEqual([store.kitAt(tomorrow).bench, store.kitAt(tomorrow).bands], [true, true]);
});

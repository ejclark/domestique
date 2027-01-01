/**
 * "What's the reasoning behind the deviance in behavior for something that's mechanically identical?" (Eric, Dec 31: the single-leg deadlift was the one
 * lift on his list whose weight could not be changed.) It stood in for a lift his gear can't do. So: every lift with a weight to set, on every day, with
 * any piece of gear missing, is set the same way and keeps what was set, whatever it stands in for. Made-up numbers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT, EXERCISES, weightsFor } from '../../src/strength/library.ts';
import { DAYS } from '../../src/strength/program.ts';
import { dayPlan } from '../../src/strength/build-up.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { tileWeight } from '../../src/strength/tile-weight.ts';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.ts';

const WEEK = 7 * 86400000, NOW = new Date(2027, 2, 1, 15).getTime();
/** The home gear, then the same with each piece the other way round: there where it was missing, gone where it was there. */
const KITS = [DEFAULT_KIT, ...Object.keys(DEFAULT_KIT).filter((k) => typeof DEFAULT_KIT[k] === 'boolean').map((k) => ({ ...DEFAULT_KIT, [k]: !DEFAULT_KIT[k] }))];
/** Has it a weight to set: none for the body or a band, and the triceps extension has one dumbbell light enough. */
const weighted = (it, kit) => !['body', 'band'].includes(EXERCISES[it.ex].load) && weightsFor(EXERCISES[it.ex], kit).length > 1;

/** What the browser keeps, whole. */
const box = (): Storage => ({ ...memoryStorage(), length: 0, clear() {}, key: () => null });
/** A lifter's phone: a day as its list shows it, a lift's control, and the same phone opened again. */
function phone(kit, startAt, storage = box()) {
  const store = new StrengthStore(storage, startAt);
  store.setKit(kit);
  const plan = (id) => dayPlan(id, { ...store.data, now: NOW });
  const w = tileWeight({ save: (ex, weight, guess) => store.setLifts({ [ex]: { weight, guess, own: !guess } }), draw: () => {} });
  const on = (id, ex) => plan(id).items.find((it) => it.ex === ex);
  return { store, plan, on, aim: (id, ex) => w.of(on(id, ex), { kit, history: () => ({ best: {} }) }), again: () => phone(kit, startAt, storage) };
}
/** Every lift with a weight (not one that missing gear puts there twice: that is one number for two plans), on every day, with every kit, in both halves of the lift rotation. */
function everyLift(see) {
  let stoodIn = 0;
  for (const kit of KITS) for (const startAt of [NOW, NOW - 5 * WEEK]) for (const id of Object.keys(DAYS)) for (const it of phone(kit, startAt).plan(id).items.filter((x, _, all) => weighted(x, kit) && all.filter((y) => y.ex === x.ex).length === 1)) {
    stoodIn += Number(Boolean(it.swappedFrom));
    see({ p: phone(kit, startAt), id, it, kit, name: `${it.ex} on ${id}${it.swappedFrom ? `, for ${it.swappedFrom}` : ''}` });
  }
  assert.ok(stoodIn > 50, 'lifts that stand in for another are among them');
}
/** One step on, or back where there is none, as a thumb does it. */
const step = (aim) => (aim.up ?? aim.down)();

test('Q: "Can I change that one?" Every lift on the list with a weight has its control, and what was set is there again after a reload, saved for that lift and no other', () => {
  everyLift(({ p, id, it, name }) => {
    const aim = p.aim(id, it.ex);
    assert.ok(aim, `${name}: no way to change it`);
    step(aim);
    const set = p.store.lifts[it.ex].weight;
    assert.notEqual(set, it.weight, name);
    assert.equal(p.aim(id, it.ex).was, `was ${it.weight}`, name);
    assert.deepEqual([p.again().on(id, it.ex).weight, p.again().on(id, it.ex).guess], [set, false], name);
    assert.deepEqual(Object.keys(p.store.lifts), [it.ex], `${name}: only its own`);
  });
});

test('Q: "That was a slip." Back where it was, it is the guess it was before, on every lift', () => {
  everyLift(({ p, id, it, name }) => {
    step(p.aim(id, it.ex));
    p.aim(id, it.ex).set(it.weight);
    const now = p.on(id, it.ex);
    assert.deepEqual([now.weight, now.guess, p.aim(id, it.ex).was], [it.weight, true, ''], name);
  });
  const p = phone({ ...DEFAULT_KIT, legcurl: false }, NOW), at = () => p.on('l4a', 'sl-rdl').weight;
  p.store.setUsual({ rdl: 40 });
  const guess = at();
  step(p.aim('l4a', 'sl-rdl')); p.aim('l4a', 'sl-rdl').set(guess);
  assert.equal(at(), guess, 'also for someone who said what they usually lift');
});

test('Q: "And next week?" The workout is done at the weight that was set, and the next time that day comes round it starts from there', () => {
  everyLift(({ p, id, it, kit, name }) => {
    step(p.aim(id, it.ex));
    const workout = p.plan(id), mine = p.on(id, it.ex);
    const log = Array.from({ length: mine.sets }, () => ({ kind: 'work', ex: it.ex, reps: mine.low, weight: mine.weight, rir: 2 })); // the low end of its range: neither up nor down
    p.store.addSession({ dayId: id, at: NOW, setsDone: log.length, lifts: [{ ex: it.ex, done: log.length }] }, liftUpdates(workout, nextForWorkout(workout, log, kit)));
    assert.equal(p.again().on(id, it.ex).weight, mine.weight, name);
  });
});

test('A lift that stands in keeps to the plan it stands in for, sets and reps, and takes nothing of how that one was going', () => {
  const p = phone({ ...DEFAULT_KIT, legcurl: false }, NOW);
  p.store.setLifts({ 'leg-curl': { weight: 20, reps: 15, high: 20, addSets: 1, tempo: true, guess: false, last: 'up' } });
  const plan = DAYS.l4a.items.find((it) => it.ex === 'leg-curl');
  p.aim('l4a', 'sl-rdl').set(25); p.aim('l4a', 'sl-rdl').ask?.take();
  const now = p.on('l4a', 'sl-rdl');
  assert.deepEqual([now.weight, now.low, now.high, now.sets, now.tempo, now.last, now.swappedFrom], [25, plan.low, plan.high, plan.sets, false, undefined, 'leg-curl']);
  assert.equal(p.store.lifts['leg-curl'].weight, 20);
});

test('Q: "My bar is at a friend\'s this month. Is my deadlift still where I left it?" The easier lift stands in again and is topped out, and the one it stands in for keeps its weight', () => {
  const seen = new Set(), mine = { weight: 35, reps: 8, tempo: false, guess: false, last: 'up' };
  for (const kit of KITS) for (const { id: ex, harder } of Object.values(EXERCISES)) for (const id of Object.keys(DAYS)) {
    const p = phone(kit, NOW), most = weightsFor(EXERCISES[ex], kit).at(-1);
    p.store.setLifts({ [ex]: { weight: most, reps: 20, high: 20, tempo: true, guess: false, last: 'hold', to: harder }, ...(harder && { [harder]: mine }) }); // he had moved on to the harder one
    const top = p.on(id, ex);
    if (!harder || top?.swappedFrom !== harder) continue;
    const workout = p.plan(id), k = workout.items.findIndex((it) => it.ex === ex);
    const log = Array.from({ length: top.sets }, () => ({ kind: 'work', ex, reps: top.high, weight: top.weight, rir: 3 }));
    const next = nextForWorkout(workout, log, kit);
    assert.equal('to' in next[k] && next[k].to, harder, `${ex} on ${id}: nowhere to go but the harder one`);
    p.store.addSession({ dayId: id, at: NOW, setsDone: log.length, lifts: [{ ex, done: log.length }] }, liftUpdates(workout, next));
    assert.deepEqual(p.store.lifts[harder], mine, `${ex} on ${id}, for ${harder}`);
    assert.equal(p.again().on(id, ex).weight, most, `${ex} on ${id}: and it stays where it was itself`);
    seen.add(`${ex} for ${harder}`);
  }
  assert.ok(seen.size >= 3, `pairs met: ${[...seen].join(', ')}`);
});

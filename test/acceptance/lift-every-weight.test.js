/**
 * "What's the reasoning behind the deviance in behavior for something that's mechanically identical?" (Eric, Dec 31: the single-leg deadlift was the one
 * lift on his list whose weight could not be changed.) It stood in for a lift his gear can't do. So: every lift with a weight to set, on every day, with
 * any piece of gear missing, is set the same way and keeps what was set, whatever it stands in for. Made-up numbers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT, EXERCISES, weightsFor } from '../../src/strength/library.js';
import { DAYS } from '../../src/strength/program.js';
import { dayPlan } from '../../src/strength/build-up.js';
import { StrengthStore, memoryStorage } from '../../src/strength/store.js';
import { fit } from '../../src/home/sets-fit.js';
import { liftLine } from '../../src/strength/render.js';
import { tileWeight } from '../../src/strength/tile-weight.js';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.js';
import { pendingFrom, saveSet } from '../../src/strength/watch-save.js';

const WEEK = 7 * 86400000, NOW = new Date(2027, 2, 1, 15).getTime();
/** The home gear, then the same with each piece the other way round: there where it was missing, gone where it was there. */
const KITS = [DEFAULT_KIT, ...Object.keys(DEFAULT_KIT).filter((k) => typeof DEFAULT_KIT[k] === 'boolean').map((k) => ({ ...DEFAULT_KIT, [k]: !DEFAULT_KIT[k] }))];
/** Has it a weight to set: none for the body or a band, and the triceps extension has one dumbbell light enough. */
const weighted = (it, kit) => !['body', 'band'].includes(EXERCISES[it.ex].load) && weightsFor(EXERCISES[it.ex], kit).length > 1;

/** What the browser keeps, whole. */
const box = ()          => ({ ...memoryStorage(), length: 0, clear() {}, key: () => null });
/** A lifter's phone: a day as its list shows it, a lift's control, and the same phone opened again. */
function phone(kit, startAt, storage = box()) {
  const store = new StrengthStore(storage, startAt);
  store.setKit(kit);
  const plan = (id) => dayPlan(id, { ...store.data, now: NOW });
  const w = tileWeight({ save: (ex, _lb, kept) => store.setLifts({ [ex]: kept }), draw: () => {} });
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
    p.store.addSession({ dayId: id, at: NOW, setsDone: log.length, lifts: [{ ex: it.ex, done: log.length }] }, liftUpdates(workout, nextForWorkout(workout, log, kit), {}));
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

test('Q: "My bar is at a friend\'s this month. Is my deadlift still where I left it?" A lift at the top of its steps moves on to a harder one, and the weight he already has there stays, whoever it stood in for', () => {
  const pairs = new Set        (), before = { weight: 35, reps: 8, tempo: false, guess: false, last: 'up' };
  for (const kit of KITS) for (const startAt of [NOW, NOW - 5 * WEEK]) for (const id of Object.keys(DAYS)) for (const { id: ex, harder } of Object.values(EXERCISES).filter((x) => x.harder)) for (const moved of [false, true]) {
    const p = phone(kit, startAt), most = weightsFor(EXERCISES[ex], kit).at(-1);
    p.store.setLifts({ [ex]: { weight: most, reps: 20, high: 20, tempo: true, guess: false, last: 'hold', ...(moved && { to: harder }) }, [harder]: before });
    const top = p.on(id, ex);
    if (!top) continue;
    const workout = p.plan(id), log = Array.from({ length: top.sets }, () => ({ kind: 'work', ex, reps: top.high, weight: top.weight, rir: 3 }));
    const name = `${ex} on ${id}${top.swappedFrom ? `, for ${top.swappedFrom}` : ''}`, up = liftUpdates(workout, nextForWorkout(workout, log, kit), p.store.lifts);
    assert.equal(up[ex].to, harder, `${name}: nowhere to go but the harder one`);
    p.store.addSession({ dayId: id, at: NOW, setsDone: log.length, lifts: [{ ex, done: log.length }] }, up);
    const { start, ...kept } = p.store.lifts[harder], guess = nextForWorkout(workout, log, kit).find((n) => n.ex === ex).weight, then = p.again().on(id, harder);
    assert.deepEqual(kept, before, name); assert.equal(start, guess, name);
    if (then) assert.deepEqual([then.weight, then.guess], [Math.min(guess, before.weight), true], `${name}: begun at the lighter of the two`);
    pairs.add(`${ex} > ${harder}${top.swappedFrom ? ' as a stand-in' : ''}`);
  }
  assert.ok(pairs.size >= 12, `pairs met: ${[...pairs].join(', ')}`);
  const p = phone(DEFAULT_KIT, NOW), item = { ex: 'rdl', sets: 3, low: 8, high: 20, reps: 20, weight: 52.5, tempo: true };
  const log = Array.from({ length: 3 }, () => ({ kind: 'work', ex: 'rdl', reps: 20, weight: 52.5, rir: 3 }));
  const fresh = (lifts) => liftUpdates({ items: [item] }, nextForWorkout({ items: [item] }, log, p.store.kit), lifts)['ez-rdl'];
  assert.equal(fresh({}).guess, true, 'one he never did begins at a guess');
  assert.equal(fresh({ 'ez-rdl': { weight: 20, guess: true } }).guess, true, 'and so does one that was only guessed');
  const both = { items: [{ ex: 'ez-rdl', sets: 3, low: 8, high: 12, reps: 10, weight: 20, guess: true }, item] }, done = [...log, ...log.map((r) => ({ ...r, ex: 'ez-rdl', reps: 10, weight: 20, rir: 2 }))];
  assert.deepEqual(liftUpdates(both, nextForWorkout(both, done, p.store.kit), {})['ez-rdl'].guess, false, 'but not one that was lifted that same day');
});

test('Q: "I put a rep count right on the finish page." The weight of the harder lift stays through that too, and comes back out of a count that had it wrong', () => {
  const p = phone(DEFAULT_KIT, NOW), his = { weight: 35, reps: 8, tempo: false, guess: false, last: 'up' };
  p.store.setLifts({ rdl: { weight: 52.5, reps: 20, high: 20, tempo: true, guess: false, last: 'hold' }, 'ez-rdl': his });
  const before = structuredClone(p.store.lifts), workout = { name: 'Made up', items: [p.on('l4a', 'rdl')] }, [it] = workout.items;
  const log = Array.from({ length: it.sets }, () => ({ kind: 'work', ex: 'rdl', reps: 20, weight: 52.5, rir: 3 }));
  p.store.addSession({ dayId: 'l4a', at: NOW, setsDone: it.sets, lifts: [] }, liftUpdates(workout, nextForWorkout(workout, log, p.store.kit), before));
  const ending = pendingFrom({ session: { startedAt: NOW, endedAt: NOW + 1, log }, workout, sum: { name: 'Made up' }, before, after: p.store.lifts });
  for (const reps of [12, 20]) { assert.ok(saveSet(p.store, ending, 0, reps)); assert.deepEqual({ ...p.store.lifts['ez-rdl'], start: 0 }, { ...his, start: 0 }, `after ${reps}`); }
  assert.equal(p.store.lifts.rdl.to, 'ez-rdl');
});

/** Moved up from the dumbbell deadlift at its top to the bar's, which he last did at `had` long ago. */
function movedUp(had        ) {
  const p = phone(DEFAULT_KIT, NOW);
  p.store.setLifts({ rdl: { weight: 52.5, reps: 20, high: 20, tempo: true, guess: false, last: 'hold' }, 'ez-rdl': { weight: had, reps: 9, guess: false, last: 'up' } });
  const workout = p.plan('l4a'), it = p.on('l4a', 'rdl'), log = Array.from({ length: it.sets }, () => ({ kind: 'work', ex: 'rdl', reps: 20, weight: 52.5, rir: 3 }));
  const next = nextForWorkout(workout, log, p.store.kit);
  p.store.addSession({ dayId: 'l4a', at: NOW, setsDone: it.sets, lifts: [] }, liftUpdates(workout, next, p.store.lifts));
  return { p, guess: next.find((n) => n.ex === 'rdl').weight, on: () => p.again().on('l4a', 'ez-rdl') };
}

test('Q: "150 on the bar? That was last spring." Moved up to a lift he once did much heavier, he begins at the worked-out guess, sees what he had, and one pick has it back', () => {
  const { p, guess, on } = movedUp(150);
  assert.ok(guess < 150);
  assert.deepEqual([on().weight, on().guess, p.store.lifts['ez-rdl'].weight], [guess, true, 150], 'never more than the guess, and the old weight is kept');
  assert.equal(fit('weights', { lifts: p.store.lifts })?.lifts['ez-rdl'].start, guess, 'and his other device is told the same');
  const l = liftLine(on(), DEFAULT_KIT, { markGuess: true });
  assert.match(l.note, /you had 150 lb/); assert.equal(l.brief, 'you had 150');
  step(p.aim('l4a', 'ez-rdl')); p.aim('l4a', 'ez-rdl').set(guess); p.aim('l4a', 'ez-rdl').ask?.take();
  assert.deepEqual([on().weight, on().had], [guess, 150], 'a slip, taken back, costs nothing');
  p.aim('l4a', 'ez-rdl').set(150); p.aim('l4a', 'ez-rdl').ask?.take();
  assert.deepEqual([on().weight, on().guess], [150, false], 'his own word goes');
});

test('Q: "I only ever did 40 on the bar." A weight of his own lighter than the guess is where he begins; and once the lift is done, it goes by what was lifted', () => {
  const { p, guess, on } = movedUp(40);
  assert.ok(guess > 40);
  assert.deepEqual([on().weight, on().guess], [40, true]);
  assert.equal(liftLine(on(), DEFAULT_KIT, { markGuess: true }).brief, 'new: harder');
  const heavy = movedUp(150), workout = heavy.p.plan('l4a'), it = heavy.on();
  const log = Array.from({ length: it.sets }, () => ({ kind: 'work', ex: 'ez-rdl', reps: it.low, weight: it.weight, rir: 2 }));
  heavy.p.store.addSession({ dayId: 'l4a', at: NOW + 1, setsDone: it.sets, lifts: [] }, liftUpdates(workout, nextForWorkout(workout, log, p.store.kit), heavy.p.store.lifts));
  assert.deepEqual([heavy.on().weight, heavy.on().guess, heavy.on().had], [heavy.guess, false, undefined]);
});

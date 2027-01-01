/**
 * "Lighter today. Do I have to put it back myself next time?" No: a weight taken lighter for a day is that day's only, and the coach says why it is
 * back. Twice running it is theirs (ADR 0157). What was lowered for something that hurts never comes back by this rule. Made-up numbers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { dayPlan } from '../../src/strength/build-up.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { tileWeight } from '../../src/strength/tile-weight.ts';
import { heldToday, liftUpdates, nextForWorkout, onlyToday } from '../../src/strength/progression.ts';
import { finishLine } from '../../src/strength/words.ts';
import { summarize } from '../../src/strength/summary.ts';
import { liftLine } from '../../src/strength/render.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { pendingFrom, saveSet } from '../../src/strength/watch-save.ts';
import { introLine, nowLine, restLine } from '../../src/strength/buddy-words.ts';
import { fit } from '../../src/home/sets-fit.ts';
import { forTheRoad } from '../../src/home/sync.ts';
import { lightDays } from '../../tools/strength/light-days.mts';
import { gym } from '../strength/buddy-gym.ts';

const NOW = new Date(2027, 2, 1, 15).getTime(), EX = 'db-bench';
type Sets = [weight: number, reps: number, cut?: string][];
const box = (): Storage => ({ ...memoryStorage(), length: 0, clear() {}, key: () => null });
/** A lifter's phone with 35 lb of their own on the bench. week(): a workout of it, as its page ends one. */
function phone(mine: object = { weight: 35, reps: 10, guess: false, last: 'hold' }) {
  const store = new StrengthStore(box(), NOW), aims = tileWeight({ save: (ex, _lb, kept) => store.setLifts({ [ex]: kept }), draw: () => {} });
  store.setKit(kit);
  store.setLifts({ [EX]: mine });
  const plan = () => dayPlan('u4a', { ...store.data, now: NOW }), bench = () => plan().items.find((it) => it.ex === EX);
  let n = 0;
  const week = (sets: Sets, { held = false }: {held?: boolean} = {}) => {
    aims.forget();
    const workout = heldToday({ name: 'Pretend day', items: [bench()] }, held ? [{ ex: EX, asIs: true }] : []), at = NOW + (n += 1);
    const log = sets.map(([weight, reps, cut], k) => ({ kind: 'work', ex: EX, load: 'each', set: k + 1, weight, reps, rir: 2, ...(cut && { cut }) }));
    const sum = summarize(workout, log, kit, { startedAt: at, endedAt: at + 60000, setsPlanned: 4 }), before = { ...store.lifts };
    store.addSession({ dayId: 'u4a', at, setsDone: log.length, lifts: [] }, liftUpdates(workout, nextForWorkout(workout, log, kit), before));
    return { sum, pending: pendingFrom({ session: { startedAt: at, endedAt: at + 60000, log }, workout, sum, before, after: store.lifts }) };
  };
  return { store, plan, bench, week, forget: () => aims.forget(), aim: () => aims.of(bench(), { kit, history: () => ({ best: {} }) }) };
}
const light: Sets = [[30, 10], [30, 10], [30, 10]];

test('Q: "I went lighter today. What is there next time?" Your usual weight, and the finish says so', () => {
  const p = phone(), { sum } = p.week(light);
  assert.deepEqual([p.bench().weight, p.store.lifts[EX].last], [35, 'light']);
  assert.match(sum.lifts[0].nextText, /^Back to 35 lb each hand next time, aim for \d+ reps: today was a light one$/);
  assert.deepEqual(sum.lifts[0].mark, { to: 'same', word: '35 lb' });
  assert.match(finishLine(sum), /Your usual weights next time/);
});

test('from the first set at their own weight, too: lighter from there on is still a light day', () => {
  const p = phone();
  p.week([[35, 9], [30, 10], [30, 10]]);
  assert.equal(p.bench().weight, 35);
});

test('Q: "And if I go lighter again?" Twice running it is your weight; a day at the old one in between starts the count anew', () => {
  const p = phone();
  p.week(light); p.week(light);
  assert.deepEqual([p.bench().weight, p.store.lifts[EX].last], [30, 'hold']);
  const q = phone();
  q.week(light); q.week([[35, 9], [35, 9], [35, 9]]); q.week(light);
  assert.equal(q.bench().weight, 35);
});

test('Q: "Something hurt, so I went lighter. Will it send me back up?" Never by this rule: not where it was told, not where a set was stopped for it', () => {
  const told = phone(); told.week(light, { held: true });
  assert.equal(told.bench().weight, 30);
  for (const cut of ['pain', 'stuck']) { const p = phone(); p.week([[30, 10], [30, 9, cut], [30, 10]]); assert.ok(p.bench().weight <= 30, cut); }
});

test('told halfway in the workout, by voice: what the coach held stays down, and no mark of it goes online', async () => {
  const p = phone(), workout = p.plan(), g = gym({ workout, warmup: false, key: null });
  g.session.holdLight([{ ex: EX, weight: 30 }]);
  const ended = heldToday(workout, g.session.steps), item = ended.items.find((it) => it.ex === EX);
  assert.equal(item.stays, true);
  assert.equal(workout.items.find((it) => it.ex === EX).stays, undefined, 'the plan itself is not touched');
  assert.doesNotMatch(JSON.stringify(forTheRoad('lift', { id: 1, items: ended.items, log: [] })), /stays/);
  const sets = [1, 2, 3].map((set) => ({ kind: 'work', ex: EX, set, weight: 30, reps: 10, rir: 2 }));
  assert.equal(nextForWorkout({ items: [item] }, sets, kit)[0].weight, 30);
});

test('what is for today only, one reason at a time; the fewest reps of the plan are enough, and a mark of their own is added once', () => {
  const item = phone().bench();
  assert.equal(onlyToday(item, 30, kit), true); assert.equal(onlyToday(item, 35, kit), false); assert.equal(onlyToday(item, 40, kit), false);
  for (const more of [{ guess: true }, { light: true }, { asIs: true }, { stays: true }, { had: 40 }, { last: 'light' }, { ex: 'push-up' }]) assert.equal(onlyToday({ ...item, ...more }, 30, kit), false, JSON.stringify(more));
  const p = phone(); p.week([[30, item.low], [30, item.low], [30, item.low]]);
  assert.equal(p.bench().weight, 35);
  const marked = heldToday({ items: [{ ex: EX, asIs: true }, { ex: 'row' }, { ex: 'curl' }] }, [{ ex: EX, asIs: true }, { ex: 'row', stays: true }, { ex: 'curl' }]);
  assert.deepEqual(marked.items, [{ ex: EX, asIs: true }, { ex: 'row', stays: true }, { ex: 'curl' }]);
});

test('too heavy is not a light day: short at the lighter weight as well, or a raise turned down for the weight before it', () => {
  const short = phone(); short.week([[30, 6], [30, 6], [30, 6]]);
  assert.ok(short.bench().weight < 30);
  const up = { weight: 35, reps: 8, guess: false, last: 'up' };
  const raised = phone(up); raised.week(light);
  assert.equal(raised.bench().weight, 30, 'back where they came from: 35 was never theirs yet');
  const lighter = phone(up); lighter.week([[25, 10], [25, 10], [25, 10]]);
  assert.equal(lighter.bench().weight, 35, 'lighter than that is a light day');
});

test('a guess, and a harder version begun lighter, go by what was lifted, as before', () => {
  const guess = phone({ weight: 35, guess: true }); guess.week(light);
  assert.equal(guess.bench().weight, 30);
  const harder = phone({ weight: 35, reps: 10, guess: false, start: 30 });
  assert.equal(harder.bench().had, 35);
  harder.week([[25, 10], [25, 10], [25, 10]]);
  assert.equal(harder.bench().weight, 25);
});

test('Q: "I set it lighter before I start. Is my weight gone?" No: that day is lighter, the list says what comes after, and the saved weight stands', () => {
  const p = phone();
  p.aim().down();
  assert.deepEqual([p.bench().weight, p.bench().usual, p.store.lifts[EX].weight, p.store.lifts[EX].day], [30, 35, 35, 30]);
  assert.match(liftLine(p.bench(), kit).note, /back to 35 lb after/);
  p.aim().up();
  assert.deepEqual([p.bench().weight, p.bench().usual, p.store.lifts[EX].day], [35, undefined, 0], 'a slip is undone');
  p.aim().down(); p.aim().down(); p.week([[25, 10], [25, 10], [25, 10]]);
  assert.deepEqual([p.bench().weight, p.store.lifts[EX].day], [35, 0]);
  p.aim().set(40);
  assert.deepEqual([p.bench().weight, p.store.lifts[EX].weight, p.store.lifts[EX].last], [40, 40, 'hold'], 'heavier is kept as it always was');
});

test('set lighter, and the page opened again before Start: lighter still, or back to their own, goes by the same saved weight', () => {
  const reopened = () => { const p = phone(); p.aim().down(); p.forget(); return p; };
  const less = reopened(); less.aim().down();
  assert.deepEqual([less.store.lifts[EX].weight, less.store.lifts[EX].day, less.bench().weight], [35, 25, 25]);
  const back = reopened(); back.aim().up();
  assert.deepEqual([back.store.lifts[EX].weight, back.store.lifts[EX].day, back.bench().weight, back.bench().usual], [35, 0, 35, undefined]);
});

test('a day set lighter and then lifted at their own weight all the same is no light day', () => {
  const p = phone();
  p.aim().down(); p.week([[35, 9], [35, 9], [35, 9]]);
  assert.deepEqual([p.bench().weight, p.store.lifts[EX].last, p.store.lifts[EX].day], [35, 'hold', 0]);
});

test('a raise waiting on the list is turned down there, as after a set of it', () => {
  const p = phone({ weight: 35, reps: 8, guess: false, last: 'up' });
  p.aim().down();
  assert.deepEqual([p.store.lifts[EX].weight, p.bench().usual], [30, undefined]);
});

test('another device gets both numbers, and one that knows nothing of light days still has their usual weight', () => {
  const p = phone();
  p.aim().down();
  const sent = fit('weights', { lifts: p.store.lifts })?.lifts[EX];
  assert.deepEqual([sent.weight, sent.day], [35, 30]);
});

test('a count put right on the finish page works the same day out again', () => {
  const p = phone(), { pending } = p.week(light);
  saveSet(p.store, pending, 1, 9);
  assert.deepEqual([p.bench().weight, p.store.lifts[EX].last], [35, 'light']);
  saveSet(p.store, pending, 1, 5);
  assert.notEqual(p.store.lifts[EX].last, 'light', 'a set that fell short: the old rules');
});

test('Q: "35 again? I had 30 last time." The coach says why, once, before the first set of it, and the list does too', () => {
  const p = phone(); p.week(light);
  assert.match(liftLine(p.bench(), kit).note, /back to your weight: last time was light/);
  const steps = buildSteps({ items: [p.bench()] }, { superset: false, kit, warmup: false }).filter((s) => s.kind === 'work'), why = /Back to your usual: last time was a light day\./;
  assert.match(introLine(steps[0], kit), why);
  assert.match(nowLine(steps[0], kit, true), why);
  for (const o of [{ gate: true, move: true }, { gate: false, move: true, sec: 10 }, { gate: true, move: true, sec: 10 }, { gate: false, move: false, changed: true }]) assert.match(restLine({ sec: 90, next: steps[0], kit, changed: false, ...o }), why, JSON.stringify(o));
  assert.doesNotMatch(restLine({ sec: 90, next: steps[1], kit, move: false, gate: false, changed: true }), why, 'not before the second');
  assert.doesNotMatch(introLine({ ...steps[0], weight: 30 }, kit), why, 'not once they set another');
  p.week([[35, 9], [35, 9], [35, 9]]);
  assert.doesNotMatch(liftLine(p.bench(), kit).note + introLine(buildSteps({ items: [p.bench()] }, { superset: false, kit, warmup: false })[0], kit), /light/);
});

test('Q: "Make it 30." It is done, and the coach says it is for today: a number heard wrong does not follow them home either', async () => {
  const p = phone(), g = gym({ workout: { name: 'Pretend day', items: [p.bench()] }, warmup: false, key: null });
  await g.wait(8);
  await g.say('make it 30'); await g.wait(4);
  assert.match(g.all(), /30 pounds each hand\..* Just for today: 35 again next time\./);
  await g.say('make it 25'); await g.wait(4);
  assert.equal(g.all().match(/Just for today/g).length, 1, 'said once');
  assert.equal(g.session.step.weight, 25);
});

test('Q: "It put me back at 35. I want 30." Minus on the list wins at once, with no second light day to wait for', () => {
  const p = phone(); p.week(light);
  p.aim().down();
  assert.deepEqual([p.store.lifts[EX].weight, p.store.lifts[EX].day, p.bench().weight, p.bench().usual], [30, undefined, 30, undefined]);
  assert.doesNotMatch(liftLine(p.bench(), kit).note ?? '', /back to/);
});

test('Q: "Stay at 30." Theirs from now on, the first day as well, and the coach says so; "stay at 30 today" is for today', async () => {
  const day = (item) => gym({ workout: { name: 'Pretend day', items: [item] }, warmup: false, key: null });
  const after = (g, item) => nextForWorkout(heldToday({ items: [item] }, g.session.steps), [1, 2, 3].map(() => ({ kind: 'work', ex: EX, weight: 30, reps: 10, rir: 2 })), kit)[0].weight;
  const p = phone(), item = p.bench();
  for (const [line, next, said] of [['stay at 30', 30, /from now on/], ['make it 30 from now on', 30, /from now on/], ['stay at 30 today', 35, /35 again next time/]] as [string, number, RegExp][]) {
    const g = day(item); await g.wait(8); await g.say(line); await g.wait(4);
    assert.equal(g.session.step.weight, 30, line); assert.match(g.all(), said, line); assert.equal(after(g, item), next, line);
  }
  const g = day(item); await g.wait(8); await g.say('make it 30'); await g.wait(4); await g.say('no, stay at 30'); await g.wait(4);
  assert.match(g.all(), /35 again next time\.[^]*That's your weight from now on\./, 'told what comes, and overruled on the spot');
  assert.equal(after(g, item), 30);
  p.week(light);
  const again = day(p.bench()); await again.wait(8); await again.say('make it 30'); await again.wait(4);
  assert.match(again.all(), /Back to your usual: last time was a light day\.[^]*That's your weight from now on\./);
  assert.equal(after(again, p.bench()), 30);
});

test('nothing is promised of a weight that was never theirs, or that the day itself made light', () => {
  const item = phone().bench(), says = (more) => { const [s] = buildSteps({ items: [{ ...item, ...more }] }, { superset: false, kit, warmup: false }).filter((x) => x.kind === 'work') as {usual?: number, back?: number}[]; return [s.usual, s.back]; };
  assert.deepEqual(says({}), [35, undefined]);
  assert.deepEqual(says({ last: 'light' }), [undefined, 35]);
  assert.deepEqual(says({ weight: 30, usual: 35 }), [35, undefined]);
  for (const more of [{ guess: true }, { light: true }, { asIs: true }, { had: 40 }, { last: 'up' }, { ex: 'band-pull-apart', weight: 1 }]) assert.deepEqual(says(more), [undefined, undefined], JSON.stringify(more));
});

test('a weight held for what hurts gets no word of when it comes back', () => {
  const p = phone(), held = gym({ workout: { name: 'Pretend day', items: [p.bench()] }, warmup: false, key: null });
  held.session.holdLight([{ ex: EX, weight: 30 }]);
  assert.equal((held.b as unknown as {justToday(ex: string): string}).justToday(EX), '', 'not of a weight held for what hurts');
});

test('how often the weight that came back is turned down is counted from the saved lifts', () => {
  const row = (at, weight, kept, last) => ({ at, log: [{ ex: EX, kind: 'warmup', weight: 10 }, { ex: EX, kind: 'work', weight }], weights: { [EX]: { weight: kept, last } } });
  assert.deepEqual(lightDays([row(4, 30, 30, 'hold'), row(1, 30, 35, 'light'), row(2, 35, 35, 'hold'), row(3, 30, 35, 'light'), row(5, 25, 30, 'light')]), { came: 2, turned: 1 });
  assert.deepEqual(lightDays([row(1, 30, 35, 'light'), { ...row(2, 30, 30, 'hold'), discarded: true }, { at: 3 }]), { came: 0, turned: 0 });
});

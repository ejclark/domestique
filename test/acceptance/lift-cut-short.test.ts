/**
 * "I'm just trying to make sure workouts adjust to the lifts we have completed" (the owner, Jan 1): a workout stopped early, then the
 * questions he'd ask the first screen the morning after. Through the store and the first screen's own view.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { programView, summaryView } from '../../src/strength/render.ts';
import { dayPlan } from '../../src/strength/build-up.ts';
import { sessionLifts } from '../../src/strength/summary.ts';
import { whole } from '../../src/strength/visits.ts';
import { weeklySets } from '../../src/strength/program.ts';
import { carryOver } from '../../src/strength/carry.ts';
import { carriedOn, frontLine } from '../../src/strength/front.ts';

const MON = new Date(2027, 2, 1).getTime(); // a Monday
const at = (day: number, h = 7) => new Date(2027, 2, 1 + day, h).getTime();
const IDS = { bench: 'u4a', thighs: 'l4a', incline: 'u4b', hips: 'l4b' };

/** A phone on the four-day week. did: [day of the week, workout, lifts done in full (all when left out)] */
function phone(did: [number, keyof typeof IDS, number?][], { sore = false } = {}) {
  const store = new StrengthStore(memoryStorage() as unknown as Storage, MON);
  store.setKit({ ...store.kit, legcurl: false });
  store.setPrefs({ days: 4, ease: false }, MON);
  for (const [day, name, n = 99] of did) {
    const { items } = dayPlan(IDS[name], { ...store.data, kit: store.kit, lifts: store.lifts, sessions: [], now: at(day) });
    const lifts = items.map((it, k) => ({ ex: it.ex, name: it.ex, planned: it.sets, done: k < n ? it.sets : 0, sets: '', nextText: '' }));
    store.addSession({ dayId: IDS[name], name, at: at(day), coached: true, minutes: 20, setsDone: lifts.reduce((a, l) => a + l.done, 0), setsPlanned: lifts.reduce((a, l) => a + l.planned, 0), lifts: sessionLifts({ lifts }, { sore }) });
  }
  return store;
}
const view = (store: StrengthStore, now: number) => programView({ ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions, now });
const lifts = (v: ReturnType<typeof view>): string[] => v.workout.items.map((it) => it.ex);
const line = (v: ReturnType<typeof view>) => frontLine({ ...v, note: null, easy: { offer: false } })?.say;

test('he squats and stops: the day comes back with only what he missed', () => {
  const v = view(phone([[0, 'bench'], [1, 'thighs', 1]]), at(2));
  assert.equal(v.today.id, 'l4a');
  assert.deepEqual(lifts(v), ['sl-rdl', 'rdl', 'leg-extension', 'calf-raise']);
  assert.equal(line(v), 'Picks up where Tuesday ended. Do it all?');
  assert.ok(v.today.minutes < view(phone([[0, 'bench']]), at(1)).today.minutes, 'and it is shorter');
});

test('one press and it is the whole workout again; one more and it is not', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]]);
  store.setPrefs({ asWritten: view(store, at(2)).carry.at });
  const all = view(store, at(2));
  assert.equal(lifts(all)[0], 'db-squat');
  assert.equal(line(all), 'Pick up where Tuesday ended?');
  store.setPrefs({ asWritten: null });
  assert.equal(lifts(view(store, at(2))).length, 4);
});

test('there is no day left for the rest: no workout of the week is lost for it, and that one takes in what was missed', () => {
  const store = phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]), v = view(store, at(6));
  assert.equal(v.today.id, 'l4b', 'the hips stay in the week');
  const usual = dayPlan('l4b', { ...store.data, kit: store.kit, lifts: store.lifts, sessions: [], now: at(6) }).items.map((it) => it.ex);
  const into = lifts(v).filter((x) => !usual.includes(x));
  assert.ok(into.length && into.every((x) => ['rdl', 'leg-extension'].includes(x)), into.join());
  assert.ok(!lifts(v).includes('db-squat'), 'what he did stays done');
  assert.equal(new Set(lifts(v)).size, lifts(v).length, 'and nothing is there twice');
  assert.match(line(v) ?? '', /^\d lifts? from Friday came over\. Undo\?$/);
  store.setPrefs({ asWritten: v.carry.at });
  assert.deepEqual(lifts(view(store, at(6))), usual);
  assert.ok(v.today.minutes <= view(store, at(6)).today.minutes + 1, 'no longer than planned');
});

test('more than half done: the day is done, as before, and nothing follows him', () => {
  const v = view(phone([[0, 'bench'], [1, 'thighs', 4]]), at(3));
  assert.equal(v.today.id, 'u4b');
  assert.equal(v.carry, null);
});

test('something was sore: nothing of that workout is moved, and nothing says why', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]], { sore: true }), v = view(store, at(2));
  assert.equal(v.carry, null);
  assert.equal(lifts(v).length, 5);
  assert.ok(!JSON.stringify(store.data.sessions).includes('sore'));
  const late = view(phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]], { sore: true }), at(6));
  assert.equal(late.carry, null);
});

test('on Monday the week starts over, whole', () => {
  for (const day of [7, 8]) assert.equal(view(phone([[0, 'bench'], [1, 'incline'], [5, 'thighs', 1]]), at(day)).carry, null);
});

test('stopped twice: what both left, and nothing he finished', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]]), two = view(store, at(2)).workout.items;
  const rows = two.map((it, k) => ({ ex: it.ex, name: it.ex, planned: it.sets, done: k ? 0 : it.sets, sets: '', nextText: '' }));
  store.addSession({ dayId: 'l4a', at: at(2), setsDone: two[0].sets, setsPlanned: two.reduce((a, it) => a + it.sets, 0), lifts: sessionLifts({ lifts: rows }) });
  assert.deepEqual(lifts(view(store, at(3))), ['rdl', 'leg-extension', 'calf-raise']);
});

test('a plan without a calendar stays as it is', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]]);
  store.setPrefs({ days: 3 }, MON);
  assert.equal(view(store, at(2)).carry, null);
});

test('over random weeks: never longer than planned, never a lift twice, and the plan of the week reads as written', () => {
  let s = 7; const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  for (let k = 0; k < 150; k++) {
    const order: (keyof typeof IDS)[] = r() < 0.5 ? ['bench', 'thighs', 'incline', 'hips'] : ['bench', 'incline', 'thighs', 'hips'];
    const days = [0, 1, 2, 3, 4, 5].filter(() => r() < 0.6), store = phone(days.slice(0, 3).map((d, i) => [d, order[i], r() < 0.5 ? 1 : 99]));
    for (const day of [5, 6]) {
      const v = view(store, at(day, 20)), usual = dayPlan(v.today.id, { ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions, now: at(day, 20) });
      assert.equal(new Set(lifts(v)).size, v.workout.items.length);
      if (!v.carry) { assert.deepEqual(lifts(v), usual.items.map((it) => it.ex)); continue; }
      const kept = view(Object.assign(phone([]), { data: { ...store.data, asWritten: v.carry.at } }), at(day, 20));
      assert.ok(v.today.minutes <= kept.today.minutes + 1, `${v.today.minutes} against ${kept.today.minutes}`);
      assert.ok(Object.keys(weeklySets([v.workout])).length > 0);
    }
  }
});

// the trade by itself, on a lighter week: two sets of nearly everything
const KIT = { ...new StrengthStore(memoryStorage() as unknown as Storage, MON).kit, legcurl: false };
const light = (id: string) => dayPlan(id, { days: 4, kit: KIT, lifts: {}, sessions: [], startAt: MON, now: MON, ease: true });
const week = (lifts: [string, number, number?][], more = {}) => [{ dayId: 'l4a', at: at(4), setsDone: 3, setsPlanned: 10, joined: true, lifts: lifts.map(([ex, done, left]) => ({ ex, done, ...(left && { left }) })), ...more }];
const trade = (sessions: ReturnType<typeof week>, more = {}) => carryOver('l4b', light, { days: 4, kit: KIT, sessions, now: at(6), ...more });
const THREE_SETS: [string, number, number?][] = [['db-squat', 2], ['sl-rdl', 1, 1], ['rdl', 0, 2], ['leg-extension', 0, 2], ['calf-raise', 0, 2]];

test('three sets in, late in the week: the two lifts he missed come in and the one he had begun goes out', () => {
  const { workout, carried } = trade(week(THREE_SETS));
  assert.deepEqual(workout.items.map((it) => [it.ex, it.sets]), [['db-hip-thrust', 3], ['calf-raise', 2], ['reverse-lunge', 2], ['reverse-crunch', 2], ['rdl', 2], ['leg-extension', 2]]);
  assert.deepEqual([carried.into, carried.out, carried.kind, carried.say], [['rdl', 'leg-extension'], ['sl-rdl'], 'joined', '2 lifts from Friday came over. Undo?']);
});

test('only the sets he still had to do come over', () => {
  const { workout, carried } = trade(week([['db-squat', 0, 2], ['sl-rdl', 2], ['rdl', 1, 1]]));
  assert.deepEqual(workout.items.slice(-2).map((it) => [it.ex, it.sets]), [['db-squat', 2], ['rdl', 1]]);
  assert.deepEqual(carried.out, ['sl-rdl']);
});

test('nothing worth a trade, nothing left, another half of the body, or last week: as written', () => {
  const same = light('l4b').items;
  for (const sessions of [week([['db-squat', 2], ['calf-raise', 0, 2]]), week([['db-squat', 2], ['rdl', 0]]), week(THREE_SETS, { dayId: 'u4a' }), week(THREE_SETS, { at: at(-1) }), week(THREE_SETS, { joined: false }), week(THREE_SETS, { setsDone: 0 })]) {
    const { workout, carried } = trade(sessions);
    assert.deepEqual([workout.items, carried], [same, null]);
  }
});

test('a workout from before this was kept says only what was done, and still counts in its own week', () => {
  const old = new Date(2027, 0, 1, 18).getTime(), rows = (when: number) => [{ dayId: 'l4a', at: when, setsDone: 3, setsPlanned: 10, lifts: THREE_SETS.map(([ex, done]) => ({ ex, done })) }];
  assert.deepEqual(carryOver('l4a', light, { days: 4, kit: KIT, sessions: rows(old), now: old + 864e5 }).workout.items.map((it) => [it.ex, it.sets]), [['sl-rdl', 1], ['rdl', 2], ['leg-extension', 2], ['calf-raise', 2]]);
  assert.equal(carryOver('l4a', light, { days: 4, kit: KIT, sessions: rows(at(1)), now: at(2) }).carried, null, 'later on, no word of what is left means: leave it be');
});

test('in two goes: what the last go left is what is left', () => {
  const go = (when: number, lifts: [string, number, number?][], partOf?: number) => ({ dayId: 'l4a', at: when, ...(partOf && { partOf }), setsDone: lifts.reduce((a, l) => a + l[1], 0), setsPlanned: 10, lifts: lifts.map(([ex, done, left]) => ({ ex, done, ...(left && { left }) })) });
  const [one] = whole([go(at(1, 12), [['rdl', 1, 1], ['leg-extension', 0, 2]], at(1)), go(at(1), [['db-squat', 2], ['rdl', 0, 2], ['leg-extension', 0, 2], ['calf-raise', 1, 1]])]);
  assert.deepEqual(one.lifts.map((l) => [l.ex, l.done, l.left]), [['db-squat', 2, undefined], ['rdl', 1, 1], ['leg-extension', 0, 2], ['calf-raise', 1, 1]]);
  const [done] = whole([go(at(1, 12), [['rdl', 2]], at(1)), go(at(1), [['rdl', 0, 2]])]);
  assert.deepEqual([done.lifts[0].done, 'left' in done.lifts[0]], [2, false]);
});

test('the last page says where the rest goes: into the next workout only when it does', () => {
  const sum = { name: 'Thighs and calves', setsDone: 3, setsPlanned: 10, lifts: [], minutes: 9 };
  const says = (v: ReturnType<typeof view>) => summaryView(sum, { dayId: 'l4a', due: v.due }).still;
  assert.equal(says(view(phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]), at(4, 9))), "What's left goes into Hips and core, on Sunday.");
  assert.equal(says(view(phone([[0, 'bench'], [1, 'thighs', 1]]), at(1, 9))), 'Thighs and calves is still to do, today or tomorrow.');
});

test('the line stands where the changed workout stands, never on the day it came from', () => {
  const v = view(phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]), at(4, 20));
  assert.deepEqual(v.rows.filter((r) => carriedOn(v, r)).map((r) => [r.at, r.id]), [[at(6, 0), 'l4b']]);
  assert.equal(v.rows.filter((r) => carriedOn({ ...v, carry: null }, r)).length, 0);
});

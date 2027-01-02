/**
 * "I'm just trying to make sure workouts adjust to the lifts we have completed" (the owner, Jan 1): a workout stopped early, then the
 * questions he'd ask the first screen the morning after. Through the store and the first screen's own view.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { StrengthStore, memoryStorage, staysAsWritten } from '../../src/strength/store.ts';
import { programView, summaryView } from '../../src/strength/render.ts';
import { buildWeek, dayPlan } from '../../src/strength/build-up.ts';
import { sessionLifts } from '../../src/strength/summary.ts';
import { nextTime } from '../../src/strength/progression.ts';
import { saveHurt } from '../../src/strength/watch-save.ts';
import { GROUPS } from '../../src/home/sets.ts';
import { EXERCISES } from '../../src/strength/library.ts';
import { carryOver } from '../../src/strength/carry.ts';
import { carriedOn, frontLine } from '../../src/strength/front.ts';

const MON = new Date(2027, 2, 1).getTime(); // a Monday
const at = (day: number, h = 7) => new Date(2027, 2, 1 + day, h).getTime();
const IDS = { bench: 'u4a', thighs: 'l4a', incline: 'u4b', hips: 'l4b' };

type Did = [number, keyof typeof IDS, number?];
/** One workout saved, as the finish page does it. @param n lifts done in full @param swap a lift he had put in another one's place */
function lift(store: StrengthStore, [day, name, n = 99]: Did, { sore = false, swap = {}, items = dayPlan(IDS[name], { ...store.data, kit: store.kit, lifts: store.lifts, sessions: [], now: at(day) }).items }: { sore?: boolean, swap?: Record<string, string>, items?: { ex: string, sets: number }[] } = {}) {
  const lifts = items.map((it, k) => ({ ex: swap[it.ex] ?? it.ex, name: it.ex, planned: it.sets, done: k < n ? it.sets : 0, sets: '', nextText: '' }));
  store.addSession({ dayId: IDS[name], name, at: at(day), coached: true, minutes: 20, setsDone: lifts.reduce((a, l) => a + l.done, 0), setsPlanned: lifts.reduce((a, l) => a + l.planned, 0), lifts: sessionLifts({ lifts }) }, {}, null, { asWritten: sore });
}
/** A phone on the four-day week. did: [day of the week, workout, lifts done in full (all when left out)] */
function phone(did: Did[], more: Parameters<typeof lift>[2] = {}) {
  const store = new StrengthStore(memoryStorage() as unknown as Storage, MON);
  store.setKit({ ...store.kit, legcurl: false });
  store.setPrefs({ days: 4, ease: false }, MON);
  for (const one of did) lift(store, one, more);
  return store;
}
const view = (store: StrengthStore, now: number, more = {}) => programView({ ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions, now, ...more });
const usual = (store: StrengthStore, id: string, now: number): string[] => dayPlan(id, { ...store.data, kit: store.kit, lifts: store.lifts, sessions: [], now }).items.map((it) => it.ex);
const lifts = (v: ReturnType<typeof view>): string[] => v.workout.items.map((it) => it.ex);
const line = (v: ReturnType<typeof view>) => frontLine({ ...v, note: null, easy: { offer: false } })?.say;

test('he squats and stops: the day comes back with only what he missed', () => {
  const v = view(phone([[0, 'bench'], [1, 'thighs', 1]]), at(2));
  assert.equal(v.today.id, 'l4a');
  assert.deepEqual(lifts(v), ['sl-rdl', 'rdl', 'leg-extension', 'calf-raise']);
  assert.equal(line(v), 'Picks up where Tuesday ended. Do it all?');
  assert.deepEqual([v.carry.kind, v.carry.out, v.due.from], ['rest', ['db-squat'], null]);
  assert.ok(v.today.minutes < view(phone([[0, 'bench']]), at(1)).today.minutes, 'and it is shorter');
});

test('one press and it is the whole workout again; one more and it is not', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]]), { at: cut } = view(store, at(2)).carry;
  store.edit((d) => staysAsWritten(d, cut));
  const all = view(store, at(2), { tookBack: cut });
  assert.equal(lifts(all)[0], 'db-squat');
  assert.equal(line(all), 'Pick up where Tuesday ended?');
  assert.equal(view(store, at(2)).carry, null, 'opened again: it stays his way, and nothing asks');
  store.edit((d) => staysAsWritten(d, cut, false));
  assert.equal(lifts(view(store, at(2))).length, 4);
});

test('there is no day left for the rest: no workout of the week is lost for it, and that one takes in what was missed', () => {
  const store = phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]), v = view(store, at(6));
  assert.equal(v.today.id, 'l4b', 'the hips stay in the week');
  const plan = usual(store, 'l4b', at(6)), into = lifts(v).filter((x) => !plan.includes(x));
  assert.ok(into.length && into.every((x) => ['rdl', 'leg-extension'].includes(x)), into.join());
  assert.ok(!lifts(v).includes('db-squat'), 'what he did stays done');
  assert.equal(new Set(lifts(v)).size, lifts(v).length, 'and nothing is there twice');
  assert.match(line(v) ?? '', /^\d lifts? from Friday came over\. Undo\?$/);
  store.edit((d) => staysAsWritten(d, v.carry.at));
  assert.deepEqual(lifts(view(store, at(6))), plan);
  assert.ok(v.today.minutes <= view(store, at(6)).today.minutes + 1, 'no longer than planned');
});

test('one begun on Monday counts as this week', () => assert.deepEqual(lifts(view(phone([[0, 'bench', 1]]), at(1))), ['row', 'close-press', 'hammer-curl', 'lateral-raise']));

test('more than half done: the day is done, as before, and nothing follows him', () => {
  const v = view(phone([[0, 'bench'], [1, 'thighs', 4]]), at(3));
  assert.equal(v.today.id, 'u4b');
  assert.equal(v.carry, null);
});

test('something was sore: nothing of that workout is moved, and nothing kept says why', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]], { sore: true }), v = view(store, at(2));
  assert.equal(v.carry, null);
  assert.equal(lifts(v).length, 5);
  const back = phone([[0, 'bench'], [1, 'thighs', 1]]);
  back.edit((d) => staysAsWritten(d, at(1)));
  assert.deepEqual([store.data.sessions, store.data.asWritten.includes(at(1))], [back.data.sessions, true], 'the same is kept as when he takes the lifts back himself');
});

test('sore late in the week, with no day left for it: it counts, and the next workout is as written', () => {
  const store = phone([[1, 'bench'], [2, 'incline']]);
  lift(store, [4, 'thighs', 1], { sore: true });
  const v = view(store, at(6));
  assert.deepEqual([v.today.id, v.carry, lifts(v)], ['l4b', null, usual(store, 'l4b', at(6))]);
});

test('sore in the second go, or the next morning: nothing of the first one is moved either', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]]), { at: cut } = view(store, at(1, 20)).carry;
  const items = view(store, at(2)).workout.items;
  lift(store, [2, 'thighs', 0], { sore: true, items });
  store.data.sessions[0].setsDone = 1; // one set, then it hurt
  assert.equal(view(store, at(3)).carry, null);
  const goes = phone([[0, 'bench'], [1, 'thighs', 1]]), [first] = goes.data.sessions;
  goes.addSession({ ...first, at: at(1, 18), partOf: cut, setsDone: 1, lifts: [{ ex: 'rdl', done: 1 }] }, {}, null, { asWritten: true });
  assert.deepEqual([goes.data.asWritten, view(goes, at(2)).carry], [[cut], null]);
});

test('told on the finish page that it hurt: the same', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]]), [{ at: cut }] = store.data.sessions;
  const items = dayPlan('l4a', { ...store.data, kit: store.kit, lifts: store.lifts, sessions: [], now: at(1) }).items;
  const log = Array.from({ length: items[0].sets }, (_, k) => ({ kind: 'work', ex: items[0].ex, set: k + 1, reps: 10, weight: items[0].weight }));
  saveHurt(store, { at: cut, end: cut + 6e5, name: 'Thighs and calves', items, log, before: {}, after: {}, sore: false, earlier: null });
  assert.deepEqual([store.data.asWritten, view(store, at(2)).carry], [[cut], null]);
});

test('another device that knows nothing of it takes none of it away', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]], { sore: true }), was = store.data.asWritten;
  GROUPS.today.write(store.storage, { letGo: null, top: null });
  assert.deepEqual(new StrengthStore(store.storage, MON).data.asWritten, was);
  GROUPS.today.write(store.storage, { asWritten: [5] });
  assert.deepEqual(new StrengthStore(store.storage, MON).data.asWritten, [5, ...was]);
  assert.deepEqual(GROUPS.today.read(store.storage).asWritten, [5, ...was], 'and it goes on to the next one');
});

test('a lift he swapped: the sets of the one in its place count, and none done means it is still to do', () => {
  const swap = { 'sl-rdl': 'db-hip-thrust' };
  assert.deepEqual(lifts(view(phone([[0, 'bench'], [1, 'thighs', 1]], { swap }), at(2))), ['sl-rdl', 'rdl', 'leg-extension', 'calf-raise']);
  const done = phone([[0, 'bench'], [1, 'thighs', 2]], { swap });
  Object.assign(done.data.sessions[0], { setsPlanned: 99 }); // still under half
  assert.deepEqual(lifts(view(done, at(2))), ['rdl', 'leg-extension', 'calf-raise']);
});

test('shorter workouts: what came over is not what gets dropped', () => {
  const store = phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]);
  store.setPrefs({ short: true });
  const v = view(store, at(6)), long = view(store, at(6), { asWritten: [at(4)] });
  assert.ok(!v.carry || v.carry.into.every((ex) => lifts(v).includes(ex)), line(v));
  assert.ok(v.today.minutes <= long.today.minutes + 1);
  assert.deepEqual(v.workout.items.reduce((n, it) => n + it.sets, 0) > 0 && new Set(lifts(v)).size, lifts(v).length);
  const back = phone([[0, 'bench'], [1, 'thighs', 1]]);
  back.setPrefs({ short: true });
  assert.ok(!lifts(view(back, at(2))).includes('db-squat'));
});

test('a workout that only counts for the week builds nothing up', () => {
  const weeks = (did: Did[]) => { const store = phone(did); return buildWeek({ ...store.data, sessions: store.sessions, now: at(8) }); };
  assert.equal(weeks([[1, 'bench'], [4, 'thighs']]), 2);
  const store = phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]);
  assert.equal(store.sessions[0].joined, true);
  assert.equal(buildWeek({ ...store.data, sessions: store.sessions.filter((s) => s.dayId !== 'u4a'), now: at(8) }), 1);
});

test('on Monday the week starts over, whole', () => {
  for (const day of [7, 8]) assert.equal(view(phone([[0, 'bench'], [1, 'incline'], [5, 'thighs', 1]]), at(day)).carry, null);
});

test('stopped twice: what both left, and nothing he finished', () => {
  const store = phone([[0, 'bench'], [1, 'thighs', 1]]), two = view(store, at(2)).workout.items;
  lift(store, [2, 'thighs', 1], { items: two });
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
      const v = view(store, at(day, 20)), written = dayPlan(v.today.id, { ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions, now: at(day, 20) });
      assert.equal(new Set(lifts(v)).size, v.workout.items.length);
      if (!v.carry) { assert.deepEqual(lifts(v), written.items.map((it) => it.ex)); continue; }
      const kept = view(Object.assign(phone([]), { data: { ...store.data, asWritten: [v.carry.at] } }), at(day, 20));
      assert.ok(v.today.minutes <= kept.today.minutes + 1, `${v.today.minutes} against ${kept.today.minutes}`);
      if (v.carry.kind === 'joined') assert.equal(lifts(v)[0], written.items[0].ex, 'the first lift stays');
    }
  }
});

// the trade by itself, on a lighter week: two sets of nearly everything
const KIT = { ...new StrengthStore(memoryStorage() as unknown as Storage, MON).kit, legcurl: false };
const light = (id: string) => dayPlan(id, { days: 4, kit: KIT, lifts: {}, sessions: [], startAt: MON, now: MON, ease: true });
/** What he did of Thighs and calves (two sets of each), on Friday. */
const week = (did: Record<string, number>, more = {}) => [{ dayId: 'l4a', at: at(4), setsDone: 3, setsPlanned: 10, joined: true, lifts: light('l4a').items.map((it) => ({ ex: it.ex, done: did[it.ex] ?? 0 })), ...more }];
const trade = (sessions: ReturnType<typeof week>, more = {}) => carryOver('l4b', light, { days: 4, kit: KIT, sessions, now: at(6), ...more });
const THREE_SETS = { 'db-squat': 2, 'sl-rdl': 1 };

test('three sets in, late in the week: the two lifts he missed come in and the one he had begun goes out', () => {
  const { workout, carried } = trade(week(THREE_SETS));
  assert.deepEqual(workout.items.map((it) => [it.ex, it.sets]), [['db-hip-thrust', 3], ['calf-raise', 2], ['reverse-lunge', 2], ['reverse-crunch', 2], ['rdl', 2], ['leg-extension', 2]]);
  assert.deepEqual([carried.into, carried.out, carried.kind, carried.say], [['rdl', 'leg-extension'], ['sl-rdl'], 'joined', '2 lifts from Friday came over. Undo?']);
});

/** Lifts tired before their turn: a neighbour for the same muscle, or a small lift for it anywhere before a big one. */
const tiredIn = (list: string[]) => {
  const main = (a: string, b: string) => EXERCISES[a].muscles.some((m) => EXERCISES[b].muscles.includes(m)), helps = (a: string, b: string) => EXERCISES[a].muscles.some((m) => EXERCISES[b].also.includes(m));
  const same = (a: string, b: string) => (main(a, b) ? 1 : helps(a, b) || helps(b, a) ? 0.5 : 0), small = (ex: string) => EXERCISES[ex].kind === 'isolation';
  return list.flatMap((ex, k) => [k > 0 ? same(list[k - 1], ex) : 0, ...list.slice(0, k).map((x) => (small(x) && !small(ex) ? same(x, ex) : 0))]).reduce((a, n) => a + n, 0);
};

test('"Shouldn\'t the muscle groups have a larger effect on sequencing?": a lift that comes over goes where its muscles are fresh, not last', () => {
  const pulls = { ...KIT, pullbar: true }, plan = (kit: typeof KIT) => (id: string) => dayPlan(id, { days: 4, kit, lifts: {}, sessions: [], startAt: MON, now: MON });
  const cut = (dayId: string, kit: typeof KIT, left: string[]) => [{ dayId, at: at(4), setsDone: 3, setsPlanned: 30, joined: true, lifts: plan(kit)(dayId).items.map((it) => ({ ex: it.ex, done: left.includes(it.ex) ? 0 : it.sets })) }];
  const row = carryOver('u4b', plan(pulls), { days: 4, kit: pulls, sessions: cut('u4a', pulls, ['row']), now: at(6) });
  const order = row.workout.items.map((it) => it.ex);
  assert.ok(row.carried && order.indexOf('row') < order.indexOf('lateral-raise'), order.join());
  const press = carryOver('u4b', plan(KIT), { days: 4, kit: KIT, sessions: cut('u4a', KIT, ['close-press']), now: at(6) }).workout.items.map((it) => it.ex);
  assert.ok(Math.abs(press.indexOf('close-press') - press.indexOf('incline-press')) > 1 && press.indexOf('close-press') < press.indexOf('triceps'), `two presses are never side by side: ${press.join()}`);
  let moved = 0;
  for (const kit of [KIT, pulls, { ...KIT, legcurl: true }]) for (const [from, to] of [['l4a', 'l4b'], ['l4b', 'l4a'], ['u4a', 'u4b'], ['u4b', 'u4a']]) for (const a of plan(kit)(from).items) for (const b of plan(kit)(from).items) {
    const { workout, carried } = carryOver(to, plan(kit), { days: 4, kit, sessions: cut(from, kit, [a.ex, b.ex]), now: at(6) });
    if (!carried) continue;
    const now = workout.items.map((it) => it.ex), stays = now.filter((ex) => !carried.into.includes(ex)), last = [...stays, ...carried.into];
    assert.ok(tiredIn(now) <= tiredIn(last), `${now.join()} against ${last.join()}`);
    assert.deepEqual(stays, plan(kit)(to).items.map((it) => it.ex).filter((ex) => stays.includes(ex)), 'his own lifts keep their order');
    moved += Number(tiredIn(now) < tiredIn(last));
  }
  assert.ok(moved > 0, 'and somewhere it matters');
});

test('a shorter workout takes only what it would keep: a lift that came over is never the one dropped', () => {
  const sessions = [{ dayId: 'u4a', at: at(4), setsDone: 5, setsPlanned: 20, joined: true, lifts: [{ ex: 'db-bench', done: 2 }, { ex: 'row', done: 2 }, { ex: 'close-press', done: 1 }, { ex: 'hammer-curl', done: 0 }, { ex: 'lateral-raise', done: 0 }] }];
  const s = { days: 4, kit: { ...KIT, legcurl: true }, superset: false, short: true, sessions, now: at(6) };
  const plan = (id: string) => dayPlan(id, { days: 4, kit: s.kit, lifts: {}, sessions: [], startAt: MON, now: MON, ease: true });
  assert.equal(carryOver('u4b', plan, s).carried, null, 'bench and row would be dropped again at once');
  assert.ok(carryOver('u4b', plan, { ...s, short: false }).carried, 'and at full length they come');
});

test('only the sets he still had to do come over', () => {
  const { workout, carried } = trade(week({ 'sl-rdl': 2, rdl: 1, 'leg-extension': 2, 'calf-raise': 2 }));
  assert.deepEqual(workout.items.filter((it) => carried.into.includes(it.ex)).map((it) => [it.ex, it.sets]).sort(), [['db-squat', 2], ['rdl', 1]]);
  assert.deepEqual(carried.out, ['sl-rdl']);
});

test('nothing worth a trade, nothing left, another half of the body, or last week: as written', () => {
  const same = light('l4b').items;
  for (const sessions of [week({ 'db-squat': 2, 'sl-rdl': 2, rdl: 2, 'leg-extension': 2 }), week({ 'db-squat': 2, 'sl-rdl': 2, rdl: 2, 'leg-extension': 2, 'calf-raise': 2 }), week(THREE_SETS, { dayId: 'u4a' }), week(THREE_SETS, { at: at(-1) }), week(THREE_SETS, { joined: false }), week(THREE_SETS, { setsDone: 0 })]) {
    const { workout, carried } = trade(sessions);
    assert.deepEqual([workout.items, carried], [same, null]);
  }
});

test('the last page says where the rest goes: into the next workout only when it does', () => {
  const sum = { name: 'Thighs and calves', setsDone: 3, setsPlanned: 10, lifts: [], minutes: 9 };
  const says = (v: ReturnType<typeof view>, counted: number|null = null) => summaryView(sum, { dayId: 'l4a', due: v.due, counted }).still;
  assert.equal(says(view(phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]], { sore: true }), at(4, 9)), at(4)), "There's no day left for the rest this week, so it counts as done.");
  assert.equal(says(view(phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]), at(4, 9)), at(4)), "What's left goes into Hips and core, on Sunday.");
  assert.equal(says(view(phone([[0, 'bench'], [1, 'thighs', 1]]), at(1, 9))), 'Thighs and calves is still to do, today or tomorrow.');
});

test('the line stands where the changed workout stands, never on the day it came from', () => {
  const v = view(phone([[1, 'bench'], [2, 'incline'], [4, 'thighs', 1]]), at(4, 20));
  assert.deepEqual(v.rows.filter((r) => carriedOn(v, r)).map((r) => [r.at, r.id]), [[at(6, 0), 'l4b']]);
  assert.equal(v.rows.filter((r) => carriedOn({ ...v, carry: null }, r)).length, 0);
});

test('he stopped in the middle of a lift: the set left over does not move its weight by itself', () => {
  const store = phone([]), items = dayPlan('u4a', { ...store.data, kit: store.kit, lifts: store.lifts, sessions: [], now: at(0) }).items;
  const { ex, sets, low, high, weight } = items[0];
  store.addSession({ dayId: 'u4a', name: 'bench', at: at(0), coached: true, minutes: 9, setsDone: sets - 1, setsPlanned: 15, lifts: sessionLifts({ lifts: [{ ex, name: ex, planned: sets, done: sets - 1, sets: '', nextText: '' }] }) }, {}, null);
  const left = view(store, at(1)).workout.items.find((it) => it.ex === ex);
  assert.equal(left.sets, 1);
  for (const reps of [low - 1, high, high + 3]) assert.equal(nextTime({ ...left, weight: 20, reps: low }, [{ reps, weight: 20, rir: 2 }], store.kit).weight, 20, `${reps} reps in the one set; the plan had ${weight}`);
});

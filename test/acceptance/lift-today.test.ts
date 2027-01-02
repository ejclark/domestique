/**
 * "I'm on this day, I have this workout, I start that workout" (the owner, Dec 31: the page opened on a workout already done while the week under it said off, off, off, off).
 * A made-up lifter's weeks, played day by day: a plan picked on any weekday, workouts done in the morning, just before midnight, past it, half, not at all, out of turn. At every
 * moment each place that says what today is has to say the same, and no other workout may stand where today's does without saying whose it is.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { programView } from '../../src/strength/render.ts';
import { BONUS, DAYS, EASY, SPLITS, didDay, isAway } from '../../src/strength/program.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { nextWorkout } from '../../src/strength/finish/view.ts';
import { lift } from '../../src/today/lift.ts';
import { cleanWeek } from '../../src/today/week.ts';
import { leadsToday } from '../../src/strength/visits.ts';
import { movedWord } from '../../src/strength/visits-ui.ts';
import { workoutsView } from '../../src/strength/finish-line.ts';
import { dayAt, liftDay, localDay } from '../../src/day.ts';
import { bodyView } from '../../src/strength/areas.ts';
import { daysOf, teachLevel } from '../../src/strength/teach.ts';
import { historyOf } from '../../src/strength/limits.ts';
import { KEY, StrengthStore, memoryStorage } from '../../src/strength/store.ts';

const MON = new Date(2027, 2, 1); // a Monday
const at = (n, h = 18, m = 0) => new Date(2027, 2, 1 + n, h, m).getTime();
const did = (dayId, t, half = false) => ({ dayId, name: DAYS[dayId].name, at: t, coached: true, setsDone: half ? 4 : 14, setsPlanned: 14, minutes: 30, lifts: [] });
const state = (o) => ({ days: 4, phase: 'build', short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, sessions: [], misses: [], startAt: at(-20), planAt: MON.getTime(), now: at(0), ...o });

/** What each place on the pages says today is: 'plan u4a', 'done l4a', 'off'. */
function told(s) {
  const v = programView(s), col = v.weekScreen.columns.find((c) => c.now), t = v.today;
  const say = (st, id) => (id && st !== 'open' ? `${st} ${id}` : 'off');
  const places: { strip: string, front?: string, week?: string, todayPage?: string, finish?: string } = { strip: say(v.seven[0].state, v.seven[0].id) };
  if (!v.look) places.front = t.rest ? (t.rest.did ? `done ${places.strip.split(' ')[1]}` : 'off') : `plan ${t.id}`; // what was done is in words there: that something was
  if (v.weekScreen.calendar) places.week = col.kind === 'rest' ? 'off' : say(col.state === 'done' ? 'done' : 'plan', col.id ?? v.seven[0].id);
  const own = SPLITS[s.days].on && v.seven[0].id === EASY && v.seven[0].state === 'plan';
  if (own) places.week = places.strip; // the easy day offered on a free day is no day of the plan
  const it = lift.items({ strength: s, week: cleanWeek({}), dow: 0, nowMs: s.now, minuteOf: () => 0, ahead: 0, rode: 0 }).at(-1);
  if (!own && SPLITS[s.days].on) places.todayPage = !it || (it.done && /Bonus/.test(it.sub)) ? 'off' : it.done ? places.strip.replace(/^plan/, 'done') : `plan ${Object.values(DAYS).find((d) => it.sub.startsWith(d.name) && SPLITS[s.days].days.includes(d.id))?.id}`;
  if (v.seven[0].id === BONUS) for (const k of Object.keys(places)) places[k] = places[k] === 'done bonus' ? 'off' : places[k]; // an extra, done on a free day: the day is still one without a workout
  const due = nextWorkout(s, s.now);
  if (SPLITS[s.days].on) places.finish = due.day === 'Today' ? `plan ${v.due.id}` : places.strip.startsWith('plan') && !own ? 'later' : places.strip;
  return { v, places };
}
/** Fortnights played: every weekday as the day of the change, a few times over. By hand, for a change to week-plan.ts: SEEDS=700. */
const SEEDS = Number(process.env.SEEDS ?? 35);
/** The ways a day can go. */
const WAYS = ['none', 'morning', 'midnight', 'past', 'half', 'other', 'easy', 'bonus'];
/** A small generator, so a fault comes back under the same number. */
const dice = (seed) => () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

function play(seed): {faults: string[], looked: number} {
  const roll = dice(seed), faults = [], picked = seed % 7, days = seed % 5 === 4 ? 3 : 4;
  let sessions = [did('f3a', at(-3 - (seed % 3)))], looked = 0;
  const check = (s, where) => {
    looked += 1;
    const { v, places } = told(s), all = new Set(Object.values(places));
    if (all.size > 1) faults.push(`${where}: ${JSON.stringify(places)}`);
    const counts = [v.weekSub, v.weekScreen.sub].map((t) => t.match(/^(All )?\d+( of \d+)? done/)?.[0]); // both places that say how the week stands
    if (counts.some((c) => c !== counts[0])) faults.push(`${where}: ${[v.weekSub, v.weekScreen.sub].join(' | ')}`);
    const week = v.rows.map((r) => `${r.state} ${r.id}`), on = v.rows.filter((r) => r.today); // the week that is pressed: today is in it once, with the workout every other place names, and it goes on from there as the plan does
    if (v.rows.length !== 7 || on.length !== 1 || `${on[0].state} ${on[0].id}` !== `${v.seven[0].state} ${v.seven[0].id}` || !week.join().endsWith(v.seven.slice(0, 7 - v.rows.indexOf(on[0])).map((d) => `${d.state} ${d.id}`).join())) faults.push(`${where}: the week says ${week.join(', ')}`);
    let off = 0; for (const c of v.seven) { off = c.state === 'open' ? off + 1 : 0; if (off > 3 && days === 4 && !/^(All )?[4-7] /.test(v.weekSub)) faults.push(`${where}: ${off} days off in a row, ${v.weekSub}`); }
    const others = [...SPLITS[days].days, EASY, BONUS];
    for (const id of [others[looked % others.length]]) { // a look at any other changes nothing about today; one a moment, in turn
      const l = told({ ...s, pick: id });
      if (!l.v.look) { if (l.v.today.id !== v.today.id) faults.push(`${where}: ${id} stands there as if it were today's`); continue; }
      if (JSON.stringify(l.v.seven) !== JSON.stringify(v.seven) || l.v.weekSub !== v.weekSub || JSON.stringify(l.v.rows) !== JSON.stringify(v.rows)) faults.push(`${where}: a look at ${id} changed the week`);
      if (/^(Today|Tonight)/.test(l.v.today.header) || l.v.look.start === 'Start') faults.push(`${where}: ${id} reads as today's: ${l.v.today.header}, ${l.v.look.start}`);
    }
    const line = { from: localDay(at(0)), weeks: 3, perWeek: 4, goal: 9 }, p = workoutsView(s.sessions, s.now, line, 4), nights = s.sessions.filter((x) => x.dayId !== BONUS && didDay(x)); // Your progress puts each on the evening it was, and stands in the same week
    const byNight = [0, 0, 0]; for (const k of new Set<string>(nights.map((x) => `${Math.floor((liftDay(x.at) - at(0, 0)) / 604800000)} ${liftDay(x.at)} ${x.dayId}`))) if (Number(k.split(' ')[0]) >= 0) byNight[Number(k.split(' ')[0])] += 1;
    const early = nights.filter((x) => liftDay(x.at) < at(0, 0) && liftDay(x.at) >= at(-2, 0) && x.dayId !== EASY).length; // the weekend before the first week is its own rule
    if (String(p.weeks) !== String([byNight[0] + early, byNight[1], byNight[2]]) || p.now !== Math.floor((liftDay(s.now) - at(0, 0)) / 604800000)) faults.push(`${where}: Your progress has ${p.weeks}, week ${p.now}; by the evenings ${byNight}`);
    return v;
  };
  for (let n = picked; n < 14; n++) {
    const s = state({ days, planAt: at(picked, 9), sessions, now: at(n) });
    const v = check(s, `seed ${seed}, day ${n}`), way = WAYS[Math.floor(roll() * WAYS.length)], own = v.today.rest ? null : v.today.id;
    const other = SPLITS[days].days[Math.floor(roll() * SPLITS[days].days.length)];
    const add = { none: null, morning: own && did(own, at(n, 19)), midnight: own && did(own, at(n, 23, 40)), past: own && did(own, at(n + 1, 0, 20)), half: own && did(own, at(n, 20), true), other: did(other, at(n, 21)), easy: did(EASY, at(n, 21)), bonus: did(BONUS, at(n, 21)) }[way];
    if (add) { sessions = [add, ...sessions]; for (const t of [at(n, 23, 58), at(n + 1, 0, 50)]) if (t > add.at) check({ ...s, sessions, now: t }, `seed ${seed}, day ${n}, ${way} ${add.dayId}, ${new Date(t).getHours()} h`); }
  }
  return { faults, looked };
}

test('Q: "What is today?" The front, the strip, the week, the Today page and the finish give one answer, on every day of made-up fortnights', () => {
  let looked = 0; const faults = [];
  for (let seed = 1; seed <= SEEDS; seed++) { const r = play(seed); looked += r.looked; faults.push(...r.faults); }
  assert.ok(looked > SEEDS * 15, `${looked} moments`);
  assert.deepEqual(faults.slice(0, 5), [], `${faults.length} of ${looked}`);
});

const strip = (s) => programView(s).seven.map((c) => `${c.day} ${c.id ?? 'off'}${c.state === 'done' ? '+' : ''}`).join(', ');

test('Q: "I have four workouts a week, two are done. Why four days off in a row?" A plan saved as beginning next Monday counts what was done of it this week', () => {
  const sessions = [did('u4b', at(2, 19, 10)), did('u4a', at(1, 18, 5)), did('f3a', at(-3))];
  const s = state({ sessions, planAt: at(7, 0), now: at(3) });
  assert.equal(strip(s), 'Today l4a, Fri off, Sat l4b, Sun off, Mon u4a, Tue l4a, Wed off');
  const v = programView(s);
  assert.equal(v.today.header.replace(/\d+/, 'n'), 'Today, Thursday · Thighs and calves · about n min');
  assert.match(v.weekSub, /^2 of 4 done/);
  assert.equal(v.start, 'Start Thighs and calves');
});

test('Q: "How many have I done this week?" One count, also after the days were changed, with two in a day, and with an easy day', () => {
  const says = (o) => { const v = programView(state(o)); return [v.weekSub.split(' · ')[0], v.weekScreen.sub.split('. ')[0]]; };
  const old = ['f3b', 'f3a'].map((id, k) => did(id, at(1 - k)));
  assert.deepEqual(says({ sessions: old, planAt: at(2), now: at(3) }), ['2 of 4 done', '2 of 4 done'], 'two of the plan before, two to go');
  assert.deepEqual(says({ days: 3, sessions: ['l4b', 'u4b', 'l4a', 'u4a'].map((id, k) => did(id, at(3 - k))), now: at(4) }), ['4 done', '4 done'], 'never four of three');
  assert.deepEqual(says({ sessions: [did('u4b', at(3, 20)), did('l4a', at(3, 9)), did('l4b', at(1)), did('u4a', at(0))], now: at(4) }), ['All 4 done', 'All 4 done']);
  assert.deepEqual(says({ sessions: [did(EASY, at(0))], now: at(1) }).map((t) => t[0]), ['0', '0'], 'an easy day is an extra');
  assert.equal(says({ sessions: [], planAt: at(2), now: at(2) })[0], 'Your plan starts Monday');
});

test('Q: "I put the rest of my easy day off. Where did today\'s workout go?" On to tomorrow, in the week too', () => {
  const s = state({ now: at(0), left: EASY });
  assert.match(strip(s), /^Today easy, Tue u4a, Wed l4a, Thu u4b/);
});

test('Q: "Is tomorrow a lifting day?" The Today page and the week say the same, also when next Monday\'s was done early', () => {
  for (const sessions of [[did('u4a', at(5)), ...['l4b', 'u4b', 'l4a', 'u4a'].map((id, k) => did(id, at(4 - (k > 1 ? k + 1 : k))))], []]) for (let n = 0; n < 7; n++) {
    const s = state({ sessions: sessions.filter((x) => x.at < at(n)), now: at(n) });
    assert.equal(lift.items({ strength: s, week: cleanWeek({}), dow: 0, nowMs: s.now, minuteOf: () => 0, ahead: 1, rode: 0 }).length, programView(s).seven[1].state === 'plan' ? 1 : 0, `day ${n}: ${strip(s)}`);
  }
});

test('Q: "Why did two lifts change on a Wednesday?" They change between two weeks, whatever day the plan began', () => {
  const block = (n) => JSON.stringify(programView(state({ planAt: at(2), now: at(n), pick: 'u4a' })).workout.items.map((x) => x.ex));
  assert.equal(block(28), block(34)); assert.notEqual(block(34), block(35)); assert.equal(block(35), block(41));
});

test('Q: "I changed the days in the middle of the week." It goes on from today: the days that are left, no catching up', () => {
  const on = (n, sessions = []) => strip(state({ sessions, planAt: at(n, 9), now: at(n) })).split(', ').slice(0, 7 - n).join(', ');
  const before = [did('f3a', at(-1))];
  assert.equal(on(0, before), 'Today u4a, Tue l4a, Wed off, Thu u4b, Fri l4b, Sat off, Sun off');
  assert.equal(on(1, before), 'Today u4a, Wed l4a, Thu u4b, Fri l4b, Sat off, Sun off');
  assert.equal(on(2, before), 'Today off, Thu u4b, Fri l4b, Sat off, Sun off');
  assert.equal(on(3, before), 'Today u4b, Fri l4b, Sat off, Sun off');
  assert.equal(on(4, before), 'Today l4b, Sat off, Sun off');
  assert.equal(on(5, before), 'Today off, Sun off');
});

test('Q: "I lift at midnight." Begun at twenty to twelve or at ten past, it is the same evening\'s workout, and today is still that day until 3', () => {
  for (const t of [at(1, 23, 40), at(2, 0, 10)]) {
    const s = state({ sessions: [did('l4a', t), did('u4a', at(0))] });
    assert.match(strip({ ...s, now: at(2, 1) }), /^Today l4a\+, Wed off, Thu u4b/);
    assert.match(strip({ ...s, now: at(2, 9) }), /^Today off, Thu u4b/);
    assert.equal(programView({ ...s, now: at(2, 9), pick: 'l4a' }).look.whose, 'Done last night');
  }
  assert.match(programView(state({ now: at(1, 0, 30) })).today.header, /^Tonight · Bench and rows/);
});

test('Q: "Is this today\'s?" Another workout on the screen says whose it is, what its button does, and the way back', () => {
  const s = state({ sessions: [did('u4a', at(0))], now: at(1) }), look = (pick, o = {}) => programView({ ...s, ...o, pick }).look;
  assert.deepEqual(look('u4b'), { id: 'u4b', on: 2, whose: "Thursday's workout", extra: false, start: 'Do it today instead', back: "Back to today's Thighs and calves" });
  assert.deepEqual([look('u4a').whose, look('u4a').start, look('u4a').on], ['Done last night', 'Do it again today', -1], 'behind: next week\'s is another one');
  assert.equal(look('l4a'), null, "today's own is no look");
  assert.deepEqual([look(BONUS).whose, look(BONUS).start], ['Extra, not in the plan', 'Start the bonus']);
  const v = programView({ ...s, pick: 'u4b' });
  assert.deepEqual(v.weekScreen.columns.filter((c) => c.act === 'Go to Start ›').map((c) => c.id), ['l4a'], 'one card leads to Start');
});

test('Q: "Why is today off?" A rest day says why, what is next and when, and its button says it is early', () => {
  const r = (sessions, n) => programView(state({ sessions, now: at(n) })).today.rest;
  assert.deepEqual([r([did('l4a', at(1)), did('u4a', at(0))], 2).why, r([did('l4a', at(1)), did('u4a', at(0))], 2).next.replace(/\d+/, 'n')], ['A day off between workouts.', 'Next: Incline and curls tomorrow, about n min.']);
  assert.equal(r([did('l4a', at(3)), did('u4b', at(2)), did('u4a', at(1))], 4).why, 'Your legs rest today.');
  assert.equal(r([did('l4b', at(4)), did('u4b', at(3)), did('l4a', at(1)), did('u4a', at(0))], 5).why, 'All done this week.');
});

test('Q: "It opened on yesterday\'s workout by itself." A workout looked at is never kept, and one an older page kept is not heard', () => {
  const phone = memoryStorage();
  phone.setItem(KEY, JSON.stringify({ ...state({ now: undefined, sessions: [did('u4b', at(2, 19, 10))] }), pick: 'u4b', pickAt: at(3) }));
  const store = new StrengthStore(phone, at(3));
  assert.equal(programView({ ...store.data, now: at(3) }).look, null);
  store.setPrefs({ pick: 'u4a' } as object, at(3));
  assert.ok(!('pick' in JSON.parse(phone.getItem(KEY))));
  store.setPrefs({ days: 3 }, at(3)); store.setPrefs({ days: 4 }, at(3));
  assert.equal(store.data.planAt, liftDay(at(3)), 'a plan begins the day it is picked');
});

test('Q: "I stopped half way last night. What does the page open on?" The rest of it, unless today has another workout', () => {
  const open = { at: at(0, 20), dayId: 'u4a' };
  assert.deepEqual(['u4a', null, 'l4a'].map((today) => leadsToday(open, today, at(1, 7))), [true, true, false], 'the same one again goes on where it stopped');
  assert.equal(leadsToday(open, 'l4a', at(1, 1)), true, 'past midnight it is still tonight');
  assert.match(movedWord({ back: ['row'], nextAt: at(1, 0) }, at(1, 0, 30)), /Tuesday$/, 'at half past midnight Tuesday is not today');
});

test('Q: "I lifted at half past midnight after Sunday. Which week is it in?" The one it ends, in Your progress as in the week', () => {
  const s = state({ sessions: [did('l4b', at(7, 0, 30))], now: at(7, 1) }), line = { from: '2027-03-01', weeks: 2, perWeek: 4, goal: 6 };
  assert.deepEqual(workoutsView(s.sessions, s.now, line).weeks, [1, 0]);
  assert.equal(workoutsView(s.sessions, s.now, line).now, 0);
  assert.match(strip(s), /^Today l4b\+/);
});

test('Q: "I finished at twenty past midnight. What day does each page call it?" The evening it was, everywhere, and today is still that evening until 3', () => {
  const row = (t, done = 3) => ({ ...did('u4a', t), lifts: [{ ex: 'db-bench', done, top: 20, sets: `${done} at 20 lb` }] }), night = at(2, 0, 20), map = (sessions, now) => bodyView(state({ sessions, now })).areas.chest.worked;
  assert.deepEqual([map([row(night)], at(2, 1)), map([row(night)], at(2, 9)), map([row(night)], at(3, 9))], ['today', 'yesterday', null], 'the body map');
  assert.deepEqual([map([row(at(1, 23))], at(2, 1)), map([row(at(1, 23))], at(2, 9))], ['today', 'yesterday'], 'the same for one begun at 11');
  assert.equal(daysOf('db-bench', [row(night), row(at(1, 23))]).length, 1, 'one evening is once, for how much of a lift is still taught');
  assert.equal(daysOf('db-bench', [row(at(2, 19)), row(night)]).length, 2, 'and the next evening is a second time');
  assert.deepEqual([at(2, 1), at(2, 9)].map((now) => teachLevel('db-bench', [], now, { hid: at(1, 23) }).hidden), [true, false], '"not today" lasts as long as today');
  assert.equal(historyOf([row(night), row(at(1, 23))], at(3)).most.chest, historyOf([row(night, 6)], at(3)).most.chest, 'the biggest day is the evening\'s, whole');
  assert.deepEqual([isAway(night, at(15, 9)), isAway(night, at(14, 9)), isAway(at(1, 12), at(15, 1))], [true, false, false], 'two weeks from that evening');
  assert.equal(dayAt(liftDay(night), 1), at(2, 0));
});

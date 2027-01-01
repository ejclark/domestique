/**
 * "I'm on this day, I have this workout, I start that workout" (the owner, Dec 31: the page opened on a workout already done while the week under it said off, off, off, off).
 * A made-up lifter's weeks, played day by day: a plan picked on any weekday, workouts done in the morning, just before midnight, past it, half, not at all, out of turn. At every
 * moment each place that says what today is has to say the same, and no other workout may stand where today's does without saying whose it is.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { programView } from '../../src/strength/render.js';
import { BONUS, DAYS, EASY, SPLITS } from '../../src/strength/program.js';
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { nextWorkout } from '../../src/strength/finish/view.js';
import { lift } from '../../src/today/lift.js';
import { cleanWeek } from '../../src/today/week.js';
import { frontLine } from '../../src/strength/front.js';
import { liftDay } from '../../src/strength/week-plan.js';
import { KEY, StrengthStore, memoryStorage } from '../../src/strength/store.js';

const MON = new Date(2027, 2, 1); // a Monday
const at = (n, h = 18, m = 0) => new Date(2027, 2, 1 + n, h, m).getTime();
const did = (dayId, t, half = false) => ({ dayId, name: DAYS[dayId].name, at: t, coached: true, setsDone: half ? 4 : 14, setsPlanned: 14, minutes: 30, lifts: [] });
const state = (o) => ({ days: 4, phase: 'build', short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, sessions: [], misses: [], startAt: at(-20), planAt: MON.getTime(), now: at(0), ...o });

/** What each place on the pages says today is: 'plan u4a', 'done l4a', 'off'. */
function told(s) {
  const v = programView(s), col = v.weekScreen.columns.find((c) => c.now), t = v.today;
  const say = (st, id) => (id && st !== 'open' ? `${st} ${id}` : 'off');
  const places = { strip: say(v.seven[0].state, v.seven[0].id) };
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
/** Fortnights played: every weekday as the day of the change, a few times over. By hand, for a change to week-plan.js: SEEDS=700. */
const SEEDS = Number(process.env.SEEDS ?? 35);
/** The ways a day can go. */
const WAYS = ['none', 'morning', 'midnight', 'past', 'half', 'other', 'easy', 'bonus'];
/** A small generator, so a fault comes back under the same number. */
const dice = (seed) => () => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

/** @returns {{faults: string[], looked: number}} */
function play(seed) {
  const roll = dice(seed), faults = [], picked = seed % 7, days = seed % 5 === 4 ? 3 : 4;
  let sessions = [did('f3a', at(-3 - (seed % 3)))], looked = 0;
  const check = (s, where) => {
    looked += 1;
    const { v, places } = told(s), all = new Set(Object.values(places));
    if (all.size > 1) faults.push(`${where}: ${JSON.stringify(places)}`);
    let off = 0; for (const c of v.seven) { off = c.state === 'open' ? off + 1 : 0; if (off > 3 && days === 4 && !/^(4|5|6|7) /.test(v.count)) faults.push(`${where}: ${off} days off in a row, ${v.count}`); }
    const others = [...SPLITS[days].days, EASY, BONUS];
    for (const id of [others[looked % others.length]]) { // a look at any other changes nothing about today; one a moment, in turn
      const l = told({ ...s, pick: id });
      if (!l.v.look) { if (l.v.today.id !== v.today.id) faults.push(`${where}: ${id} stands there as if it were today's`); continue; }
      if (JSON.stringify(l.v.seven) !== JSON.stringify(v.seven) || l.v.count !== v.count) faults.push(`${where}: a look at ${id} changed the week`);
      if (/^(Today|Tonight)/.test(l.v.today.header) || l.v.look.start === 'Start') faults.push(`${where}: ${id} reads as today's: ${l.v.today.header}, ${l.v.look.start}`);
    }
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
  assert.equal(v.count, '2 of 4 done this week');
  assert.equal(v.start, 'Start Thighs and calves');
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
  assert.match(frontLine(v).say, /^Thursday's workout\. Back to today$/);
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
  store.setPrefs({ pick: 'u4a' }, at(3));
  assert.ok(!('pick' in JSON.parse(phone.getItem(KEY))));
  store.setPrefs({ days: 3 }, at(3)); store.setPrefs({ days: 4 }, at(3));
  assert.equal(store.data.planAt, liftDay(at(3)), 'a plan begins the day it is picked');
});

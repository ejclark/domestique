/**
 * The first weeks of the four short days, for anyone starting or coming back. The lifter's questions: is it too much at once,
 * why is it shorter than it said, can I have all of it now, and does a light first day hold me down? Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPLITS, EASY, BONUS, weeklySets } from '../../src/strength/program.js';
import { DEFAULT_KIT as kit, EXERCISES } from '../../src/strength/library.js';
import { buildSteps } from '../../src/strength/planner.js';
import { Session } from '../../src/strength/session.js';
import { buildWeek, dayPlan } from '../../src/strength/build-up.js';
import { bodyView } from '../../src/strength/areas.js';
import { mayGoUp } from '../../src/strength/buddy-plan.js';
import { nextLoads, takeLoad } from '../../src/strength/next-load.js';
import { Limits } from '../../src/strength/limits-live.js';
import { programView, toText } from '../../src/strength/render.js';

const MON = new Date(2027, 1, 1).getTime(); // a Monday
const at = (n, h = 7) => new Date(2027, 1, 1 + n, h).getTime();
const did = (id, n, more = {}) => ({ dayId: id, at: at(n, 8), setsDone: 19, setsPlanned: 19, ...more });
const fullWeek = (n) => ['u4a', 'l4a', 'u4b', 'l4b'].map((id, k) => did(id, n * 7 + [0, 1, 3, 4][k]));
const base = { kit, days: 4, lifts: {}, sessions: [], phase: 'build', superset: true, startAt: MON, planAt: MON };
const see = (n, sessions = [], more = {}) => ({ ...base, sessions: [...sessions].sort((a, b) => b.at - a.at), now: at(n), ...more });
const sets = (s) => weeklySets(SPLITS[4].days.map((id) => dayPlan(id, s)));
const some = (all, ...names) => names.map((m) => all[m]);

test('Q: "Is it too much at once?" Two lighter weeks, then all of it: fewest for the small muscles', () => {
  const [one, two, three] = [see(0), see(7, fullWeek(0)), see(14, [...fullWeek(0), ...fullWeek(1)])];
  assert.deepEqual([one, two, three].map((s) => buildWeek(s)), [1, 2, 3]);
  assert.deepEqual([one, two, three].map((s) => sets(s).biceps), [7, 9.5, 12]);
  assert.deepEqual([one, two, three].map((s) => sets(s).glutes), [11, 13, 16]);
  assert.deepEqual([one, two, three].map((s) => weeklySets([dayPlan('u4a', s)]).biceps), [3.5, 5, 6], 'the first day of each');
  for (const s of [one, two]) for (const id of SPLITS[4].days) for (const it of dayPlan(id, s).items) assert.ok(it.sets >= 2, `${id} ${it.ex}`);
  assert.deepEqual(sets(three), sets(see(0, [], { ease: false })), 'full is the plan as it is');
});

test('Q: "Which week am I in?" From workouts done, not from the calendar: a week counts once half of it is done', () => {
  assert.equal(buildWeek(see(3, fullWeek(0).slice(0, 2))), 1, 'the week under way is still the first');
  assert.equal(buildWeek(see(7, fullWeek(0).slice(0, 1))), 1, 'one workout of four is not a week');
  assert.equal(buildWeek(see(7, fullWeek(0).slice(0, 2))), 2);
  assert.equal(buildWeek(see(0, [did(EASY, -4), did('u4a', -2)])), 1, 'an easy day and one done early before it starts');
  assert.equal(buildWeek(see(7, [did(BONUS, 0), did(BONUS, 2), did('u4a', 1)])), 1, 'the bonus is extra');
  assert.equal(buildWeek(see(7, [did('u4a', 0, { setsDone: 3 }), did('l4a', 1)])), 1, 'stopped early');
  assert.equal(buildWeek(see(0, [did('f3a', -14), did('f3b', -12), did('f3a', -7), did('f3b', -5)])), 3, 'someone who has been lifting carries on in full');
  assert.equal(buildWeek(see(7 * 6, fullWeek(0).concat(fullWeek(1), fullWeek(2)))), 1, 'three weeks away: it starts again');
  assert.equal(buildWeek(see(18 + 14, fullWeek(0).concat(fullWeek(1), fullWeek(2)))), 1, 'fourteen days, an hour short of it by the clock');
  assert.equal(buildWeek(see(18 + 13, fullWeek(0).concat(fullWeek(1), fullWeek(2)))), 4, 'thirteen days is not away');
  assert.equal(buildWeek(see(7, fullWeek(0), { planAt: at(7) })), 2, 'changing a setting does not start it over');
});

test('Q: "What will Monday be?" The next workout is sized for its own day, not for the day it is looked at', () => {
  const fri = programView(see(4, fullWeek(0)));
  assert.match(fri.buildUp, /^Week 2 of 2/);
  assert.equal(fri.today.meta, programView(see(7, fullWeek(0))).today.meta);
  const three = [-14, -12, -10, -7, -5].map((n, k) => did(['f3a', 'f3b', 'f3c'][k % 3], n));
  const move = programView(see(-2, three, { was: 3 }));
  assert.equal(move.buildUp, '', 'lifting for two weeks already: Monday is the whole plan');
  assert.doesNotMatch(move.note.sub, /lighter/);
});

test('Q: "Why is it short?" One line says so, and Plan settings has the way to all of it', () => {
  const v = programView(see(0));
  assert.match(v.buildUp, /^Week 1 of 2, lighter on purpose/);
  assert.match(v.buildUp, /week 3/);
  assert.ok(v.today.minutes < programView(see(0, [], { ease: false })).today.minutes);
  assert.equal(v.ease, true);
  assert.ok(toText(v).includes(v.buildUp));
  assert.match(programView(see(7, fullWeek(0))).buildUp, /^Week 2 of 2/);
  for (const s of [see(14, [...fullWeek(0), ...fullWeek(1)]), see(0, [], { ease: false }), see(0, [], { days: 3 }), see(0, [], { pick: BONUS, pickAt: at(0) })]) assert.equal(programView(s).buildUp, '');
  assert.doesNotMatch(programView(see(0, [], { was: 3 })).note.sub, /min|Monday|Tuesday/, 'the note beside a lighter week, or one begun on a Tuesday, says nothing that this week isn\'t (he read "38 to 42 min" over a page that said 28)');
  assert.match(programView(see(0)).weekly, /biceps 7/, 'the sets of this week, not of the plan to come');
});

test('the body map measures against the lighter week, so a light week done is not behind', () => {
  assert.equal(bodyView(see(0)).areas.legs.planned < bodyView(see(0, [], { ease: false })).areas.legs.planned, true);
});

test('Q: "Does an easy day hold me down?" What was light on purpose opens at that weight, says why, and can go up from set 1', () => {
  const kept = (weight, more = {}) => ({ weight, reps: 10, guess: false, last: 'hold', ...more });
  const easy = did(EASY, -4, { lifts: [{ ex: 'db-bench' }, { ex: 'row' }, { ex: 'curl' }] });
  const lifts = { 'db-bench': kept(25), row: kept(15), curl: kept(8) };
  const item = (s, id, ex) => dayPlan(id, s).items.find((it) => it.ex === ex);
  const s = see(0, [easy], { lifts });
  assert.deepEqual([item(s, 'u4a', 'row').weight, item(s, 'u4a', 'row').guess], [15, true]);
  assert.equal(item(s, 'u4a', 'db-bench').guess, false, 'the bench was not held back');
  assert.match(toText(programView(s)), /light on your easy day: go up if it's easy/);
  assert.equal(item(s, 'u4a', 'hammer-curl').weight, 8, 'its nearest lift says so');
  const later = see(3, [easy, did('u4a', 0, { lifts: [{ ex: 'row' }] })], { lifts });
  assert.equal(item(later, 'u4a', 'row').guess, false, 'lifted on a day of the plan: its own number');
  const own = see(0, [easy], { lifts: { ...lifts, row: { weight: 12.5, guess: false, own: true } }, usual: { at: 0, weights: { row: 40 } } });
  const row = programView(own).today.groups.flatMap((g) => g.lifts).find((l) => l.id === 'row');
  assert.deepEqual([row.load.weight, /light on your easy day/.test(row.note)], [12.5, false], 'a weight they set themselves on the list stands, lighter than what they usually lift or not');
  assert.doesNotMatch(toText(programView(see(0, [easy], { lifts: { ...lifts, row: kept(25) } }))), /light on your easy day/, 'went up by itself: nothing to explain');
  assert.deepEqual(lifts.row, kept(15), 'what is saved is not touched');
});

test('Q: "I just lifted. Now what?" The evening of an easy day before the plan starts says done, and offers no more', () => {
  const v = programView(see(-4, [did(EASY, -4)], { now: at(-4, 21), planAt: at(-4) }));
  assert.deepEqual([v.today.rest.word, v.today.rest.next], ['Done', 'Next: Bench and rows on Monday, about 27 min.']);
  assert.equal(v.rows.find((d) => d.today)?.state, 'done');
  assert.match(v.today.header, /^Next: Monday · Bench and rows/);
  const next = programView(see(-3, [did(EASY, -4)], { planAt: at(-4) }));
  assert.deepEqual([next.today.rest.word, next.extras.map((x) => x.id).includes(BONUS)], ['Rest day', true]);
});

const session = (id, s = see(0)) => { const x = new Session(buildSteps(dayPlan(id, s), { superset: true, kit, warmup: false })); x.start(0); return x; };
/** Set 1 of a lift, done with room to spare. */
function setOf(x, ex) {
  while (x.step.ex !== ex) { x.done(0); x.rir(2, 0); x.skipRest(); }
  x.done(0); x.adjust({ reps: 12 }); x.rir(4, 0);
  return x.log.at(-1);
}
test('Q: "Both of these feel light." One of the arm lifts goes up in a day, by tap or by voice; the bench does not use it up', () => {
  const x = session('u4a');
  const bench = setOf(x, 'db-bench');
  takeLoad(x, bench, nextLoads(x, bench, kit).at(-1).weight);
  assert.ok(x.raised.has('db-bench'));
  const press = setOf(x, 'close-press');
  assert.equal(nextLoads(x, press, kit).at(-1).way, 'up', 'the bench is chest');
  takeLoad(x, press, nextLoads(x, press, kit).at(-1).weight);
  const curl = setOf(x, 'hammer-curl');
  const limits = new Limits({ session: x, kit, workout: dayPlan('u4a', see(0)) });
  const up = nextLoads(x, curl, kit).find((l) => l.way === 'up');
  assert.match(limits.pick(curl, up.weight), /^Hammer curl: one arm lift goes up a day, and the close-grip press already did\./, 'by tap: it asks before anything changes');
  assert.equal(x.next.ex === 'hammer-curl' ? x.next.weight : x.steps.slice(x.i + 1).find((s) => s.ex === 'hammer-curl').weight, curl.weight);
  for (const theirs of [true, false]) {
    const no = mayGoUp(x, curl, kit, x.raised, theirs);
    assert.equal(no.to, null);
    assert.match(no.why, /one arm lift goes up in a day.*close-grip dumbbell press/i);
  }
  x.raised.delete('close-press');
  assert.ok(mayGoUp(x, curl, kit, x.raised, true).to > curl.weight, 'taken back: free again');
});

test('finding first weights for the big lifts is not held to one a day', () => {
  const x = session('l4a');
  const squat = setOf(x, 'db-squat');
  x.raised.add('db-squat');
  assert.ok(squat);
  const curl = setOf(x, 'leg-curl');
  assert.ok(mayGoUp(x, curl, kit, x.raised, true).to > curl.weight, 'their own ask, on a guess');
  assert.equal(mayGoUp(x, curl, kit, x.raised, false).to, null, 'the coach’s own ask: one a day for an area');
  assert.ok(EXERCISES['leg-curl'].muscles.includes('hamstrings'));
});

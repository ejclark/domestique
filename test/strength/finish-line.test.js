/** Your progress, worked out: every state it can be in, and the days on each side of a change. Invented numbers only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ARM_REAL, HOLD, LINE, TAPE_WEEK, dayOf, dayStart, energyView, hardView, liftsView, mainLifts, progressRow, progressView, setsView, tapeView, workoutsView } from '../../src/strength/finish-line.js';
import { STALL } from '../../src/strength/lift-trend.js';
import { STRENGTH_CUES, STRENGTH_SOURCES } from '../../src/strength/sources.js';
import { madeUpLifter, madeUpRow } from './made-up-lifter.js';

const noon = (day) => dayStart(day) + 12 * 3600000;
const did = (day, over = {}) => ({ at: noon(day), dayId: 'u4a', setsDone: 20, setsPlanned: 20, ...over });
const see = (day, o = {}) => { const { rows, body } = madeUpLifter(noon(day), o); return progressView({ rows, sessions: [], days: 4, body, now: noon(day) }); };

test('the line is nine weeks of four from a Monday, ends on Sunday Feb 28, and asks for 30 of 36', () => {
  assert.equal(new Date(dayStart(LINE.from)).getDay(), 1);
  const v = see('2027-01-10');
  assert.match(v.when, /to Feb 28$/);
  assert.deepEqual([v.workouts.planned, v.workouts.goal], [36, 30]);
  assert.equal(see('2027-02-28').when, '1 day left, to Feb 28');
  assert.equal(see('2027-02-27').when, '2 days left, to Feb 28');
  assert.equal(see('2027-03-01').when, 'Ended Feb 28');
  assert.equal(see('2026-12-24').when, 'Dec 28 to Feb 28');
});

test('a workout counts once a day, only a day of the program, only half done or more, and only inside the nine weeks', () => {
  const at = noon('2027-01-10');
  const n = (...s) => workoutsView(s, at).done;
  assert.equal(n(did('2026-12-28')), 1);
  assert.equal(n(did('2026-12-28'), did('2026-12-28', { at: noon('2026-12-28') + 3600000 })), 1, 'marked twice');
  assert.equal(n(did('2026-12-25'), did('2027-03-01')), 0, 'before and after');
  assert.equal(n(did('2026-12-27')), 1, 'the first one done early, on the weekend before');
  assert.equal(n(did('2026-12-27', { dayId: 'easy' })), 0, 'an easy day then is not one of the week to come');
  assert.equal(n(did('2026-12-28', { at: dayStart('2026-12-28') })), 1, 'its first minute');
  assert.equal(n(did('2027-02-28', { at: dayStart('2027-03-01') - 1 })), 1, 'its last');
  assert.equal(n(did('2026-12-29', { dayId: null })), 0, 'one area off the body map');
  assert.equal(n(did('2026-12-30', { dayId: 'bonus' })), 0, 'the bonus is extra, not one of the four');
  assert.equal(n(did('2026-12-28', { dayId: 'easy' })), 1, 'an easy day takes the place of the day’s workout');
  assert.equal(n(did('2026-12-29', { setsDone: 9 })), 0);
  assert.equal(n(did('2026-12-29', { setsDone: 10 })), 1);
  assert.equal(n(did('2026-12-29', { discarded: 5 })), 0);
  assert.equal(n(did('2026-12-29', { coached: false, setsDone: 0, setsPlanned: undefined })), 1, 'marked done by hand');
});

test('a week is judged once it is over: moving a workout inside its week costs nothing, a missed one shows the Monday after', () => {
  const week1 = ['2026-12-28', '2026-12-29', '2027-01-02'].map((d) => did(d));
  assert.equal(workoutsView(week1, noon('2027-01-03')).state, 'early');
  const monday = workoutsView(week1, noon('2027-01-04'));
  assert.deepEqual([monday.state, monday.text], ['yes', '1 missed. You can miss 5 more and still reach 30.'], 'one is inside what the goal can take');
  assert.equal(workoutsView([did('2026-12-25'), ...week1.slice(1)], noon('2027-01-04')).state, 'no', 'two in the first week is not');
  assert.equal(workoutsView([], dayStart('2027-01-03')).text, 'You can miss 3 and still reach 30.', 'one day left can’t hold four');
  assert.equal(workoutsView([did('2027-01-03')], noon('2027-01-03')).text, 'You can miss 3 and still reach 30.', 'nor once today’s is done');
  assert.equal(workoutsView([...week1, did('2027-01-03')], noon('2027-01-04')).state, 'yes');
  const none = [...week1, did('2027-01-03')]; // week two: nothing done, and the days run out from Friday on
  assert.deepEqual(['2027-01-07', '2027-01-08', '2027-01-10'].map((d) => workoutsView(none, noon(d)).missed), [0, 1, 3], 'missed when no day is left for it, and not before');
  assert.deepEqual([workoutsView(none, noon('2027-01-10')).due, workoutsView(none, noon('2027-01-05')).due], [7, 4], 'so far: done and missed');
  assert.match(workoutsView([], noon('2026-12-27')).text, /starts Dec 28/);
  assert.equal(workoutsView([], noon('2026-12-28')).text, 'You can miss 6 and still reach 30.');
});

test('behind, out of reach, the last one that counts, reached, and over with too few', () => {
  const { rows: days } = madeUpLifter(noon('2027-03-02'));
  const after = (miss, day) => workoutsView(days.filter((r, i) => !miss.includes(i - 1) && r.at < noon(day)), noon(day));
  assert.match(after([0, 1, 2, 3, 4, 5], '2027-01-11').text, /^6 missed\. Every one left counts/);
  const gone = after([0, 1, 2, 3, 4, 5, 6], '2027-01-11');
  assert.deepEqual([gone.state, gone.text], ['no', '7 missed. At 4 a week the most you can end on is 29.']);
  assert.deepEqual([after([], '2027-02-17').done, after([], '2027-02-17').text], [30, 'Goal of 30 reached.']);
  assert.equal(after([0, 1, 2, 3, 4, 5, 6], '2027-03-02').text, 'The goal was 30.');
});

const run = (ex, ...sets) => sets.map(([weight, reps], i) => madeUpRow('u4a', noon('2026-12-28') + i * 7 * 86400000, (it) => (it.ex === ex ? { weight, reps } : { weight: 1, reps: 1 })));
const bench = (...sets) => liftsView(run('db-bench', ...sets), 4).lifts.find((l) => l.slot === 'db-bench');

test('a lift is up against its first time on weight, on reps, or on far more reps with less weight; one light day is not a step back', () => {
  assert.equal(bench([20, 10]).state, 'first');
  assert.equal(bench([20, 10], [20, 12]).state, 'up');
  assert.equal(bench([20, 10], [20, 10]).state, 'soon');
  assert.equal(bench([20, 10], [22.5, 10]).state, 'up', 'more weight for the same reps');
  assert.equal(bench([20, 10], [22.5, 6]).state, 'soon', 'more weight for so few reps is no gain yet');
  assert.equal(bench([20, 10], [22.5, 10], [25, 10], [17.5, 10]).state, 'up', 'the last two together');
  const lighter = bench([20, 5], [20, 5], [17.5, 12], [17.5, 13], [17.5, 14]);
  assert.deepEqual([lighter.state, lighter.first.weight, lighter.best.weight, lighter.best.reps], ['up', 20, 17.5, 14], 'was "stalled" when only the dumbbell counted');
});

test('a stall is four times with no better one after the first; not sooner, and not where the lifter only stopped because the plan said so', () => {
  assert.equal(bench(...Array(STALL).fill([20, 10])).state, 'soon');
  assert.equal(bench(...Array(STALL + 1).fill([20, 10])).state, 'stuck');
  assert.equal(bench([20, 8], [20, 10], [20, 10], [20, 10], [20, 10], [20, 10], [20, 10]).state, 'stuck', 'it went up once and has stood still since: a real stall, though it is over its first time');
  assert.equal(bench(...Array(STALL + 1).fill([20, 12])).state, 'level', '12 is all the plan asked for');
  assert.equal(bench([20, 10], [20, 10], [20, 9], [20, 10], [20, 10], [20, 11]).state, 'level', 'one better time in the last four');
});

test('one heavy try for two reps is not the best set', () => {
  const row = madeUpRow('u4a', noon('2026-12-28'), () => ({ weight: 20, reps: 10 }));
  row.log.push({ kind: 'work', ex: 'db-bench', weight: 50, reps: 2 }, { kind: 'warmup', ex: 'db-bench', weight: 60, reps: 12 });
  assert.equal(liftsView([row], 4).lifts[0].best.weight, 20);
});

test('a lift that moved to its harder kind is up, and its weight is compared only with its own', () => {
  const rows = run('db-bench', [52.5, 20], [60, 8]);
  rows[1].items.find((it) => it.slot === 'db-bench').ex = 'ez-floor-press';
  for (const l of rows[1].log) if (l.ex === 'db-bench') l.ex = 'ez-floor-press';
  const l = liftsView(rows, 4).lifts.find((x) => x.slot === 'db-bench');
  const swapped = run('db-bench', [30, 10], [30, 10], [30, 10], [30, 10], [20, 10]); // three without a bench, then the bench is back
  for (const r of swapped.slice(0, 4)) for (const x of [...r.items, ...r.log]) if (x.ex === 'db-bench') x.ex = 'floor-press';
  assert.equal(liftsView(swapped, 4).lifts[0].state, 'first', 'a stall is of one lift');
  assert.deepEqual([l.name, l.state, l.harder, l.first.weight], ['EZ-bar floor press', 'up', true, 60]);
});

test('main lifts are the split’s big loaded ones, once each, in its order', () => {
  assert.deepEqual(mainLifts(4).slice(0, 3), ['db-bench', 'row', 'close-press']);
  for (const days of [2, 3, 4]) {
    assert.equal(new Set(mainLifts(days)).size, mainLifts(days).length);
    for (const no of ['ez-curl', 'lateral-raise', 'calf-raise', 'band-pull-apart']) assert.ok(!mainLifts(days).includes(no), no);
  }
});

test('no verdict on an arm before week eight, whatever the tape says; then only two readings in a row past what a tape can be off', () => {
  assert.equal(ARM_REAL, Number(((2 * Math.SQRT2 * 0.26) / 2.54).toFixed(1)));
  assert.match(STRENGTH_SOURCES[STRENGTH_CUES['tape-change']].note, /0\.26 cm/);
  assert.equal(TAPE_WEEK, 8);
  /** Arm readings, two weeks apart from Jan 1 2030, seen on a day. */
  const said = (day, ...arms) => { const v = tapeView(arms.map((arm, i) => ({ day: dayOf(noon('2030-01-01') + i * 14 * 86400000), arm })), noon(day)); return [v.state, v.text]; };
  assert.deepEqual(said('2030-02-18', 11, 12, 12, 12), ['early', 'Too early to judge an arm: week 7 of 8 since your first reading.'], 'its last day');
  assert.equal(said('2030-02-19', 11, 12, 12, 12)[0], 'yes', 'the first day of week eight');
  assert.deepEqual(said('2030-02-26', 11, 11, 11, 11.2, 11.3), ['early', 'One reading past what a tape can be off. A second one settles it.']);
  assert.equal(said('2030-03-12', 11, 11, 11, 11.2, 11.3, 11.3)[0], 'yes');
  assert.equal(said('2030-03-12', 11, 11, 11, 11.3, 11.29, 11.3)[0], 'early', 'not in a row');
  assert.match(said('2030-03-12', 11, 11, 11, 11.3, 11.3, 11.29)[1], /can be the tape, not you/);
  assert.deepEqual(said('2030-03-12', 11, 11, 11, 11, 10.7, 10.6), ['no', 'Your arm is smaller: two readings in a row past what a tape can be off.']);
  assert.equal(said('2030-03-12', 11, 11, 11, 11, 10.7, 11.3)[0], 'early', 'once each way is the tape');
});

test('the chest is shown and never judged', () => {
  const chest = (...v) => tapeView(v.map((x, i) => ({ day: dayOf(noon('2030-01-01') + i * 30 * 86400000), chest: x })), noon('2030-06-01'));
  assert.deepEqual([chest(33, 36, 36, 36).state, chest(33, 36, 36, 36).text, chest(33, 36).chest.change], ['early', '', 3]);
  assert.match(tapeView([]).text, /No reading yet/);
  assert.match(tapeView([{ day: '2030-01-01', arm: 11 }]).text, /start is in/);
});

test('energy compares the first three ratings with the last three, and waits until none is in both', () => {
  const e = (...n) => energyView(n.map((x, i) => ({ at: i, n: x })));
  assert.equal(e(), null, 'never asked: nothing to show');
  assert.match(e(2, 2, 2, 5, 5).text, /5 rated, up to Dec 25/);
  const v = e(2, 2, 3, 1, 4, 4, 5);
  assert.deepEqual([v.first, v.last], [2.3, 4.3]);
});

test('hard sets: the last seven days, half for a muscle a lift works indirectly, warm-ups out', () => {
  const now = noon('2027-01-10');
  const row = madeUpRow('u4a', now - 86400000, () => ({ weight: 1, reps: 10 }));
  row.log.push({ kind: 'warmup', ex: 'db-bench', weight: 1, reps: 10 });
  const n = Object.fromEntries(setsView([row], now).map((s) => [s.muscle, s.sets]));
  assert.deepEqual(n, { chest: 6, biceps: 6, triceps: 6 }, 'bench 4 + close press 4 / 2; curls 4 + rows 4 / 2; close press 4 + bench 4 / 2');
  assert.equal(setsView([{ ...row, at: now - 7 * 86400000 }], now)[0].sets, 0);
});

test('the one line: too soon, on track, not on track with the reason, and how it ended', () => {
  const said = (day, o) => { const v = see(day, o).verdict; return `${v.tone}: ${v.title}. ${v.text}`; };
  assert.equal(said('2026-12-24', { before: false }), 'early: Too soon to tell. The nine weeks start Dec 28.');
  assert.equal(said('2026-12-28'), 'early: Too soon to tell. Look again after your first full week.');
  assert.equal(said('2027-01-04', { before: false }), 'yes: On track so far. Workouts are on plan. Too early to judge the lifts: that takes 5 times of each.');
  assert.match(said('2027-02-07', { miss: [5] }), /^yes: On track\. 1 workout missed, \d+ of \d+ lifts up\.$/);
  const all = mainLifts(4);
  assert.equal(said('2027-02-07', { miss: [2, 5, 8, 9, 13, 15, 18] }), 'no: Not on track. Workouts are behind.');
  assert.equal(said('2027-02-07', { stall: all }), 'no: Not on track. Your lifts together haven’t gone up in their last 4 times.');
  assert.match(said('2027-02-07', { stall: ['db-bench', 'incline-press'] }), /^yes: On track\. No workout missed, 8 of 10 lifts up\.$/, 'two of ten don’t turn the page');
  assert.match(see('2027-02-07', { stall: ['db-bench', 'incline-press'] }).lifts.text, /2 stalled/, 'and are not hidden');
  assert.match(said('2027-03-05', { miss: [1] }), /^yes: You reached it\. 35 workouts, the goal was 30/);
  assert.match(said('2027-03-05', { stall: ['db-bench'] }), /^yes: You reached it\. 36 workouts, the goal was 30\. 9 of 10 lifts up/);
  assert.match(said('2027-03-05', { stall: all }), /^no: Not all the way\. 36 workouts, the goal was 30\. 0 of 10 lifts up/);
  assert.match(said('2027-03-05', { miss: [0, 1, 2, 3, 4, 5, 6] }), /^no: Not all the way\. 29 workouts, the goal was 30/);
});

test('a browser that keeps no rows still counts workouts from the page’s own list, and none twice', () => {
  const { rows, body } = madeUpLifter(noon('2027-01-10'));
  const v = (r) => progressView({ rows: r, sessions: rows.map(({ log, items, ...s }) => s), days: 4, body, now: noon('2027-01-10') });
  assert.equal(v([]).workouts.done, 8);
  assert.equal(v(rows).workouts.done, 8);
  const none = progressView({ rows: rows.slice(-3), sessions: rows, days: 4, body, now: noon('2027-01-10'), keeps: false });
  assert.deepEqual([none.workouts.done, none.lifts.lifts.length, none.sets], [8, 0, null], 'three lifts waiting for a row are not his first three');
  assert.match(none.lifts.text, /doesn’t keep your sets/);
  assert.equal(progressRow(rows, noon('2027-01-10')), '8 of 30 workouts · lifts, tape');
  assert.equal(progressRow([], noon('2026-12-24')), '', 'nothing to see before the first workout');
  assert.match(progressRow([{ at: noon('2026-12-24') }], noon('2026-12-24')), /^1 workout so far · the count starts Dec 28/, 'a workout before the count begins is not hidden');
  assert.equal(dayOf(dayStart('2027-01-09')), '2027-01-09');
});

test('the edges: days in words under two weeks, a discarded workout is out everywhere', () => {
  assert.equal(see('2027-02-15').when, '14 days left, to Feb 28');
  assert.equal(see('2027-02-14').when, '2 weeks left, to Feb 28');
  assert.equal(see('2027-02-07').when, '3 weeks left, to Feb 28', 'to the nearest week');
  assert.match(see('2027-02-07').workouts.plan ?? '', /^$/);
  assert.equal(progressView({ rows: [], sessions: [], days: 3, body: { tape: [], energy: [] }, now: noon('2026-12-28') }).workouts.plan, 'At 3 days a week you end on 27. 30 takes 4 days.');
  assert.equal(see('2027-02-07').lifts.state, 'yes');
  const { rows, body } = madeUpLifter(noon('2027-01-17'));
  const gone = progressView({ rows: rows.map((r) => ({ ...r, discarded: 1 })), sessions: [], days: 4, body, now: noon('2027-01-17') });
  assert.deepEqual([gone.workouts.done, gone.lifts.up, gone.sets[0].sets], [0, 0, 0]);
});

test('two sets at the same weight: the one with more reps is the best', () => {
  const row = madeUpRow('u4a', noon('2026-12-28'), () => ({ weight: 20, reps: 9 }));
  row.log.push({ kind: 'work', ex: 'db-bench', weight: 20, reps: 12 });
  assert.equal(liftsView([row], 4).lifts[0].best.reps, 12);
});

test('nobody misses a workout from before their first one, and the goal stays what it is', () => {
  const first = workoutsView([did('2027-01-04')], noon('2027-01-04')); // the second week's Monday
  assert.deepEqual([first.state, first.missed, first.goal, first.text], ['early', 0, 30, 'You can miss 2 and still reach 30.']);
  assert.deepEqual(first.owed.slice(0, 3), [0, 4, 4]);
  const thursday = (now) => workoutsView([did('2027-01-07'), did('2027-01-08')], noon(now));
  assert.equal(thursday('2027-01-11').owed[1], 2, 'joined on Thursday: Thursday and Friday were still to come');
  assert.deepEqual([thursday('2027-01-11').missed, thursday('2027-01-11').state], [0, 'yes']);
  assert.equal(workoutsView([did('2027-01-07')], noon('2027-01-11')).missed, 1, 'a planned day after it can be missed');
  assert.equal(workoutsView([did('2027-01-09')], noon('2027-01-11')).missed, 0, 'a Saturday start owes no more than it did');
  assert.equal(workoutsView([did('2027-01-04', { dayId: 'bonus' })], noon('2027-01-18')).missed, 0, 'the bonus doesn’t start the count');
  const none = progressView({ rows: [], sessions: [], days: 4, body: { tape: [], energy: [] }, now: noon('2027-01-18') });
  assert.equal(`${none.verdict.tone}: ${none.verdict.title}`, 'early: Not started yet');
});

test('begun too late for the goal, and none missed: said as it is, not as falling behind', () => {
  const at = ['2027-01-18', '2027-01-19', '2027-01-21', '2027-01-22'].map((d) => did(d));
  const v = progressView({ rows: [], sessions: at, days: 4, body: { tape: [], energy: [] }, now: noon('2027-01-25') });
  assert.deepEqual([v.workouts.state, v.workouts.text], ['late', 'You began in week 4. At 4 a week the most you can end on is 24.']);
  assert.match(`${v.verdict.tone}: ${v.verdict.title}. ${v.verdict.text}`, /^yes: None missed so far\. You began too late to reach 30\./);
  assert.equal(progressView({ rows: [], sessions: at.slice(1), days: 4, body: { tape: [], energy: [] }, now: noon('2027-02-01') }).verdict.title, 'Not on track', 'then four are missed');
});

test('a lift done is never called not done: light on purpose, or in another lift’s place', () => {
  const row = madeUpRow('easy', noon('2027-01-04'), (it) => ({ weight: it.weight, reps: it.reps }));
  const { lifts, text } = liftsView([row], 3);
  const arm = lifts.find((l) => l.slot === 'row');
  assert.deepEqual([arm.state, arm.best.weight, arm.n], ['light', 15, 0]);
  assert.match(text, /^The first weights are in/);
  const other = madeUpRow('u4a', noon('2027-01-04'), () => ({ weight: 20, reps: 10 }));
  other.items.find((it) => it.ex === 'row').slot = 'cs-row';
  assert.equal(liftsView([other], 4).lifts.find((l) => l.slot === 'row').state, 'first');
});

test('a lift’s line is what each workout was worth, weight and reps together', () => {
  assert.deepEqual(bench([20, 10], [22.5, 9], [25, 8]).line, [26.7, 29.3, 31.7]);
  assert.deepEqual(bench([20, 10], [20, 11]).line, [26.7, 27.3]);
});

test('a week without a workout is on hold, never on track; one day less is not', () => {
  const days = ['2026-12-28', '2026-12-29', '2026-12-31', '2027-01-01', '2027-01-04', '2027-01-05'].map((d) => did(d));
  const on = (day) => progressView({ rows: [], sessions: days, days: 4, body: { tape: [], energy: [] }, now: noon(day) }).verdict;
  assert.equal(HOLD, 7);
  assert.equal(on('2027-01-11').tone, 'yes');
  assert.deepEqual([on('2027-01-12').tone, on('2027-01-12').title, on('2027-01-12').text], ['early', 'On hold', 'Your last workout was 7 days ago.']);
  const { rows, body } = madeUpLifter(noon('2027-02-20'));
  assert.equal(progressView({ rows, sessions: [], days: 4, body, now: noon('2027-02-27') }).verdict.title, 'On track', 'the goal is reached already: nothing to hold');

});

test('a tape reading two weeks old asks for another, not a day sooner', () => {
  const tape = [{ day: '2027-01-01', arm: 11 }];
  assert.equal(tapeView(tape, noon('2027-01-14')).again, '');
  assert.equal(tapeView(tape, noon('2027-01-15')).again, 'Last measured 14 days ago.');
  assert.equal(tapeView([], noon('2027-01-15')).again, '');
});

test('a first workout after those nine weeks are over starts nine of its own: day one is never told the plan has failed', () => {
  const s = [{ at: noon('2027-04-14'), dayId: 'a', setsDone: 5, coached: true }];
  const v = progressView({ rows: [], sessions: s, days: 3, body: { tape: [], energy: [] }, now: noon('2027-04-14') });
  assert.deepEqual([v.verdict.tone, v.from], ['early', '2027-04-12']);
  assert.match(v.when, /weeks left, to Jun 13$/);
  assert.doesNotMatch(progressRow(s, noon('2027-04-14')), /Feb|starts/);
  const before = progressView({ rows: [], sessions: [{ ...s[0], at: noon('2027-02-20') }, ...s], days: 4, body: { tape: [], energy: [] }, now: noon('2027-04-14') });
  assert.match(before.when, /^Ended Feb 28$/, 'whoever began in them still sees how they ended');
});

test('a workout ended early is not "not started": it says when one counts', () => {
  const v = progressView({ rows: [], sessions: [did('2027-01-05', { setsDone: 5 })], days: 4, body: { tape: [], energy: [] }, now: noon('2027-01-05') });
  assert.deepEqual([v.verdict.title, v.verdict.text], ['Too soon to tell', 'A workout counts once half its sets are done.']);
});

test('Q: Does "How hard it was" promise only what the app does with my answer?', () => {
  const { text } = hardView([{ at: 1, n: 9 }, { at: 2, n: 10 }]);
  assert.doesNotMatch(text, /take|set off|next time|lighter|shorter/, 'nothing about the next workout follows from it (ADR 0099)');
  assert.match(text, /doesn’t change your next workout/);
});

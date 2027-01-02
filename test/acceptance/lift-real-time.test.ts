/**
 * "It said 28 minutes and took much longer." The workout keeps its planned minutes beside the real ones, says where the rest
 * went, and the next plans are made at this lifter's own pace. A made-up lifter, made-up times.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pace, ownPace, planSec, setSec } from '../../src/strength/pace.ts';
import { getInSec } from '../../src/strength/count.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { Session } from '../../src/strength/session.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { spentLine } from '../../src/strength/summary.ts';
import { programView, summaryView } from '../../src/strength/render.ts';
import { dayPlan } from '../../src/strength/build-up.ts';
import { resolveDay } from '../../src/strength/program.ts';

const T0 = new Date(2030, 0, 7, 9).getTime(); // a Monday
const DAY = 86400e3;
const items = [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'curl', sets: 3, low: 10, high: 12, reps: 10, weight: 10 }];
const steps = (its = items) => buildSteps({ items: its }, { kit });

/** A whole workout: each set and each rest this much longer than planned, and one stop. */
function lift({ slow = 0, late = 0, stop = 0, own = null, its = items }: { slow?: number; late?: number; stop?: number; own?: any; its?: any } = {}): {minutes: number, spent: ReturnType<Pace['spent']>, told: number} {
  const s = new Session(steps(its));
  s.getIn = (step) => getInSec(step.ex);
  let t = T0;
  const pace = new Pace(s.steps, t, own);
  const told = Math.round(planSec(s.steps, own) / 60);
  const wait = (sec) => { for (let k = 0; k < sec; k += 1) { t += 1000; pace.tick(s, t); } };
  s.start(t);
  while (s.phase !== 'done') {
    wait(setSec(s.step) + slow);
    s.done(t);
    if (s.phase === 'checkin') { s.rir(2, t); break; }
    s.rir(2, t);
    if (late) s.addRest(late, t);
    if (stop && s.i === 1) { s.addRest(stop, t); }
    while (s.phase === 'rest') { t += 1000; pace.tick(s, t); s.tick(t); }
  }
  pace.tick(s, t);
  return { minutes: Math.round((t - T0) / 60e3), spent: pace.spent(), told };
}

test('Q: "It said a number at Start. What did it really take?" Both are kept, and both are on the last screen', () => {
  const r = lift({ slow: 20, late: 15, stop: 900 });
  assert.equal(r.spent.planned, r.told, 'the minutes told at Start');
  assert.ok(r.minutes >= r.told + 15);
  const sum = { name: 'Bench and rows', ...r, setsDone: 6, setsPlanned: 6, reps: 60, lifts: [], worked: {} };
  assert.equal(summaryView(sum).facts.at(-1), `${r.minutes} min, ${r.told} planned`);
});

test('Q: "Where did the time go?" Slow sets and rests are one thing, a long stop another, and they add up', () => {
  const r = lift({ slow: 20, late: 15, stop: 900 });
  const m = /^(\d+) min over the plan: (\d+) in slower sets and longer rests, (\d+) in long stops\.$/.exec(spentLine(r));
  assert.ok(m, spentLine(r));
  assert.equal(Number(m[1]), r.minutes - r.told);
  assert.equal(Number(m[2]) + Number(m[3]), Number(m[1]));
  assert.ok(Number(m[3]) >= 13 && Number(m[3]) <= 16, 'the quarter of an hour');
  assert.equal(spentLine(lift()), '', 'near the plan there is nothing to say');
  assert.equal(spentLine({ minutes: 90 }), '', 'a workout from before this has no plan beside it, and none is made up');
});

test('Q: "Does it learn, or does it promise 28 again?" After two workouts the plan is made at my pace, long stops left out', () => {
  const r = lift({ slow: 20, late: 15, stop: 900 });
  assert.equal(ownPace([]), null);
  assert.equal(ownPace([{ spent: r.spent }]), null, 'one workout can be odd');
  const own = ownPace([{ spent: r.spent }, { spent: r.spent }, { spent: r.spent }]);
  assert.ok(own.set > 12 && own.set <= 20 && own.rest > 8 && own.rest <= 15, JSON.stringify(own));
  const again = lift({ slow: 20, late: 15, own });
  assert.ok(Math.abs(again.minutes - again.told) <= 1, `told ${again.told}, took ${again.minutes}`);
  assert.ok(again.told > r.told);
});

test('Q: "I got quicker, does it keep the old number?" Only the last three workouts count, and days marked done by hand never do', () => {
  const slow = { spent: lift({ slow: 25, late: 20 }).spent };
  const quick = { spent: lift().spent };
  const own = ownPace([quick, quick, { coached: false }, quick, slow, slow]);
  assert.ok(Math.abs(own.set) <= 1 && Math.abs(own.rest) <= 1, JSON.stringify(own));
});

test('Q: "Does the start screen say my number?" The minutes, the finish time and the clock in the workout are the same sum', () => {
  const { spent } = lift({ slow: 20, late: 15 });
  const s = { days: 4, phase: 'build', short: false, superset: false, kit, lifts: {}, startAt: T0, planAt: T0, now: T0 };
  const done = [8, 11, 14].map((d) => ({ dayId: 'u4a', name: 'x', at: T0 - d * DAY, coached: true, setsDone: 12, setsPlanned: 12, minutes: 40, lifts: [] }));
  const plain = programView({ ...s, sessions: done });
  const mine = programView({ ...s, sessions: done.map((x) => ({ ...x, spent })) });
  assert.ok(mine.today.minutes >= plain.today.minutes + 4, `${plain.today.minutes} then ${mine.today.minutes}`);
  const w = buildSteps(dayPlan('u4a', { ...s, sessions: done }), { kit });
  assert.equal(new Pace(w, T0, ownPace(done.map(() => ({ spent })))).spent().planned, mine.today.minutes);
});

test('Q: "The page closed halfway. Is the plan still there at the end?"', () => {
  const s = new Session(steps());
  const p = new Pace(s.steps, T0);
  s.start(T0);
  p.stops = 120;
  const back = Pace.back(JSON.parse(JSON.stringify(p.keep())), s, T0 + 5000, { brief: true });
  assert.deepEqual([back.spent().planned, back.spent().stops], [p.spent().planned, 120]);
  assert.equal(Pace.back(undefined, s, T0, { brief: true }).spent().planned, 0, 'one opened before this keeps no plan, and shows none');
});

test('Q: I took a phone call in two workouts. Is my next plan an hour and a half? No: a stop is not a pace', () => {
  const p = new Pace(buildSteps(resolveDay('u4a', { kit }), { superset: true, kit }), 0);
  p.all.set = [300];
  assert.equal(p.spent().set.each, 30, 'the most a set can take past the plan');
  const one = { setsDone: 1, setsPlanned: 12, spent: { set: { n: 1, each: 30 } } };
  assert.equal(ownPace([one, one]), null, 'and a workout stopped after one set says nothing');
});

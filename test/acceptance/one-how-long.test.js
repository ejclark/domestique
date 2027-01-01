/**
 * How long will it take? One sum (ADR 0150). The body map's button said "Start, 10 min" where the workout's own clock said 12, and a
 * short day was fitted by the sum that came out low. Made-up lifters.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyView, AREAS } from '../../src/strength/areas.js';
import { atOwnPace } from '../../src/strength/teach.js';
import { ownPace, planMin, supersetSaves } from '../../src/strength/pace.js';
import { buildSteps } from '../../src/strength/planner.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { DAYS, SPLITS, SHORT_MIN, fitMinutes, resolveDay } from '../../src/strength/program.js';
import { programView } from '../../src/strength/render.js';

const now = new Date(2027, 0, 13, 7).getTime(), DAY = 86400000;
/** Two workouts behind them, each set and rest a little slower than the plan. */
const slow = ['u4a', 'l4a'].map((id, k) => ({ at: now - (k + 2) * DAY, dayId: id, name: DAYS[id].name, setsDone: 19, setsPlanned: 19, lifts: DAYS[id].items.map((i) => ({ ex: i.ex, done: i.sets })), spent: { planned: 40, set: { n: 19, each: 12 }, rest: { n: 18, each: 9 }, change: { n: 5, each: 20 }, stops: 0 } }));
const lifter = (o = {}) => ({ sessions: [], days: 4, kit, lifts: {}, superset: true, short: false, phase: 'build', startAt: now - 20 * DAY, planAt: now - 20 * DAY, now, ...o });

test('what a pick on the body map says is what the workout’s own clock says, for a new lifter and a slow one', () => {
  for (const sessions of [[], slow]) for (const superset of [true, false]) {
    const s = lifter({ sessions, superset });
    const v = bodyView(s);
    for (const a of Object.keys(AREAS)) for (const o of [...v.options[a], ...v.alone[a]]) {
      const clock = planMin(atOwnPace(buildSteps({ items: o.items }, { superset, kit }), sessions, now), ownPace(sessions)); // as main.js starts it
      assert.equal(o.minutes, clock, `${a}: ${o.items.map((i) => i.ex)}`);
    }
  }
});

test('a short day is short by the minutes on the screen, and still has its lifts', () => {
  for (const n of [2, 3, 4]) for (const id of SPLITS[n].days) {
    const day = fitMinutes(resolveDay(id, { kit }), SHORT_MIN, kit);
    const min = planMin(buildSteps(day, { superset: true, kit }));
    assert.ok(min >= 20 && min <= SHORT_MIN + 1, `${id}: ${min} min`);
    assert.equal(day.items.length, 4, id);
  }
});

test('what supersets save is the difference between the two lengths on the screen', () => {
  const on = programView(lifter()), off = programView(lifter({ superset: false }));
  const saved = supersetSaves(on.workout, kit);
  assert.equal(off.today.minutes - on.today.minutes, saved);
  assert.ok(saved >= 5, `${saved} min`);
  assert.match(on.settings.superset, new RegExp(`Saves about ${saved} min`));
});

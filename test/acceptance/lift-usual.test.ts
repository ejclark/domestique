/**
 * Someone who already lifts opens the plan (Dec 24): the light starts are for a beginner, so it asks once what they usually
 * lift and starts there. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { BONUS, EASY } from '../../src/strength/program.ts';
import { dayPlan } from '../../src/strength/build-up.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { programView } from '../../src/strength/render.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { asksUsual, usualRows } from '../../src/strength/usual-ui.ts';

const NOW = new Date(2030, 0, 7, 8).getTime();
const DAY = 86400000;
const S = (more = {}) => ({ days: 4, planAt: NOW, startAt: NOW, kit, lifts: {}, sessions: [], now: NOW, usual: null, ...more });
const said = (weights, at = NOW) => ({ at, weights });
const plan = (id, more) => Object.fromEntries(dayPlan(id, S(more)).items.map((it) => [it.ex, it]));
const steps = (id, more?) => buildSteps(dayPlan(id, S(more)), { kit, superset: true }).filter((s) => s.ex === 'db-bench').map((s) => [s.kind, s.reps, s.weight]);

test('Q: "I press way more than that." Does the first bench start where I said, warm-ups too?', () => {
  assert.equal(plan('u4a', { usual: said({ 'db-bench': 35 }) })['db-bench'].weight, 35);
  assert.deepEqual(steps('u4a', { usual: said({ 'db-bench': 35 }) }).slice(0, 3).map(([k, , w]) => [k, w]), [['warmup', 17.5], ['warmup', 25], ['work', 35]]);
  assert.deepEqual(steps(EASY, { usual: said({ 'db-bench': 35 }) }).slice(0, 3).map(([k, , w]) => [k, w]), [['warmup', 17.5], ['warmup', 25], ['work', 35]], 'the easy day too');
  assert.deepEqual(steps(EASY).slice(0, 2).map(([k, , w]) => [k, w]), [['warmup', 8], ['work', 20]], 'one light set is enough for a light start');
});

test('Q: "Do I have to tell it every lift?" The near ones follow, small muscles only a little, the rest stay light', () => {
  const usual = said({ 'db-bench': 35 });
  const [u1, u2, l1] = ['u4a', 'u4b', 'l4a'].map((id) => plan(id, { usual }));
  assert.deepEqual([u1['close-press'].weight, u2['incline-press'].weight], [20, 25]);
  assert.deepEqual([u2.triceps.weight, u1['lateral-raise'].weight], [8, 7.5], 'half more at most, and the overhead one never past the light dumbbells');
  for (const [day, ex, w] of [[u1, 'row', 20], [u1, 'hammer-curl', 12.5], [l1, 'rdl', 15]] as const) assert.equal(day[ex].weight, w, `a press says nothing about ${ex}`);
  assert.equal(plan('u4b', { usual: said({ row: 40 }) })['cs-row'].weight, 40);
});

test('Q: "I press 35s. Why is a lift I have never done handed to me at more than the lightest?" The kickback that comes in at the swap starts light', () => {
  const late = plan('u4b', { usual: said({ 'db-bench': 35 }), startAt: NOW - 37 * DAY, planAt: NOW - 37 * DAY });
  assert.equal(late.kickback?.weight, 5);
});

test('Q: "The easy day kept rows and curls light on purpose." It still does: only their own number moves them, and stays lighter', () => {
  assert.equal(plan(EASY, { usual: said({ 'db-bench': 35 }) }).row.weight, 15);
  const own = plan(EASY, { usual: said({ row: 40, curl: 25 }) });
  assert.deepEqual([own.row.weight, own.curl.weight], [30, 15]);
  assert.equal(own.row.light, true);
});

test('Q: "What if I say it after I already lifted too light?" What I say now goes, until I lift it again; saved lifts stay', () => {
  const lifts = { 'db-bench': { weight: 20, reps: 11, guess: false } };
  const before = JSON.stringify(lifts);
  const old = [{ at: NOW - DAY, dayId: 'u4a', setsDone: 4, setsPlanned: 4, lifts: [{ ex: 'db-bench', done: 4 }] }];
  assert.equal(plan('u4a', { lifts, sessions: old, usual: said({ 'db-bench': 35 }) })['db-bench'].weight, 35);
  assert.equal(JSON.stringify(lifts), before);
  const since = [{ ...old[0], at: NOW + DAY }, ...old];
  const next = { 'db-bench': { weight: 40, reps: 8, guess: false } };
  assert.equal(plan('u4a', { lifts: next, sessions: since, usual: said({ 'db-bench': 35 }) })['db-bench'].weight, 40);
  assert.equal(plan('u4b', { lifts: next, sessions: since, usual: said({ 'db-bench': 35 }) })['incline-press'].weight, 30, 'and the near ones follow what was lifted');
});

test('Q: "Aren\'t the first two weeks lighter?" Fewer sets, not less weight', () => {
  const a = plan('u4a', { usual: said({ 'db-bench': 35 }) })['db-bench'];
  assert.deepEqual([a.weight, a.sets], [35, 3]);
  assert.equal(plan('u4a', { usual: said({ 'db-bench': 35 }), ease: false })['db-bench'].sets, 4);
});

test('Q: "Will it ask me every time?" Once, before a workout that would start on guesses; not knowing is an answer', () => {
  const st = new StrengthStore(memoryStorage(), NOW);
  assert.equal(asksUsual(programView({ ...st.data, sessions: [], now: NOW }).workout, st.data.usual), true);
  assert.equal(asksUsual(dayPlan(BONUS, S()), null), true);
  st.setUsual({}, NOW);
  const back = new StrengthStore(st.storage, NOW);
  assert.equal(asksUsual(programView({ ...back.data, sessions: [], now: NOW }).workout, back.data.usual), false);
  assert.equal(plan('u4a', { usual: back.data.usual })['db-bench'].weight, 20, 'the light start stands');
});

test('Q: "I changed the weight by hand after." The newest word on it goes', () => {
  const st = new StrengthStore(memoryStorage(), NOW);
  st.setUsual({ 'db-bench': 35 }, NOW);
  st.setLifts({ 'db-bench': { weight: 30, guess: false } });
  assert.equal(dayPlan('u4a', S({ lifts: st.lifts, usual: st.data.usual })).items[0].weight, 30);
});

test('Q: "What can I pick?" Only weights the gear sets, each lift saying what the number counts', () => {
  const rows = usualRows(kit, { row: 40 });
  assert.equal(rows.length, 6);
  assert.deepEqual(rows.map((r) => r.counted).includes(undefined), false);
  assert.equal(rows.find((r) => r.ex === 'row').on, 40);
  assert.equal(rows[0].weights.at(-1), 52.5);
  assert.equal(usualRows({ ...kit, bench: false }).some((r) => r.ex === 'db-bench'), false);
});

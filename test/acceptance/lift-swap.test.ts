/**
 * "The dumbbell on my chest is a bad grip. Can I do the other squat?" One pick and one backup for every lift, a word or a tap
 * apart, each with its own weights. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { DAYS, resolveDay } from '../../src/strength/program.ts';
import { DEFAULT_KIT as kit, EXERCISES, hasKit } from '../../src/strength/library.ts';
import { buildSteps } from '../../src/strength/planner.ts';
import { planMin } from '../../src/strength/pace.ts';
import { liftUpdates, nextForWorkout } from '../../src/strength/progression.ts';
import { BACKUP, backupOf, swapAgain, swapDay, swapItem, swapSteps } from '../../src/strength/swap.ts';
import { parseHeard } from '../../src/strength/heard.ts';
import { fitLift } from '../../src/strength/hurt-ask.ts';
import { saveHurt } from '../../src/strength/body-log.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const day = (id, o = {}) => resolveDay(id, { kit, ...o });
const ids = (w) => w.items.map((it) => it.ex);
const swapped = (w, ex, o = {}) => { const to = backupOf(ex, kit, ids(w)); return swapDay(w, ex, swapItem(w.items.find((i) => i.ex === ex), to, { kit, ...o }), 0); };

test('Q: Which squat do I open with, and what is the other one? Two dumbbells at the sides; the goblet squat', () => {
  assert.ok(ids(day('l4a')).includes('db-squat'), 'on Tuesday, from the first one');
  assert.equal(backupOf('db-squat', kit, ids(day('l4a'))), 'goblet-squat');
  assert.deepEqual([EXERCISES['db-squat'].load, EXERCISES['db-squat'].muscles], ['each', EXERCISES['goblet-squat'].muscles]);
  const min = planMin(buildSteps(day('l4a'), { superset: true, kit }));
  assert.ok(min <= 35, `${min} minutes`);
});

test('Q: Does every lift in the plan have another one? Same muscles or their neighbour, gear I have, never a lift the day already has', () => {
  for (const [id, d] of Object.entries(DAYS)) for (const { ex } of d.items) {
    if (id === 'bonus' && ['dead-bug', 'reverse-crunch'].includes(ex)) continue; // each other's, and both are in it
    const to = backupOf(ex, kit, ids(day(id)));
    assert.ok(to, `${id} ${ex}`);
    assert.ok(!ids(day(id)).includes(to) && hasKit(EXERCISES[to], kit), `${id} ${ex} ${to}`);
  }
  for (const [ex, to] of Object.entries(BACKUP)) assert.ok(EXERCISES[ex] && EXERCISES[to], `${ex} ${to}`);
  for (const ex of Object.keys(EXERCISES)) assert.ok(BACKUP[ex], `${ex} has none`);
});

test('Q: What weight does the other one start at? My own if I have done it, else a careful guess that says so', () => {
  const pick = (o) => day('l4a', o).items.find((i) => i.ex === 'db-squat');
  assert.deepEqual([pick({}).weight, pick({}).guess], [15, true]);
  assert.equal(pick({ told: { 'split-squat': 20 } }).weight, 22.5, 'half as much again at the most, however strong they say they are');
  const it = (o) => swapItem(pick(o), 'goblet-squat', { kit, ...o });
  assert.deepEqual([it({}).weight, it({}).guess, it({}).sets, it({}).high], [25, true, 3, 12]);
  const mine = { lifts: { 'goblet-squat': { weight: 35, reps: 11, guess: false } } };
  assert.deepEqual([it(mine).weight, it(mine).reps, it(mine).guess], [35, 11, false]);
});

test('Q: I did the other one today. Whose numbers move? Only its own, and the pick is still there next week', () => {
  const lifts = { 'db-squat': { weight: 30, reps: 12, guess: false }, 'goblet-squat': { weight: 40, reps: 10, guess: false } };
  const w = swapped(day('l4a', { lifts }), 'db-squat', { lifts });
  assert.deepEqual(ids(w), ['goblet-squat', 'leg-curl', 'rdl', 'leg-extension', 'calf-raise']);
  const log = [1, 2, 3].map(() => ({ kind: 'work', ex: 'goblet-squat', reps: 12, weight: 40, rir: 2 }));
  const up = liftUpdates(w, nextForWorkout(w, log, kit), {});
  assert.deepEqual(Object.keys(up), ['goblet-squat']);
  assert.ok(ids(day('l4a', { lifts: { ...lifts, ...up } })).includes('db-squat'));
});

test('Q: Swapped halfway through the lift: the sets I did stay, the rest are the other one, in the same places', () => {
  const w = day('l4a');
  const steps = buildSteps(w, { superset: true, kit });
  const second = steps.findIndex((s) => s.ex === 'db-squat' && s.kind === 'work' && s.set === 2);
  const item = swapItem(w.items[0], 'goblet-squat', { kit });
  const out = swapSteps(steps, second, 'db-squat', item, kit);
  const shape = (l) => l.map((s) => [s.kind, s.set, s.of, s.pair, s.restSec]);
  assert.deepEqual(shape(out), shape(steps));
  assert.deepEqual(out.filter((s) => /squat/.test(s.ex) && s.kind === 'work').map((s) => [s.ex, s.set]), [['db-squat', 1], ['goblet-squat', 2], ['goblet-squat', 3]]);
  assert.deepEqual(swapDay(w, 'db-squat', item, 1).items.map((i) => [i.ex, i.sets]).slice(0, 2), [['db-squat', 1], ['goblet-squat', 2]]);
  const hips = day('l4b');
  const first = swapSteps(buildSteps(hips, { superset: true, kit }), 0, 'db-hip-thrust', swapItem(hips.items[0], 'glute-bridge', { kit }), kit);
  assert.ok(!first.some((s) => s.kind === 'warmup') && first.filter((s) => s.ex === 'glute-bridge').length === 4, 'nothing to warm up with');
});

test('Q: I say swap in the rest, and swap again. Does it say what to do, wait for me, and bring the first one back?', async () => {
  const w = { name: 'S', items: [day('l4b').items[3], { ...day('l4a').items[0], sets: 2 }] };
  const state = { w, was: {} };
  const g = gym({ workout: w, room: true, key: null });
  g.buddy.swap = () => { // what the page does (main.ts swapDo), without the page
    const s = g.session;
    if (s.phase !== 'rest') return 'Say swap in the rest.';
    const { ex, name } = s.next;
    const mine = state.w.items.find((i) => i.ex === ex);
    const to = state.was[ex]?.ex ?? backupOf(ex, kit, ids(state.w));
    const item = state.was[ex] ?? swapItem(mine, to, { kit });
    s.swapLift(swapSteps(s.steps, s.i + 1, ex, item, kit), g.now());
    state.was = { [to]: mine };
    state.w = madeUp(swapDay(state.w, ex, item, 0));
    return { from: name, next: s.next };
  };
  await g.wait(16);
  await g.say('coach ready');
  await g.wait(5);
  await g.say('coach swap');
  await g.wait(3);
  assert.match(g.last(), /Say swap in the rest/);
  for (let n = 0; n < 12 && g.session.next?.ex !== 'db-squat'; n += 1) { await g.wait(40); await g.say(g.session.phase === 'set' ? 'coach done' : 'coach ready'); await g.wait(2); }
  if (g.session.phase === 'set') { await g.wait(40); await g.say('coach done'); }
  await g.wait(12);
  assert.equal(g.session.next.ex, 'db-squat');
  await g.say('coach, swap');
  await g.wait(10);
  assert.equal(g.session.next.ex, 'goblet-squat');
  assert.match(g.last(), /^Goblet squat next.*25.*when you're set/s);
  await g.wait(200);
  assert.equal(g.session.phase, 'rest', 'it waits while I set the other one up');
  await g.say('coach, swap back');
  await g.wait(10);
  assert.deepEqual([g.session.next.ex, g.session.next.weight], ['db-squat', 15]);
});

test('the ways people ask for the other one, and what is no such ask', () => {
  for (const t of ['swap', 'swap it', 'swap this', 'swap to the goblet squat', 'switch lifts', 'the other one', 'do the other squat', 'something else', 'different lift', 'can we swap this please']) assert.equal(parseHeard(t)?.type, 'swap', t);
  for (const t of ['swap out the battery in my remote', 'skip this lift', 'the other day I did ten']) assert.notEqual(parseHeard(t)?.type, 'swap', t);
});

test('Q: One set of four, then I swap. Does that one set move my weight? No, up or down', () => {
  const lifts = { 'db-bench': { weight: 40, reps: 10, guess: false } };
  const w = day('u4a', { lifts });
  const bench = w.items.find((i) => i.ex === 'db-bench');
  for (const reps of [12, 6]) {
    const now = swapDay({ ...w, items: [{ ...bench, sets: 4 }] }, 'db-bench', swapItem(bench, 'floor-press', { kit, lifts }), 1);
    const [next] = nextForWorkout(now, [{ kind: 'work', ex: 'db-bench', reps, weight: 40, rir: 2 }], kit);
    assert.deepEqual([next.ex, next.weight], ['db-bench', 40], `${reps} reps`);
  }
});

test('Q: Out and back again: is the lift on my day once, with all its sets?', () => {
  const w = day('l4a');
  const mine = w.items.find((i) => i.ex === 'db-squat');
  const out = swapDay(w, 'db-squat', swapItem(mine, 'goblet-squat', { kit }), 1);
  const back = swapDay(out, 'goblet-squat', mine, 0);
  assert.deepEqual(ids(back), ids(w));
  assert.equal(back.items.find((i) => i.ex === 'db-squat').sets, mine.sets);
  const partly = swapDay(out, 'goblet-squat', mine, 1);
  assert.deepEqual(partly.items.filter((i) => /squat/.test(i.ex)).map((i) => [i.ex, i.sets]), [['goblet-squat', 1], ['db-squat', mine.sets - 1]]);
});

test('Q: I swapped, then told it my usual weights. Is my swap still there?', () => {
  const w = day('l4a');
  const { workout, swapped: s } = swapAgain(day('l4a', { told: { 'split-squat': 20 } }), { 'goblet-squat': w.items[0] }, { kit, told: { 'split-squat': 20 } });
  assert.equal(workout.items[0].ex, 'goblet-squat');
  assert.equal(s['goblet-squat'].weight, 22.5, 'and the pick waits with the new weight');
});

test('Q: "Another one" in a rest: did I lose my lift? No, only words for the other lift swap it', () => {
  for (const t of ['another one', 'give me another one', 'one more']) assert.notEqual(parseHeard(t)?.type, 'swap', t);
  for (const t of ['another lift', 'the other one', 'do the other squat', 'swap']) assert.equal(parseHeard(t)?.type, 'swap', t);
});

test('Q: My back hurts today. Can a swap bring in a lift that bends it? Not after the page reloads either', () => {
  const at = 1e12;
  const box = new Map();
  const storage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: (k) => box.delete(k) };
  saveHurt(storage, at, { back: 'move' });
  const curl = day('l4a').items.find((i) => i.ex === 'leg-curl');
  assert.equal(fitLift(storage, swapItem(curl, 'sl-rdl', { kit }), kit, at + 60000), null);
  assert.equal(fitLift(storage, swapItem(curl, 'calf-raise', { kit }), kit, at + 60000).ex, 'calf-raise');
});

test('Q: I say "swap this lift" without "coach". Does it swap it, and never drop it?', async () => {
  for (const line of ['swap', 'swap this lift', 'can we swap this lift', 'swap that one', 'something else instead', 'give me another lift', 'skip this lift']) {
    const g = gym({ workout: { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'curl', sets: 2, low: 10, high: 15, reps: 12, weight: 8 }] }, room: true, key: null });
    let asked = 0;
    g.buddy.swap = () => { asked += 1; return null; };
    await g.wait(22);
    await g.say('ready');
    await g.wait(60);
    await g.say('done');
    await g.wait(20);
    await g.say(line);
    await g.wait(5);
    const drops = line.startsWith('skip');
    assert.deepEqual([asked, /Dropping/.test(g.last())], [drops ? 0 : 1, drops], `${line}: ${g.last()}`);
  }
});

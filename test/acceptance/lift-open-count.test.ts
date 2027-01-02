/**
 * "I stopped at five, didn't answer, and it says I did ten." A set that ends too soon asks how many it was. Nobody answers: it is kept
 * as a question ("10?") everywhere, to be put right in the rest or at the end, and it never counts as a full set. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { didText } from '../../src/strength/live-ui.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { summarize, sessionLifts } from '../../src/strength/summary.ts';
import { summaryView } from '../../src/strength/render.ts';
import { nextTime, nextForWorkout, liftUpdates } from '../../src/strength/progression.ts';
import { againstLast, lastTime } from '../../src/strength/last-time.ts';
import { climbView } from '../../src/strength/finish/climb.ts';
import { repsAt } from '../../src/strength/next-load.ts';
import { earned } from '../../src/strength/limits.ts';
import { mayGoUp } from '../../src/strength/buddy-plan.ts';
import { pendingFrom, saveSet } from '../../src/strength/watch-save.ts';
import { StrengthStore } from '../../src/strength/store.ts';
import { liftDetail } from '../../src/strength/lift-rows.ts';
import { resolveDay } from '../../src/strength/program.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const known = resolveDay('u4a', { kit, told: { 'db-bench': 35, row: 40 } });
/** The first working set, over after this many seconds, and "done". */
async function done(sec, workout = known) {
  const g = gym({ workout, warmup: true, key: null });
  await g.wait(14);
  for (let k = 0; k < 40; k += 1) {
    if (g.session.phase === 'set') {
      const work = g.session.step.kind === 'work';
      await g.wait(work ? sec : 50);
      await g.say('done');
      if (work) return g;
    } else { await g.say('ready'); await g.wait(4); }
  }
  throw new Error('no such set');
}
const last = (g) => g.session.log.at(-1);

test('Q: I did the whole set. Does it leave me alone?', async () => {
  const g = await done(50);
  await g.wait(30);
  assert.equal(last(g).unsure, undefined);
  assert.equal(didText(last(g)).includes('?'), false);
  assert.ok(!g.spoken.some((s) => /get them all/.test(s.text)));
});

test('Q: I stopped early and said nothing. Is it kept as ten?', async () => {
  const g = await done(4);
  const { reps } = last(g);
  await g.wait(45);
  assert.equal(g.session.phase, 'rest');
  assert.equal(g.buddy.view().ask, null, 'the big question has given the rest back');
  assert.match(didText(last(g)), new RegExp(`^${reps}\\? reps`), 'and the line under it still asks');
  assert.ok(g.log.workouts[0].sets.at(-1).unsure ?? last(g).unsure);
});

test('Q: Can I still answer near the end of the rest, by voice?', async () => {
  for (const [say, reps] of [[['yes'], null], [['I got six'], 6], [['no', 'six'], 6]] as const) {
    const g = await done(4);
    const plan = last(g).reps;
    await g.wait(45);
    for (const words of say) { await g.say(words); await g.wait(5); }
    assert.equal(last(g).reps, reps ?? plan, say.join());
    assert.equal(last(g).unsure, undefined, say.join());
  }
});

test('Q: I only said how many I had left. Did that make it ten?', async () => {
  const g = await done(4);
  await g.wait(45);
  await g.say('two left');
  await g.wait(5);
  assert.deepEqual([last(g).rir, last(g).unsure], [2, true], 'they stopped with two left, and nobody knows at how many');
});

test('Q: And if I press "10? reps" after that? The question is back, big, with its answers', async () => {
  const g = await done(4);
  await g.wait(45);
  await g.say('two left');
  await g.wait(5);
  assert.ok(g.buddy.askAgain());
  await g.wait(21);
  assert.equal(g.buddy.view().ask, null, 'left alone, it gives the rest back');
  assert.ok(g.buddy.askAgain());
  assert.deepEqual(g.buddy.view().ask.buttons.map(([id]) => id), ['yes', 'no']);
  assert.ok(g.buddy.tapped('no'));
  await g.wait(3);
  assert.equal(g.buddy.view().ask.id, 'count');
  assert.ok(g.buddy.tapped('n7'));
  await g.wait(2);
  assert.deepEqual([last(g).reps, last(g).unsure, g.buddy.view().ask?.id], [7, undefined, undefined]);
  assert.equal(g.buddy.askAgain(), false);
});

test('Q: I was quick before and said yes. Does silence now count as yes?', async () => {
  const g = await done(5);
  await g.wait(9);
  assert.equal(last(g).unsure, true);
  await g.say('yes');
  assert.equal(last(g).unsure, undefined);
  for (let k = 0; k < 20 && g.session.phase !== 'set'; k += 1) { await g.say('ready'); await g.wait(6); }
  await g.wait(5);
  await g.say('done');
  await g.wait(45);
  assert.equal(last(g).unsure, true);
});

test('Q: And by a tap on the line?', async () => {
  const g = await done(4);
  await g.wait(45);
  g.session.adjust({ reps: 7 });
  assert.deepEqual([last(g).reps, last(g).unsure], [7, undefined]);
});

test('Q: The next set began and I never answered. What is it kept as?', async () => {
  const g = await done(4);
  const row = last(g);
  for (let k = 0; k < 6 && g.session.phase !== 'set'; k += 1) { await g.say('ready'); await g.wait(6); }
  assert.equal(g.session.phase, 'set');
  assert.equal(row.unsure, true);
  await g.wait(50);
  await g.say('yes');
  assert.equal(row.unsure, true, 'a yes much later is about something else');
});

const ITEM = { ex: 'db-bench', sets: 3, low: 8, high: 10, reps: 10, weight: 20, rir: [2, 3] };
const set = (n, reps, more = {}) => ({ kind: 'work', ex: 'db-bench', name: 'Bench', load: 'each', set: n, of: 3, reps, weight: 20, rir: null, t: n * 100000, ...more });
const full = [set(1, 10), set(2, 10), set(3, 10)], open = [set(1, 10, { unsure: true }), set(2, 10), set(3, 10)];

test('Q: Does the weight go up on a set nobody spoke for?', () => {
  assert.equal(nextTime(ITEM, full, kit).action, 'up');
  const n = nextTime(ITEM, open, kit);
  assert.deepEqual([n.action, n.weight, n.reps, n.why], ['hold', 20, 10, 'unsure']);
  const row = set(1, 12, { unsure: true, rir: 4 }), session = { steps: [{ ...ITEM, kind: 'work', guess: true }], i: -1, log: [row] };
  assert.equal(repsAt(row, 25), null);
  assert.equal(earned(row, 22.5, 8, kit), false);
  assert.equal(mayGoUp(madeUp(session), row, kit, new Set()).to, null);
});

test('Q: The coach guessed I did one, and I only said "two left". Is my next set lighter now? Not until I say how many', async () => {
  const g = await done(4), was = g.session.next.weight;
  Object.assign(last(g), { reps: 1, byCount: true });
  await g.wait(45);
  await g.say('two left');
  await g.wait(5);
  assert.equal(g.session.next.weight, was);
  await g.say('I got one');
  await g.wait(5);
  assert.ok(g.session.next.weight < was, 'said so: now it is');
});

test('Q: Does it count as a best, a record, or something to beat?', () => {
  const day = (at, log) => ({ at, dayId: 'u4a', items: [ITEM], log });
  assert.equal(lastTime([day(1, full)], { ex: 'db-bench', set: 1 }, { before: 9 }).reps, 10);
  assert.equal(lastTime([day(1, open)], { ex: 'db-bench', set: 1 }, { before: 9 }), null);
  assert.equal(againstLast([day(1, [set(1, 8), set(2, 8), set(3, 8)])], [set(1, 10, { unsure: true })], { at: 9, dayId: 'u4a', items: [ITEM] }).length, 0);
  const one = climbView([day(1, [set(1, 8)]), day(9e8, [set(1, 8), set(2, 30, { unsure: true })])]);
  assert.equal(one.points.at(-1).more, 0);
});

test('Q: What does the end of the workout show?', () => {
  const sum = summarize({ name: 'Easy', items: [ITEM] }, open, kit, { startedAt: 0, endedAt: 6e5, setsPlanned: 3 });
  assert.equal(summaryView(sum).lifts[0].reps, '10?, 10, 10');
  assert.match(sum.lifts[0].sets, /10\?, 10, 10/);
});

/** A finished workout, as main.ts end() keeps it. */
function finished() {
  const data = new Map();
  const store = new StrengthStore({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) });
  const workout = { name: 'Easy', items: [ITEM] }, log = structuredClone(open), session = { startedAt: 5, endedAt: 6e5, log };
  const before = { ...store.lifts }, sum = summarize(workout, log, store.kit, { startedAt: 5, endedAt: 6e5, setsPlanned: 3 });
  const next = liftUpdates(workout, nextForWorkout(workout, log, store.kit), {});
  store.addSession({ at: 5, name: 'Easy', reps: sum.reps, setsPlanned: 3, lifts: sessionLifts(sum) }, next, liftDetail(workout, next, madeUp(session)));
  return { store, p: pendingFrom({ session, workout, sum, before, after: store.lifts, kit: store.kit }) };
}

test('Q: I put it right at the end, with one tap. Does everything follow?', () => {
  const all = finished();
  assert.equal(all.store.lifts['db-bench'].weight, 20);
  const done = saveSet(all.store, all.p, 0, 10);
  assert.equal(all.store.lifts['db-bench'].weight > 20, true, 'all ten after all: the next weight is earned');
  assert.equal(done.lift.log[0].unsure, undefined);
  const less = finished();
  saveSet(less.store, less.p, 0, 6);
  assert.equal(less.store.lifts['db-bench'].weight, 20);
  assert.equal(less.store.sessions[0].reps, 26);
  assert.equal(saveSet(less.store, less.p, 0, 7).sum.reps, 27, 'and again, from what it is now');
});

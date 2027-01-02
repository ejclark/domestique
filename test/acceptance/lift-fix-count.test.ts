/**
 * "It wrote down sixteen, and I did thirteen." A count that went in wrong can be put right once the workout is over, any set's, by voice and by tap, and next time's
 * weight follows the right number. A remark about the weights, the rests or how hard it was never changes one. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { fixIn, near, whichIn } from '../../src/strength/fix-set.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { summarize, sessionLifts } from '../../src/strength/summary.ts';
import { nextForWorkout, liftUpdates } from '../../src/strength/progression.ts';
import { pendingFrom, saveSet } from '../../src/strength/watch-save.ts';
import { liftDetail } from '../../src/strength/lift-rows.ts';
import { EXERCISES } from '../../src/strength/library.ts';

const row = (ex, set, reps, weight = 20) => ({ kind: 'work', ex, name: EXERCISES[ex].name, load: EXERCISES[ex].load, set, of: 2, reps, weight, rir: null, t: 1000 * set });
const LOG = [{ ...row('goblet-squat', 1, 8), kind: 'warmup' }, row('goblet-squat', 1, 10), row('goblet-squat', 2, 10), row('sl-rdl', 1, 16), row('row', 1, 10), row('row', 2, 9), row('hammer-curl', 1, 12), row('curl', 1, 11)];
const at = (text, log = LOG) => { const f = fixIn(text, log); return f && 'i' in f ? [log[f.i].ex, log[f.i].set, f.reps] : f; };

test('Q: I say which set and how many it was. Does it know which one I mean?', () => {
  for (const [text, want] of [
    ['the second set of rows was eight', ['row', 2, 8]], ['set two of the squats was thirteen', ['goblet-squat', 2, 13]], ['no, the first set of goblet squats was twelve', ['goblet-squat', 1, 12]],
    ['the single leg RDL was 13', ['sl-rdl', 1, 13]], ['the single-leg romanian deadlift was 13 reps', ['sl-rdl', 1, 13]], ['I did thirteen on the single leg RDL', ['sl-rdl', 1, 13]],
    ['it was 13 not 16', ['sl-rdl', 1, 13]], ['my rdl was thirteen, not sixteen', ['sl-rdl', 1, 13]], ['last set was nine', ['curl', 1, 9]], ['hammer curls was ten', ['hammer-curl', 1, 10]], ['curls was ten', ['curl', 1, 10]],
  ] as const) assert.deepEqual(at(text), want, text);
});

test('Q: I leave out which set, or the number. Does it ask, and change nothing?', () => {
  assert.deepEqual(at('the rows were eight'), { ex: 'row', reps: 8 });
  for (const text of ['one of the counts is wrong', 'the count is wrong', 'set two was seven', 'the third set of rows was eight']) assert.deepEqual(at(text), { how: true }, text);
  const rows = [{ i: 4, set: 1 }, { i: 5, set: 2 }];
  for (const [text, i] of [['the second', 5], ['set two', 5], ['two', 5], ['the last one', 5], ['the first one', 4], ['both', null], ['the fifth', null]] as const) assert.equal(whichIn(text, rows), i, text);
});

test('Q: I talk about the workout. Is a count ever changed by that?', () => {
  for (const text of [
    'eight', 'I got eight', 'the squats were a nine', 'squats were hard', 'the rests are too long', 'make the squats 20 pounds', 'the squats need more weight', 'next time two sets of rows', 'the second set of rows was too heavy',
    'my wife did eight rows', 'rows were eight out of ten', 'it was an eight', 'why was the second set of rows eight', 'I want three sets of squats', 'the curls hurt at ten', 'the second set of rows was 45 pounds', 'set two of rows was ninety',
    'could have done six more on the rows', 'no', 'done', 'nothing', 'seven',
  ]) assert.equal(at(text), null, text);
});

/** A finished workout, as main.ts end() keeps it: two lifts, one of them with a count that went in wrong. */
function kept() {
  const store = new StrengthStore(memoryStorage() as never);
  const items = [{ ex: 'curl', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 40 }], workout = { name: 'Day T', items };
  const log = [row('curl', 1, 12), row('curl', 2, 16), row('row', 1, 10, 40), row('row', 2, 9, 40)], session = { startedAt: 5, endedAt: 6e5, log }, before = { ...store.lifts };
  const sum = summarize(workout, log, store.kit, { startedAt: 5, endedAt: 6e5, setsPlanned: 4 }), next = liftUpdates(workout, nextForWorkout(workout, log, store.kit), {});
  store.addSession({ at: 5, name: 'Day T', reps: sum.reps, setsPlanned: 4, lifts: sessionLifts(sum) }, next, liftDetail(workout, next, session as never));
  return { store, p: pendingFrom({ session, workout, sum, before, after: store.lifts }) };
}

test('Q: A set that was sure of its number was still wrong. Does next time follow the right one, and the other lift stay as it was?', () => {
  const { store, p } = kept(), rows = JSON.stringify(store.lifts.row);
  const up = store.lifts.curl.weight;
  assert.ok(up > 20 || store.lifts.curl.last === 'again', 'sixteen earned a step');
  const done = saveSet(store, p, 1, 9);
  assert.equal(store.lifts.curl.weight, 20, 'nine did not');
  assert.notEqual(store.lifts.curl.last, 'up');
  assert.equal(JSON.stringify(store.lifts.row), rows);
  assert.deepEqual(done.lift.log.map((r) => r.reps), [12, 9, 10, 9]);
  assert.equal(done.lift.log[1].toldReps, true, 'and a watch asked later leaves it alone');
  assert.equal(store.sessions[0].reps, 40);
  saveSet(store, p, 1, 16);
  assert.equal(store.lifts.curl.weight, up, 'put back, it is as it was');
});

/** The last page of a workout, as the coach has it. */
async function page(log = structuredClone(LOG).slice(1)) {
  const g = gym({ key: null }), fixed = [], looked = [];
  g.b.mode = 'wrap';
  g.b.finished('', {
    rate: (n) => (fixed.push(['hard', n]), { kept: true }), rated: () => false, open: () => null, log: () => log, look: (ex) => looked.push(ex),
    fix: (i, reps) => { log[i].reps = reps; fixed.push([i, reps]); return { next: reps < 12 ? null : 25 }; },
  }, () => 'See you Thursday.');
  await g.wait(12);
  return { g, log, fixed, looked };
}

test('Q: By voice on the last page: does it say back what it kept, and what that does to next time?', async () => {
  const { g, fixed } = await page(), t = g.now();
  await g.say('the second set of rows was eight');
  await g.wait(5);
  assert.deepEqual(fixed, [[4, 8]]);
  assert.match(g.since(t).join(' '), /Row, set 2: 8 reps\./);
  await g.say('the single leg RDL was thirteen');
  await g.wait(6);
  assert.match(g.since(t).join(' '), /set 1: 13 reps\. Next time 25 pounds\./);
  await g.say('go back');
  await g.wait(5);
  assert.deepEqual(fixed.at(-1), [2, 16], 'misheard once more: taken back');
  await g.say('seven');
  await g.wait(4);
  assert.deepEqual(fixed.at(-1), ['hard', 7], 'and a bare number still says how hard it was');
});

test('Q: I don\'t say which set. Is it asked, and my short answer taken?', async () => {
  const { g, fixed, looked } = await page();
  await g.say('the rows were eight');
  await g.wait(3);
  assert.ok(g.spoken.some((s) => s.text === 'Which set?'), g.all());
  assert.deepEqual([looked, fixed], [['row'], []]);
  await g.say('the first one');
  await g.wait(4);
  assert.deepEqual(fixed, [[3, 8]]);
});

test('Q: Which numbers can I press? The near ones first, and never none', () => {
  assert.deepEqual(near(16), [13, 14, 15, 17, 18]);
  assert.deepEqual(near(1), [2, 3]);
});

/** What there is to beat today, from the saved workouts (last-time.ts): like with like, or nothing. Every number is made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { againstLast, beats, lastFor, lastLine, lastTime, toBeat } from '../../src/strength/last-time.ts';
import { beatLine, countLine, restLine } from '../../src/strength/buddy-words.ts';
import { gym } from './buddy-gym.ts';

const DAY = 86400000;
const set = (n, weight, reps, o = {}) => ({ kind: 'work', ex: 'db-bench', set: n, weight, reps, ...o });
const row = (at, log, o = {}) => ({ id: at, at: at * DAY, dayId: 'u4a', items: [{ ex: 'db-bench' }], log, ...o });
const AT = { ex: 'db-bench', set: 1 };

test('Q: "What did I do last time?" The newest day that had the lift, the same set of it, warm-ups aside', () => {
  const rows = [row(1, [set(1, 15, 12)]), row(3, [set(1, 10, 10, { kind: 'warmup' }), set(1, 20, 10), set(2, 20, 9)]), row(5, [set(1, 60, 8, { ex: 'rdl' })])];
  assert.deepEqual(lastTime(rows, AT), { weight: 20, reps: 10, at: 3 * DAY });
  assert.equal(lastTime(rows, { ...AT, set: 2 }).reps, 9);
  assert.equal(lastTime(rows, { ...AT, set: 3 }), null, 'there was no third');
  assert.equal(lastTime(rows, { ...AT, ex: 'curl' }), null, 'a first time');
  assert.equal(lastTime(rows, AT, { before: 3 * DAY }).weight, 15);
  assert.equal(lastTime(undefined, AT), null);
  assert.equal(lastTime([row(1, undefined), row(2, [set(1, 20, 0)])], AT), null, 'marked done by hand, or none done');
  assert.equal(lastTime([row(1, [set(1, 20, 10)], { discarded: true })], AT), null);
});

test('Q: "That was my easy day!" Light is held against light, and a slow way down against a slow one', () => {
  const real = row(1, [set(1, 20, 10)]);
  const easy = row(2, [set(1, 10, 12)], { dayId: 'easy' });
  const light = row(3, [set(1, 10, 12)], { items: [{ ex: 'db-bench', light: true }] });
  assert.equal(lastTime([real, easy, light], AT).weight, 20);
  assert.equal(lastTime([easy], AT), null, 'nothing, rather than unlike with like');
  const step = { kind: 'work', ...AT, weight: 10, reps: 12 };
  assert.equal(lastFor([real, easy], step, { dayId: 'easy' }).weight, 10);
  assert.equal(lastFor([real], step, { easy: true }), null, 'they asked to go easy today');
  assert.equal(lastFor([real], { ...step, kind: 'warmup' }), null);
  assert.equal(lastFor([real], { ...step, tempo: true }), null);
  const counted = row(4, [set(1, 20, 10, { by: 'count' })]);
  assert.deepEqual(['count', 'own', null].map((by) => Boolean(lastFor([counted], step, { by }))), [true, false, true], 'their own pace gives more reps: another set');
});

test('Q: "Did I beat it?" More weight for a fair set, or more reps with the same', () => {
  const last = { weight: 20, reps: 10 };
  assert.deepEqual([[20, 11], [20, 10], [25, 8], [25, 5], [25, 4], [15, 20]].map(([weight, reps]) => beats({ weight, reps }, last)), [{ by: 'reps', more: 1 }, null, { by: 'weight', more: 5 }, { by: 'weight', more: 5 }, null, null]);
  assert.equal(beats({ weight: 20, reps: 10 }, null), null);
});

test('Q: "What is that notch?" Only what this set can pass, at this weight', () => {
  const last = { weight: 20, reps: 10 };
  const can = (o) => Boolean(toBeat({ weight: 20, reps: 11, ...o }, last));
  assert.deepEqual([can({}), can({ reps: 10 }), can({ reps: 10, open: true }), can({ reps: 8, open: true }), can({ weight: 25 })], [true, false, true, false, false]);
  assert.equal(toBeat({ weight: 20, reps: 11 }, null), null);
});

test('the quiet line in a rest, and none for a first time or lighter on purpose', () => {
  const line = (step, last) => lastLine({ load: 'each', weight: 20, ...step }, last);
  assert.equal(line({}, { weight: 20, reps: 10 }), 'last time 20 lb × 10');
  assert.equal(line({ weight: 25 }, { weight: 20, reps: 10 }), 'last time 20 lb × 10');
  assert.equal(line({ weight: 15 }, { weight: 20, reps: 10 }), '');
  assert.equal(line({}, null), '');
  assert.equal(line({ load: 'body', weight: 0 }, { weight: 0, reps: 12 }), 'last time 12 reps');
  assert.equal(line({ load: 'band', weight: 1 }, { weight: 1, reps: 12 }), 'last time medium band × 12');
});

test('for the end of a workout: each lift with a last time, its best set first', () => {
  const rows = [row(1, [set(1, 20, 10), set(2, 20, 8)])];
  const log = [set(1, 20, 10), set(2, 20, 10), set(1, 8, 12, { ex: 'curl' })];
  assert.deepEqual(againstLast(rows, log, { at: 2 * DAY, dayId: 'u4a', items: [{ ex: 'db-bench' }] }), [{ ex: 'db-bench', set: 2, did: { weight: 20, reps: 10 }, last: { weight: 20, reps: 8, at: DAY }, beat: { by: 'reps', more: 2 } }]);
});

/* ---------- the coach ---------- */

test('its words: one short dry line', () => {
  const each = { load: 'each' };
  assert.deepEqual(([[{ by: 'reps', more: 1 }, each], [{ by: 'reps', more: 12 }, each], [{ by: 'weight', more: 5 }, each], [{ by: 'weight', more: 2.5 }, each], [{ by: 'weight', more: 1 }, { load: 'band' }]] as Parameters<typeof beatLine>[]).map((a) => beatLine(...a)),
    ['One more than last time.', '12 more than last time.', 'Five pounds up on last time.', '2.5 pounds up on last time.', 'A heavier band than last time.']);
  assert.equal(countLine({ reps: 11, rir: null, next: null, beat: 'One more than last time.' }), 'One more than last time.');
  assert.match(restLine({ sec: 90, next: { ex: 'db-bench', load: 'each', weight: 20, reps: 10 }, kit: {}, move: false, gate: false, changed: false, beat: 'One more than last time.' }), /^One more than last time\.$/);
});

const workout = { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] };
const LINE = /more than last time/;
/** A set of ten that ends with these words. counted: how far the page's count got, null for none. */
async function after(words, { counted = null, last = { weight: 20, reps: 9 }, sets = 1 }: { counted?: any; last?: any; sets?: number } = {}) {
  const g = gym({ workout, key: null });
  g.b.lastTime = () => last;
  if (counted !== null) g.session.reached = () => counted;
  await g.say('ready');
  for (let n = 0; n < sets; n += 1) {
    g.session.by = counted === null ? 'own' : 'count';
    await g.wait(45);
    await g.say(words);
    await g.wait(20);
    if (n < sets - 1) { await g.wait(90); }
  }
  return g.spoken.filter((s) => LINE.test(s.text)).length;
}

test('Q: "Does it notice?" Once a lift, when the reps are known: told, or counted to the end', async () => {
  assert.equal(await after('done, I got eleven'), 1);
  assert.equal(await after('done', { counted: 10 }), 1);
  assert.equal(await after('done', { counted: 10, sets: 2 }), 1, 'once a lift');
});

test('Q: "Would it make that up?" Not where nobody counted, the count was short, it was no better, or a first time', async () => {
  assert.equal(await after('done'), 0);
  assert.equal(await after('done', { counted: 9 }), 0);
  assert.equal(await after('done', { counted: 10, last: { weight: 20, reps: 10 } }), 0);
  assert.equal(await after('done', { counted: 10, last: null }), 0);
});

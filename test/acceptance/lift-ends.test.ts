/**
 * The end of a set (Eric's workout, Jan 1): the word that ends it was gone when he needed it, and nothing let him go on past the number.
 * Each is the lifter's question, with made-up lifts and numbers.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { countedGym } from '../strength/counted-gym.ts';
import { RepCount, getInSec, repSec, switchSec } from '../../src/strength/count.ts';
import { waysOut, wayIn } from '../../src/strength/ends.ts';

const STEP = { ex: 'curl', kind: 'work', load: 'each', reps: 10, set: 1, of: 3, rir: [1, 2] as [number, number], weight: 15 };
const ROW = { ...STEP, ex: 'row', side: true, load: 'one' };
/** The ways out that stand there, so many seconds after the last planned rep. */
const after = (step, sec: number) => {
  const c = new RepCount(step, { now: 0 }), sides = step.side ? 2 : 1, last = getInSec(step.ex) + sides * step.reps * repSec(step.ex) + (sides - 1) * switchSec(step.ex);
  return waysOut(c.view((last + sec) * 1000), step);
};

test('Q: The reps are done. Is the word that ends the set there at once, and does it stay until I use it?', () => {
  const sets = { 'a set of the plan': STEP, 'one side at a time': ROW, 'a set that finds the weight': { ...STEP, assume: true, guess: true }, 'the open last one': { ...STEP, open: true }, 'a warm-up': { ...STEP, kind: 'warmup' }, 'a press': { ...STEP, ex: 'db-bench' } };
  for (const [name, step] of Object.entries(sets)) for (const sec of [0.1, 1, 5, 20, 120]) assert.ok(after(step, sec).includes('done'), `${name}, ${sec} s after its last rep`);
  for (const step of Object.values(sets)) assert.deepEqual(after(step, -repSec(step.ex)), [], 'and nothing to read while the reps still come');
});

test('Q: I have more in me. Does the screen say that I may, in every set that counts?', () => {
  assert.deepEqual([after(STEP, 1), after(ROW, 1), after({ ...STEP, kind: 'warmup' }, 1)], [['done', 'on'], ['done', 'on'], ['done']]);
});

test('Q: However I say it, does it know that I want to go on, and is nothing else taken for it?', () => {
  for (const t of ['keep going', "I'll keep going", 'still going', 'one more', 'more', 'a few more', 'two more reps', 'not done yet'.replace(' yet', ''), 'carry on', "I've got more in me".replace("I've got", 'i got')]) assert.equal(wayIn(t, ['done', 'on']), 'on', t);
  for (const t of ['done', 'ten', 'one', 'keep going until the kettle boils', 'no', 'stop', 'pause', 'she is still going on about it', '']) assert.equal(wayIn(t, ['done', 'on']), null, t);
  assert.equal(wayIn('keep going', []), null, 'in the middle of a set it means what it always has');
  assert.equal(wayIn('no', ['done', 'on'], true), 'on', '"Rest now?" "No."');
});

const said = (g) => g.spoken.map((l) => l.text).join(' ');
test('Q: I said "keep going" and did three more. Does the count go on with me, and is thirteen what is kept?', async () => {
  const g = countedGym({ workout: { name: 'S', items: [{ ex: 'curl', sets: 3, low: 8, high: 12, reps: 10, weight: 15 }] } });
  await g.say('ready');
  await g.wait(getInSec('curl') + 10 * repSec('curl') + 2);
  assert.equal(g.count().view(g.now()).state, 'finished');
  await g.say('keep going');
  assert.equal(g.count().view(g.now()).state, 'follow');
  await g.wait(3 * repSec('curl'));
  assert.ok(g.count().view(g.now()).n >= 13);
  await g.wait(5);
  await g.say('done');
  const [row] = g.session.log;
  assert.equal(g.session.phase, 'rest');
  assert.ok(row.reps >= 12 && row.reps <= 14 && row.byCount && !row.open, `kept as ${row.reps}, by the count`);
  await g.wait(25);
  assert.match(said(g), /How many did you get\?/, 'the count can’t see: it asks');
  await g.say('thirteen');
  assert.deepEqual([row.reps, row.toldReps], [13, true]);
});

test('Q: My phone lies behind my head on the bench. Do I hear that I may go on, once, and not while I lift or wait for my first rep?', async () => {
  const g = countedGym({ workout: { name: 'S', items: [{ ex: 'curl', sets: 3, low: 8, high: 12, reps: 10, weight: 15 }] } });
  await g.say('ready');
  const heard = () => g.spoken.filter((l) => /keep going/.test(l.text)).length, set = getInSec('curl') + 10 * repSec('curl') + 2;
  await g.wait(set);
  assert.equal(heard(), 0, 'not before or in the set');
  await g.say('done');
  await g.wait(45);
  assert.equal(heard(), 1, 'in the rest after it');
  await g.say('ready');
  await g.wait(set);
  await g.say('done');
  await g.wait(40);
  assert.deepEqual([heard(), g.session.log.length], [1, 2], 'and never again');
});

test('Q: My right arm had two more in it. Do I get them, and does the left arm get as many?', () => {
  const c = new RepCount(ROW, { now: 0 }), r = repSec('row') * 1000, first = (getInSec('row') * 1000) + 10 * r;
  assert.deepEqual(waysOut(c.view(first + 1000), ROW), ['on'], 'while I change hands');
  assert.equal(c.keepOn(first + 1000), true);
  assert.deepEqual([c.view(first + 1000).side, c.view(first + 1000).n], [1, 10], 'back to the first arm, from ten');
  const then = first + 1000 + 2 * r + 1200;
  assert.deepEqual([c.view(then).n, waysOut(c.view(then), ROW)], [12, ['side']]);
  assert.equal(c.otherSide(then), true);
  const at = then + switchSec('row') * 1000 + 12 * r + 10;
  assert.deepEqual([c.view(at).side, c.view(at).of, c.view(at).state, c.sofar(at + 7000)], [2, 12, 'finished', 12]);
});

test('Q: I didn’t say anything and just put them down. Is that still the plan’s ten?', () => {
  const c = new RepCount(STEP, { now: 0 });
  assert.equal(c.sofar(600_000), null, 'nobody went on, so no count is made up');
});

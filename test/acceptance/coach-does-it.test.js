/**
 * What the lifter says about the weight, the reps, "done" and "ready" happens the first time, and the coach never answers as if it had when it hadn't
 * (Dec 30, the first real workout by voice). Every sentence here is made up; only their shapes are from life.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym, says } from '../strength/buddy-gym.js';
import { wantsIn } from '../../src/strength/wants.js';

const BENCH = { name: 'Day T', items: [{ ex: 'db-bench', sets: 3, low: 6, high: 10, reps: 10, weight: 20, guess: true }, { ex: 'row', sets: 2, low: 8, high: 12, reps: 11, weight: 20, guess: true }] };
const quiet = (o = {}) => gym({ key: null, workout: BENCH, ...o });
const weightOf = (g, ex) => g.session.steps.find((s, k) => k > g.session.i - (g.session.phase === 'rest' ? 0 : 1) && s.ex === ex && s.kind === 'work').weight;
/** Through the first set and into its rest. */
const rested = async (g) => { await g.wait(15); await g.say('ready'); await g.wait(45); await g.say('done'); await g.wait(8); };

test('a weight in the middle of a sentence is a weight, and only one they ask for', () => {
  const lb = (t) => { const w = wantsIn(t); return w?.type === 'weight' ? w.weight : w?.type ?? null; };
  for (const [t, n] of [
    ['for this lift I am going to want 40 pounds on each side', 40], ['it is showing 15 pounds but I need 35 lbs in each hand', 35], ['could you please switch the weight to 25s', 25],
    ['okay not 20 I need 30 pounds', 30], ['that should say forty pounds each hand', 40], ['set me up with 17.5 pounds on the rows', 17.5], ['change the weight to 50 please thank you coach', 50],
  ]) assert.equal(lb(t), n, t);
  for (const t of ['I want to lose 10 pounds', 'he needs 45 pounds', 'I need 45 minutes', 'I do not want 45 pounds', 'my friend wants 60 pounds on there', 'we need 20 pounds of dog food', 'I never lift 50 pounds', 'last week I was going to use 40 pounds', 'I wish I was in my 30s', 'I got 8 reps', 'I need 30 seconds', 'I would walk 500 miles', 'these plates look like they are on backwards']) assert.equal(lb(t), null, t);
  for (const t of ['those are the wrong weights', 'why can you not change the weight when I ask', 'the weight is not right']) assert.equal(lb(t), 'which', t);
  for (const t of ['the weights are tilted the wrong way in the picture', 'wrong weight again but it does not matter'.replace('does not', "doesn't")]) assert.equal(lb(t), null, t);
  assert.equal(wantsIn(''), null);
  assert.equal(wantsIn(`I need 40 pounds ${'and the garden is lovely '.repeat(7)}`), null, 'a long story is a story');
  assert.deepEqual(wantsIn('give me the 0 pounds each hand'), null);
  assert.deepEqual(wantsIn('I need 45 pounds each hand for the bench I think'), { type: 'weight', weight: 45, lift: 'bench' });
  assert.deepEqual(wantsIn('set the weight at 40 for this'), { type: 'weight', weight: 40 });
  assert.equal(wantsIn('they never got the 12 reps right'), null);
  assert.deepEqual(wantsIn('the reps are not right on this'), { type: 'which', what: 'reps' });
  assert.deepEqual(wantsIn('from here on I want to do 8 reps'), { type: 'aim', reps: 8 });
});

test('the weight said in two breaths changes, before the first set, and comes back with its number', async () => {
  const g = quiet();
  await g.wait(20);
  await g.say('on this one I am going to want', { settle: 0.3 });
  await g.say('40 pounds on each side');
  await g.wait(4);
  assert.equal(weightOf(g, 'db-bench'), 40);
  assert.match(g.last(), /40 pounds each hand/);
});

test('in a rest and in the middle of a set too', async () => {
  const g = quiet();
  await rested(g);
  await g.say('could you change the weight to', { settle: 0.2 });
  await g.say('30s');
  await g.wait(4);
  assert.equal(weightOf(g, 'db-bench'), 30);
  assert.match(g.all(), /30 pounds each hand/);
  const h = quiet();
  await h.wait(15); await h.say('ready'); await h.wait(12);
  await h.say('it says 20 but I need 35 pounds');
  await h.wait(4);
  assert.equal(weightOf(h, 'db-bench'), 35);
  assert.match(h.all(), /35 pounds each hand/);
});

test('no number: it says how it stands and asks, and then a bare number is enough', async () => {
  const g = quiet();
  await g.wait(20);
  await g.say('you have got the wrong weight on there');
  await g.wait(6);
  assert.match(g.last(), /20 pounds each hand\. Say the pounds you want\./);
  await g.say('forty');
  await g.wait(3);
  assert.equal(weightOf(g, 'db-bench'), 40);
});

test('said in a set with no number, it is asked once the weights are down', async () => {
  const g = quiet();
  await g.wait(15); await g.say('ready'); await g.wait(12);
  await g.say('I really wish I could change my weights while I am lifting');
  await g.wait(4);
  assert.doesNotMatch(g.all(), /pounds you want/);
  await g.wait(30); await g.say('done'); await g.wait(26);
  assert.match(g.last(), /pounds you want/);
  await g.say('35');
  await g.wait(3);
  assert.equal(weightOf(g, 'db-bench'), 35);
  assert.match(g.last(), /35 pounds each hand/);
});

test('reps to come change as well, and "let\'s do 10" with "reps" after it', async () => {
  const g = quiet();
  await g.wait(20);
  await g.say('I want to do 8 reps on these');
  await g.wait(3);
  assert.equal(g.session.step.reps, 8);
  assert.match(g.last(), /8 reps/);
  await g.say('set the reps to 12');
  await g.wait(3);
  assert.equal(g.session.step.reps, 12);
});

test('"got it" is never said, and a remark gets no word back, however many pieces it comes in', async () => {
  const g = quiet();
  await rested(g);
  const at = g.now();
  for (const t of ['the light in here is', 'kind of', 'yellow', 'and the floor', 'creaks a lot', 'under the bench']) { await g.say(t); await g.wait(1.2); }
  await g.wait(3);
  assert.deepEqual(g.since(at).filter((s) => !/reps|seconds|Dial|weights|Rest|Same|Leave|Say ready|pounds/i.test(s)), []);
  assert.doesNotMatch(g.all(), /got it/i);
});

test('asked for something it cannot do, it says so once and says what works', async () => {
  const g = quiet();
  await rested(g);
  await g.say('can you order me a new pair of shoes');
  await g.wait(3);
  assert.match(g.all(), /can't do that one\. I know a weight/);
  const at = g.now();
  await g.say('can you order me some socks as well');
  await g.wait(3);
  assert.doesNotMatch(g.since(at).join(' '), /can't do that/);
  const h = quiet();
  await h.wait(15); await h.say('notes'); await h.wait(3);
  assert.match(h.all(), /can't file it yet/);
});

test('with Claude on, an exact weight does not go to Claude: it is done here', async () => {
  const g = gym({ workout: BENCH, reply: () => says('Sure, changed it.') });
  await g.wait(20);
  await g.say('it still shows 20 but I need 40 pounds each hand');
  await g.wait(5);
  assert.equal(g.calls.length, 0);
  assert.equal(weightOf(g, 'db-bench'), 40);
});

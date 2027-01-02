/**
 * The warm-up has a weight of its own, and it can be said. Red on c62d0f7: "warm up with" a weight was let go as talk, and "start with" it
 * before the first set took the lift itself down, with a warm-up lighter still. And what was left in them, told in a remark, is no count.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { parseHeard } from '../../src/strength/heard.ts';

const DAY = { name: 'W', items: [{ ex: 'db-squat', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }, { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 30 }] };
/** Before the first set: two warm-ups, 10 and 15 lb, then two sets at 20. */
const before = async () => {
  const g = gym({ key: null, warmup: true, workout: DAY });
  await g.wait(20);
  return g;
};
const loads = (g) => g.session.steps.slice(0, 4).map((s) => s.weight);

test('Q: I say what I want to warm up with. Does the warm-up change, and only the warm-up?', async () => {
  for (const line of ['warm up with 12.5 pounds', 'warm up with twelve and a half', "I'm going to warm up with 12.5 pounds", "let's warm up at 12.5", 'make the warm-up 12.5', 'change the warm up to 12.5 pounds', 'use 12.5 for the warm-up', '12.5 pounds for the warm-up', 'warmup with 12.5 lb', 'can I warm up with 12.5', 'no, warm-up, 12.5 pounds']) {
    const g = await before(), from = g.now();
    await g.say(line);
    await g.wait(8);
    assert.deepEqual(loads(g), [12.5, 15, 20, 20], line);
    assert.match(g.since(from).join(' '), /Warm up with 12\.5 pounds each hand\. .*Your sets stay at 20/, line);
  }
});

test('Q: Before the first set I say "start with" something light. Does my working weight stay?', async () => {
  for (const line of ['start with 12.5 lb', 'start with 12.5', "I'll start with 12.5 pounds", 'starting at 12.5', 'start me at 12.5']) {
    const g = await before(), from = g.now();
    await g.say(line);
    await g.wait(8);
    assert.deepEqual(loads(g), [12.5, 15, 20, 20], line);
    assert.match(g.since(from).join(' '), /Your sets stay at 20/, line);
  }
  for (const line of ['make it 15', 'start with 15 from now on', 'my starting weight is 15', '15 pounds']) { // those are about the lift, as they were
    const g = await before();
    await g.say(line);
    await g.wait(8);
    assert.equal(loads(g)[2], 15, line);
  }
  const g = await before(), from = g.now();
  await g.say('start with 25');
  await g.wait(8);
  assert.match(g.since(from).join(' '), /Stay at 20, or say 25 anyway/, 'heavier than the sets is about the sets, and asked about');
});

test('Q: My own warm-up weight, does it last? Past the second one, past another weight for the sets, and back takes it back', async () => {
  const g = await before();
  await g.say('warm up with 17.5 pounds');
  await g.wait(8);
  assert.deepEqual(loads(g), [17.5, 17.5, 20, 20], 'the second is never lighter than the first');
  await g.say('make it 22.5');
  await g.wait(8);
  await g.say('22.5 anyway');
  await g.wait(8);
  assert.deepEqual(loads(g), [17.5, 17.5, 22.5, 22.5]);
  await g.say('make it 15');
  await g.wait(8);
  assert.deepEqual(loads(g), [15, 15, 15, 15], 'never above the sets');
  for (let k = 0; k < 3; k += 1) { await g.say('go back'); await g.wait(8); }
  assert.deepEqual(loads(g), [10, 15, 20, 20]);
});

test('Q: I stop for breath in the middle: "warm up with", "12.5 pounds". Is that one order?', async () => {
  for (const [first, then] of [['warm up with', '12.5 pounds'], ['start with', '12.5 pounds'], ['warm up with', '12.5']]) {
    const g = await before();
    await g.say(first);
    await g.wait(1);
    await g.say(then);
    await g.wait(8);
    assert.deepEqual(loads(g), [12.5, 15, 20, 20], first);
  }
});

test('Q: "Warm up with 12.5", and then "I mean 10". Which weight is that?', async () => {
  const g = await before();
  await g.say('warm up with 12.5 pounds');
  await g.wait(6);
  await g.say('I mean ten');
  await g.wait(6);
  assert.deepEqual(loads(g), [10, 15, 20, 20]);
});

test('Q: Between the two warm-ups, and once they are done?', async () => {
  const g = await before();
  await g.say('ready'); await g.wait(40);
  await g.say('done'); await g.wait(12);
  await g.say('warm up with 17.5 pounds'); await g.wait(8);
  assert.deepEqual(loads(g), [10, 17.5, 20, 20]);
  await g.say('ready'); await g.wait(40);
  await g.say('done'); await g.wait(12);
  const from = g.now();
  await g.say('warm up with 10 pounds'); await g.wait(8);
  assert.deepEqual(loads(g), [10, 17.5, 20, 20]);
  assert.match(g.since(from).join(' '), /warm-up is done\. .*stay at 20/i);
  await g.say('start with 15'); await g.wait(8);
  assert.equal(loads(g)[2], 15, 'no warm-up is next, so it is the lift');
});

test('a warm-up heavier than the sets is not taken, and talk about warming up changes nothing', async () => {
  const g = await before(), from = g.now();
  await g.say('warm up with 30 pounds'); await g.wait(8);
  assert.deepEqual(loads(g), [10, 15, 20, 20]);
  assert.match(g.since(from).join(' '), /more than your sets/);
  for (const line of ['I need to warm up with 5 minutes on the bike', 'the warm up was 12 pounds and that is fine', 'I warmed up with 12 pounds already', 'do I warm up with 12 pounds', "don't warm up with 12 pounds", 'why does it say warm up with 5 pounds', 'warm up with 8 reps', '8 on the warm-up']) {
    assert.ok(!('warm' in (parseHeard(line) ?? {})), line);
  }
});

/** In the rest after a first set that finds the weight: 12 reps by the count. */
const rested = async () => {
  const g = gym({ key: null, workout: { name: 'W', items: [{ ex: 'row', sets: 3, low: 8, high: 15, reps: 12, weight: 25, guess: true }] } });
  for (const s of g.session.steps) s.assume = true;
  await g.wait(20); await g.say('ready'); await g.wait(115); await g.say('done'); await g.wait(30);
  return g;
};

test('Q: I say how many more I had in me, in a remark. Is that what was left, with my count as it was?', async () => {
  for (const line of ['that was cut short I could have managed at least 5 + 1', "you didn't let me finish there I could have done at least six more", 'I think I had about six left in me', 'well that was quick I could have got another six']) {
    const g = await rested(), from = g.now();
    await g.say(line);
    await g.wait(8);
    const row = g.session.log.at(-1);
    assert.deepEqual([row.reps, row.rir, row.more, g.session.next.weight], [12, 4, 6, 30], line);
    assert.match(g.since(from).join(' '), /12 reps, and 6 more in you/, line);
    await g.say('18');
    await g.wait(8);
    assert.equal(g.session.log.at(-1).reps, 12, 'a number after it is no new count');
  }
});

test('no number of more: a whole count, a sore part, somebody else, a no', async () => {
  for (const line of ['my back hurts I could have done six more', 'I dont think I could have done six more', 'she said I could have done six more', 'if I slept better I could have done six more', 'last week I could have done six more', 'I could have done 18']) {
    const g = await rested();
    await g.say(line);
    await g.wait(8);
    const row = g.session.log.at(-1);
    assert.deepEqual([row.reps, row.more, g.session.next.weight], [12, undefined, 25], line);
  }
});

test('Q: It asks how many I got, and I tell it. Does my own count still win?', async () => {
  const g = await rested();
  await g.say('18');
  await g.wait(8);
  assert.deepEqual([g.session.log.at(-1).reps, g.session.next.weight], [18, 30]);
});

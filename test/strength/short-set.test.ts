/** A set that ended before its last rep, a number put right, and which lift of a pair a word is about. Made-up lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from './buddy-gym.ts';
import { shortIn } from '../../src/strength/short-set.ts';
import { normal } from '../../src/talk.ts';

const single = { name: 'W', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 40 }] };
const pair = { name: 'W', items: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 30 }, { ex: 'lateral-raise', sets: 3, low: 8, high: 12, reps: 10, weight: 10 }] };
async function after(n, o = {}) {
  const g = gym({ key: null, ...o });
  await g.wait(20);
  for (let k = 0; k < n; k += 1) {
    for (let w = 0; w < 60 && g.session.phase !== 'set'; w += 1) { await g.wait(3); if (g.session.phase === 'ready' || w > 12) await g.say('ready'); }
    await g.wait(45);
    await g.say('done');
  }
  await g.wait(12);
  return g;
}
const last = (g) => (({ reps, rir }) => [reps, rir])(g.session.log.at(-1));

test('Q: how do people say it? And what only sounds like it', () => {
  for (const [line, n] of [['one short', 1], ['I was two short', 2], ["couldn't get the last two", 2], ['missed the last rep', 1], ['two reps short', 2], ['negative one', 1], ['came up one short of ten', 1], ['two or more short', null], ["I couldn't finish the set", null]] as const) assert.deepEqual(shortIn(normal(line)), { n }, line);
  for (const line of ['short rests', 'the rest was too short', "couldn't do another one", 'one less', 'my last two workouts', 'that is the last one', 'in short', 'a short one']) assert.equal(shortIn(normal(line)), null, line);
});

test('Q: "One short." Are the reps I really did kept, with none left?', async () => {
  for (const [line, reps] of [['one short', 9], ["couldn't get the last two", 8], ['I was three reps short', 7]] as const) {
    const g = await after(1, { workout: single });
    await g.say(line);
    await g.wait(4);
    assert.deepEqual(last(g), [reps, 0], line);
    assert.match(g.all(), new RegExp(`${reps} reps, 0 left|Under the range`));
  }
});

test('Q: I give the count as well. Is nothing taken off twice, whichever comes first?', async () => {
  for (const lines of [['I got 8', 'two short'], ['two short', 'I got 8'], ['I got 8', 'one short'], ['one short', 'I got 8'], ['one short', 'no two short', 'I got 8']]) {
    const g = await after(1, { workout: single });
    for (const line of lines) { await g.say(line); await g.wait(5); }
    assert.deepEqual(last(g), [8, 0], lines.join(', then '));
  }
  const g = await after(1, { workout: single });
  for (const line of ['one short', 'two short']) { await g.say(line); await g.wait(5); }
  assert.deepEqual(last(g), [8, 0], 'said again, it is off the plan again');
  await g.say('two left');
  await g.wait(3);
  assert.deepEqual(last(g), [10, 2], 'and taken back, the set was whole');
});

test('Q: The same by tap, and "2+ short" wants the number', async () => {
  const g = await after(1, { workout: single });
  assert.deepEqual(g.b.openAsk().buttons.slice(0, 2), [['s2', '2+ short'], ['s1', '1 short']]);
  g.b.tapped('s1');
  assert.deepEqual(last(g), [9, 0]);
  const h = await after(1, { workout: single });
  h.b.tapped('s2');
  assert.equal(h.b.openAsk().line, 'How many did you get?');
  assert.deepEqual(h.b.openAsk().buttons.map(([, t]) => t), ['4', '5', '6', '7', '8', 'Other'], 'of ten: eight is the likeliest, nine has its own button');
  h.b.tapped('n6');
  assert.deepEqual([last(h), h.b.openAsk()], [[6, 0], null]);
  const v = await after(1, { workout: single });
  await v.say('two or more short');
  await v.wait(4);
  assert.match(v.last(), /How many did you get\?/);
  await v.say('seven');
  await v.wait(3);
  assert.deepEqual(last(v), [7, 0]);
  const quiet = await after(1, { workout: single });
  quiet.b.tapped('s2');
  await quiet.wait(30);
  assert.deepEqual(last(quiet), [8, 0], 'nobody says: two fewer, never the whole set');
});

test('Q: "Couldn\'t get the last two" while the set is still up. Is it over, with eight?', async () => {
  const g = gym({ key: null, workout: single });
  await g.wait(20); await g.say('ready'); await g.wait(45);
  assert.equal(g.session.phase, 'set');
  await g.say("couldn't get the last two");
  await g.wait(2);
  assert.deepEqual([g.session.phase, ...last(g)], ['rest', 8, 0]);
});

test('Q: I said two, and put it right a moment later. Does the last word win?', async () => {
  for (const [a, b] of [['two', 'one'], ['two left', 'three left'], ['zero', 'one']]) {
    const g = await after(1, { workout: single });
    await g.say(a); await g.wait(3);
    await g.say(b); await g.wait(3);
    assert.equal(last(g)[1], { one: 1, 'three left': 3 }[b], `${a}, then ${b}`);
  }
  const g = await after(2, { workout: pair, superset: true });
  const left = () => Object.fromEntries(g.session.log.map((r) => [r.ex, r.rir]));
  await g.say('three'); await g.wait(0.5);
  await g.say('two'); await g.wait(6);
  assert.deepEqual(left(), { row: null, 'lateral-raise': 2 }, 'of a pair: still the raise, before the row was asked about');
  assert.ok(g.spoken.some((x) => /^Lateral raise, 2 left\. And the row\?$/.test(x.text)));
  await g.say('zero'); await g.wait(3);
  assert.deepEqual(left(), { row: 0, 'lateral-raise': 2 }, 'and then the row');
});

test('Q: "Change that weight", between two lifts that take turns. Which one? Both are named, with the words for each', async () => {
  const g = await after(1, { workout: pair, superset: true });
  await g.say('can you change that weight'); await g.wait(6);
  assert.match(g.all(), /row is at 30, lateral raise at 10\. Say row 30, or lateral raise 10\./i);
  await g.say('twenty five'); await g.wait(5);
  assert.match(g.all(), /25 for which\?/);
  await g.say('row 25'); await g.wait(4);
  const to = (ex) => g.session.steps.filter((s) => s.ex === ex).at(-1).weight;
  assert.deepEqual([to('row'), to('lateral-raise')], [25, 10]);
});

test('Q: "Change that weight", and I am ready before it answers. Is it asked in the next rest?', async () => {
  const g = await after(1, { workout: single });
  await g.say('can you change that weight'); await g.wait(1);
  await g.say('ready'); await g.wait(45);
  assert.equal(g.session.phase, 'set');
  const from = g.now();
  await g.say('done'); await g.wait(25);
  assert.match(g.since(from).join(' '), /Say the pounds you want/);
});

test('Q: More reps on a warm-up, in two breaths. Kept with it, and nothing else moves?', async () => {
  for (const [lines, reps] of [[['I got', '13x'], 13], [['I did 14x'], 14], [['got', 'twelve'], 12]] as const) {
    const g = await after(1, { workout: single, warmup: true });
    assert.equal(g.session.log.at(-1).kind, 'warmup');
    for (const l of lines) { await g.say(l); await g.wait(0.5); }
    await g.wait(5);
    assert.deepEqual([g.session.log.at(-1).reps, g.session.next.weight], [reps, g.session.steps.at(-1).kind === 'work' && g.session.next.kind === 'work' ? 40 : g.session.next.weight], lines.join(' '));
    assert.match(g.all(), new RegExp(`${reps} on the warm-up`));
  }
});

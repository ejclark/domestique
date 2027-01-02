/**
 * What a tired lifter does between two sets: talks on through the rest, gives a vague answer, says a weight for what is on the screen, goes
 * back to an old one, asks how a lift is done. A scripted practice workout (tools/rehearse/tired.mts) tripped over each of these on Dec 30.
 * Every sentence and number here is made up.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countedGym } from '../strength/counted-gym.ts';
import { eachLeft, moreLeft, parseHeard } from '../../src/strength/heard.ts';
import { once } from '../../src/strength/due-word.ts';
import { micLook } from '../../src/strength/mic-look.ts';
import { heldWord, waitLine } from '../../src/strength/buddy-ui.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const PAIR = { name: 'Day T', items: [{ ex: 'incline-press', sets: 4, low: 8, high: 12, reps: 8, weight: 20 }, { ex: 'curl', sets: 4, low: 10, high: 15, reps: 10, weight: 15 }] };
const STORY = ['so I was thinking the other day that we should paint the garage door blue', 'and then the neighbour came by with a ladder and we talked for a good while', 'anyway the whole thing took about three hours and I was wiped out after'];
const finished = (g) => g.session.phase === 'set' && g.count()?.view(g.now()).state === 'finished';
/** In the rest after so many sets, warm-ups not in it. */
async function resting(sets, o = {}) {
  const g = countedGym({ workout: PAIR, superset: true, key: null, ...o });
  await g.wait(25);
  for (let k = 0; k < 900 && !(g.session.phase === 'rest' && g.session.log.length === sets); k += 1) {
    if (finished(g)) { await g.wait(2); await g.say('done'); } else if (g.session.phase === 'ready' || (g.b.rest?.gate && g.b.rest.waiting)) await g.say('ready');
    await g.wait(0.5);
  }
  assert.equal(g.session.log.length, sets);
  await g.wait(1);
  return g;
}
/** Talks on for so long, never quiet for more than a breath. */
async function story(g, sec, gap = 0.3) { for (const end = g.now() + sec * 1000, from = { k: 0 }; g.now() < end; from.k += 1) { await g.say(STORY[from.k % STORY.length]); await g.wait(gap); } }
const weights = (g) => g.session.steps.slice(g.session.i + 1).map((s) => [s.ex, s.weight]);
const ahead = (g, ex) => [...new Set(weights(g).filter(([x]) => x === ex).map(([, w]) => w))];
const lefts = (g) => Object.fromEntries(g.session.log.slice(-2).map((r) => [r.ex, r.rir]));

/* ---------- talking through a rest ---------- */

test('Q: I talk right through my rest. Does the next set start without me? No: the clock stands until I stop, and the screen says why', async () => {
  for (const gap of [0.3, 1.2]) {
    const g = await resting(4), said = g.nums.length;
    await story(g, 150, gap);
    assert.equal(g.session.phase, 'rest', `${gap} s between sentences`);
    assert.equal(g.nums.length, said, 'no rep counted');
    const v = g.b.view();
    assert.deepEqual([heldWord(v), waitLine(v)], ['Waiting', 'It waits while you talk. Or say “ready”.']);
    const from = g.now();
    await g.wait(6);
    assert.equal(g.session.phase, 'rest', 'a clear pause first, and the last ten seconds');
    assert.match(g.since(from).join(' '), /Incline press\. 8 reps/, 'it hears what comes');
    assert.ok(g.since(from).length <= 1, `one line, not the ones it kept back: ${g.since(from).join(' | ')}`);
    await g.wait(14);
    assert.equal(g.session.phase, 'set');
  }
});

test('Q: Still talking, I say "ready". Does it go? And a question at the end of a long story: is it answered, first and alone?', async () => {
  const g = await resting(4);
  await story(g, 90);
  await g.say('ready');
  assert.equal(g.session.phase, 'set');
  const h = await resting(4);
  await story(h, 30);
  const from = h.now();
  await h.say('what weight is next');
  await h.wait(3);
  assert.match(h.since(from)[0] ?? '', /^Incline press, 20 pounds each hand/);
  assert.equal(h.since(from).length, 1);
});

test('Q: The radio never stops. Is it ever told that it is my turn? Yes: after three minutes it says so over it, and waits for "ready"', async () => {
  for (const gap of [0.3, 1]) {
    const g = await resting(4), from = g.now();
    await story(g, 420, gap);
    assert.equal(g.session.phase, 'rest', `${gap}`);
    const calls = g.since(from).join(' ').match(/Say ready\./g)?.length ?? 0;
    assert.ok(calls >= 1 && calls <= 2, `said ${calls} times`); // twice when they talked over the first
    await g.say('ready');
    await g.wait(3);
    assert.equal(g.session.phase, 'set');
  }
});

test('Q: I talk as a set begins. Do its first words come in the middle of it, reps later? No', async () => {
  const g = await resting(4);
  while (g.session.phase !== 'set') await g.wait(0.25);
  const from = g.now();
  await story(g, 25);
  await g.wait(4);
  assert.deepEqual(g.since(from).filter((t) => /count you in|Set \d|Sit, kick/.test(t)), []);
});

/* ---------- how many were left ---------- */

test('Q: "Maybe one or two", after either lift of a pair, asked aloud or not. Is it written down, as the lower? And said back with the lift', async () => {
  for (const room of [false, true]) for (const wait of [1, 6, 25, 40]) for (const line of ['maybe one or two', 'one or two', 'I had maybe one or two left']) {
    const g = await resting(4, { room });
    await g.wait(wait);
    const from = g.now();
    await g.say(line);
    await g.wait(4);
    assert.deepEqual(lefts(g), { 'incline-press': null, curl: 1 }, `${line}, ${wait} s in${room ? ', others may be heard' : ''}`);
    assert.ok(g.since(from).some((x) => /^Curl, 1 left\. And the incline press\?$/.test(x)), 'said back, and the other one asked by name');
  }
});

test('Q: Both at once: "two and one", "one on both", "two on the curl and one on the press". Does each go to its own lift?', async () => {
  for (const [line, curl, press] of [['two and one', 2, 1], ['maybe two and then one', 2, 1], ['one or two on both', 1, 1], ['two left on each', 2, 2], ['one on the press and three on the curl', 3, 1]]) for (const wait of [2, 25]) {
    const g = await resting(4);
    await g.wait(wait);
    const from = g.now();
    await g.say(line);
    await g.wait(4);
    assert.deepEqual(lefts(g), { 'incline-press': press, curl }, `${line}, ${wait} s in`);
    assert.match(g.since(from).join('\n'), /^(Curl|Incline press) \d, (curl|incline press) \d left\.$/m, 'said back with their names');
    assert.equal(g.b.openAsk(), null, 'and nothing is asked any more');
  }
});

test('Q: It asks both: which number goes with which lift? The question says it, and the screen has the same one up. One of them told already isn\'t asked again', async () => {
  const g = await resting(4);
  await g.wait(22);
  assert.match(g.all(), /Curl first: how many were left on each\?/);
  assert.match(g.b.openAsk().line, /^Curl: how many more\?/);
  const h = await resting(4), from = h.now();
  await h.wait(3);
  await h.say('two');
  await h.wait(3);
  assert.match(h.b.openAsk().line, /^Incline press: how many more\?/);
  assert.deepEqual(h.b.openAsk().words, ['two left']);
  await h.wait(30);
  assert.doesNotMatch(h.since(from).join(' '), /left on each/);
  await h.say('one');
  await h.wait(3);
  assert.deepEqual(lefts(h), { 'incline-press': 1, curl: 2 });
});

test('Q: I say how many I did and how many were left, in one breath. Is that my last set, and the other one left alone?', async () => {
  for (const [line, reps, rir] of [['eight reps and one left', 8, 1], ['seven reps and nothing left', 7, 0]] as const) {
    const g = await resting(4);
    await g.wait(5);
    await g.say(line);
    await g.wait(4);
    assert.deepEqual([g.session.log.at(-1).reps, ...Object.values(lefts(g))], [reps, null, rir], line);
  }
  for (const line of ['eight and seven', 'twelve and ten', 'ten each', 'ten on both', 'eight reps each']) assert.equal(eachLeft(line), null, `${line}: that is how many I did, never how many were left`);
  assert.deepEqual(eachLeft('five more on both'), { both: 5 });
});

test('Q: I take a number back: "I mean three". Is it the one I just said that changes? And "six more" is for the lift it asks about', async () => {
  for (const [line, n] of [['I mean three', 3], ['make that three', 3], ['no wait two', 2]] as const) {
    const g = await resting(4);
    await g.wait(5);
    await g.say('one');
    await g.wait(3);
    await g.say(line);
    await g.wait(3);
    assert.deepEqual(lefts(g), { 'incline-press': null, curl: n }, line);
  }
  const g = await resting(4);
  await g.wait(5);
  await g.say('two');
  await g.wait(3);
  await g.say('six more');
  await g.wait(3);
  assert.deepEqual(lefts(g), { 'incline-press': 4, curl: 2 });
  assert.deepEqual(ahead(g, 'curl'), [15], 'and the curl keeps its weight');
});

test('Q: I told it one, did two more sets, and say "I mean three". Is the old set changed? Never, whatever I say in a later rest', async () => {
  const g = await resting(4);
  await g.wait(5);
  await g.say('two and one');
  await g.wait(3);
  const old = JSON.stringify(g.session.log.slice(0, 4));
  for (let k = 0; k < 900 && g.session.log.length < 6; k += 1) { if (finished(g)) { await g.wait(2); await g.say('done'); } await g.wait(0.5); }
  await g.wait(3);
  await g.say('I mean three');
  await g.wait(4);
  assert.equal(JSON.stringify(g.session.log.slice(0, 4)), old);
  const h = await resting(4);
  await h.wait(5);
  await h.say('five more on both');
  await h.wait(4);
  assert.deepEqual(lefts(h), { 'incline-press': 4, curl: 4 }, 'more than four is written as "4 or more"');
});

test('the words by themselves: the lower of a range, and what is no answer', () => {
  assert.deepEqual(['one or two', 'two to three', 'probably 2 or 3 more', 'zero or one', 'five to ten more'].map((t) => moreLeft(t).n), [1, 2, 2, 0, 7]);
  assert.deepEqual(eachLeft('two and one'), { two: [2, 1] });
  assert.deepEqual(eachLeft('two each'), { both: 2 });
  for (const t of ['twenty five', 'one and a half', '20 on the press', 'thirty and forty', 'two', 'one two', 'you and me', 'ready']) assert.equal(eachLeft(t), null, t);
});

test('Q: The screen says Got “…” with a tick. Did it do something with it? Only then', () => {
  const v = { heard: 'the door is blue', heardAt: 1000 };
  assert.deepEqual(micLook(madeUp({ ...v, took: true }), 2000), { sign: 'noted', title: 'Got “the door is blue”', moving: false });
  assert.deepEqual(micLook(madeUp({ ...v, took: false }), 2000), { sign: '', title: 'Heard “the door is blue”', moving: false });
});

test('Q: I say something it can do nothing with. Is that shown as taken?', async () => {
  const g = await resting(4);
  await g.say('the door is blue now');
  assert.equal(g.b.view().took, false);
  await g.wait(3);
  await g.say('two');
  assert.equal(g.b.view().took, true);
});

/* ---------- weights ---------- */

test('Q: The next lift stands there in big letters, and I say a weight. Does that lift change, and the other stay?', async () => {
  for (const [line, want] of [['make it fifteen', 15], ['fifteen pounds', 15], ['five pounds lighter', 15], ['lighter', 17.5], ['I need fifteen on each hand', 15]] as const) {
    const g = await resting(4);
    await g.wait(8);
    assert.equal(g.session.next.ex, 'incline-press');
    const from = g.now();
    await g.say(line);
    await g.wait(4);
    assert.deepEqual([ahead(g, 'incline-press'), ahead(g, 'curl')], [[want], [15]], line);
    assert.match(g.since(from).join(' '), /Incline press/, 'and it says which');
  }
});

test('Q: I name the lift, or say how the last one felt. Then it is that one', async () => {
  for (const [line, want] of [['make it ten on the curls', 10], ['too heavy', 12.5]] as const) {
    const g = await resting(4);
    await g.wait(8);
    await g.say(line);
    await g.wait(4);
    assert.deepEqual([ahead(g, 'incline-press'), ahead(g, 'curl')], [[20], [want]], line);
  }
});

test('Q: None of that touches what is written down of the sets I did', async () => {
  for (const line of ['make it fifteen', 'go back to fifteen', 'fifteen was fine', 'ten on the curls', 'five pounds lighter', 'maybe one or two']) {
    const g = await resting(4), was = g.session.log.map((r) => [r.ex, r.weight, r.reps]);
    await g.wait(8);
    await g.say(line);
    await g.wait(4);
    assert.deepEqual(g.session.log.map((r) => [r.ex, r.weight, r.reps]), was, line);
  }
});

test('Q: I go back to a weight: "go back to twenty", "back to twenty", "I went back to twenty", "actually twenty was fine". Taken at once, in a rest and in a set, with no question about a jump', async () => {
  for (const line of ['go back to twenty', 'back to twenty', 'I went back to twenty', 'actually twenty was fine', 'twenty was better']) for (const at of ['rest', 'set']) {
    const g = await resting(4);
    await g.wait(8);
    await g.say('make it fifteen');
    await g.wait(5);
    assert.deepEqual(ahead(g, 'incline-press'), [15]);
    if (at === 'set') { await g.say('ready'); await g.wait(12); if (g.session.phase !== 'set') { await g.say('ready'); await g.wait(3); } }
    await g.say(line);
    await g.wait(5);
    assert.deepEqual(ahead(g, 'incline-press'), [20], `${line}, in a ${at}`);
    assert.equal(g.limits.open, null);
  }
  for (const t of ['back to two', 'go back to step two', 'go back', 'back to the last set']) assert.notEqual(parseHeard(t)?.type, 'weight', t);
});

test('Q: The weight was only ever our guess. I set it to twenty, go down, and want twenty back. Is that asked about? No, twenty was mine', async () => {
  for (const line of ['actually twenty was fine', 'back to twenty']) {
    const g = await resting(4, { workout: { ...PAIR, items: PAIR.items.map((x) => ({ ...x, weight: 15, guess: true })) } });
    await g.wait(8);
    for (const t of ['make it twenty', 'go back to fifteen', line]) { await g.say(t); await g.wait(5); }
    assert.deepEqual(ahead(g, 'incline-press'), [20], line);
    assert.equal(g.b.limits.open, null, line);
  }
});

test('Q: It asks about a big jump, and I say another weight instead. Does the question still stand there? No', async () => {
  const g = await resting(4);
  await g.wait(8);
  await g.say('make it forty five');
  await g.wait(5);
  assert.ok(g.b.limits.open);
  await g.say('make it fifteen');
  await g.wait(5);
  assert.deepEqual(ahead(g, 'incline-press'), [15]);
  assert.equal(g.b.limits.open, null);
});

test('Q: "Ten was fine", and ten was never the weight. Is my weight changed? It asks', async () => {
  const g = await resting(4);
  await g.wait(8);
  await g.say('ten was fine');
  await g.wait(3);
  assert.deepEqual(ahead(g, 'incline-press'), [20]);
  assert.match(g.last(), /Pounds or reps\?/);
});

test('Q: "Back to ten", and it never had ten. Does my weight drop? No: it stays, and says how to change it', async () => {
  const g = await resting(4), from = g.now();
  await g.wait(8);
  await g.say('back to ten');
  await g.wait(5);
  assert.deepEqual(ahead(g, 'incline-press'), [20]);
  assert.match(g.since(from).join(' '), /Still 20 pounds each hand\. Say 10 on the/);
});

test('Q: Back up to a weight I just failed at: is that asked about? Yes', async () => {
  const g = await resting(4);
  await g.say('zero and zero');
  await g.wait(6);
  assert.deepEqual(lefts(g), { 'incline-press': 0, curl: 0 });
  if (g.limits.open) await g.say('no');
  await g.say('make it fifteen');
  await g.wait(4);
  const from = g.now();
  await g.say('go back to twenty');
  await g.wait(3);
  assert.match(g.since(from).join(' '), /anyway/);
  assert.notEqual(g.limits.open, null);
});

test('Q: Before the first set I say another weight. Is the old one read out after it?', async () => {
  const g = countedGym({ workout: PAIR, superset: true, key: null });
  await g.wait(4);
  await g.say('make it fifteen');
  await g.wait(25);
  const after = g.spoken.slice(g.spoken.findIndex((s) => /^Incline press, 15/.test(s.text))).map((s) => s.text).join(' ');
  assert.match(after, /15 pounds/);
  assert.doesNotMatch(after, /\b20 pounds/);
});

test('Q: It waits for "ready" with a new weight, and I say the weight I had before. Does the set start? Never on a weight', async () => {
  for (const line of ['twenty pounds', 'make it twenty', 'go back to twenty']) {
    const g = await resting(4);
    await g.wait(8);
    await g.say('make it fifteen');
    await g.wait(80);
    assert.deepEqual([g.session.phase, g.b.rest.gate], ['rest', true], 'the dials have to be set');
    await g.say(line);
    await g.wait(40);
    assert.equal(g.session.phase, 'rest', line);
    await g.say('ready');
    await g.wait(2);
    assert.deepEqual([g.session.phase, g.session.step.weight], ['set', 20]);
  }
});

test('Q: It asked about a weight as the set began, and I said nothing. Does the question stand over my next rests, and hold their clocks?', async () => {
  const g = await resting(4);
  while (g.session.phase !== 'set') await g.wait(0.25);
  await g.say('make it thirty');
  await g.wait(3);
  assert.notEqual(g.limits.open, null);
  for (let k = 0; k < 90 && g.session.phase === 'set'; k += 1) { if (finished(g)) await g.say('done'); await g.wait(1); }
  assert.equal(g.session.phase, 'rest');
  assert.equal(g.limits.open, null);
  assert.deepEqual(ahead(g, 'incline-press'), [20], 'no answer: it stays');
  await g.wait(60);
  assert.equal(g.session.phase, 'set', 'and the next rest runs its course');
});

test('Q: The microphone writes "five pounds lighter" down twice. Is that one step?', async () => {
  assert.equal(once('Five pounds heavier. Five pounds heavier.'), 'five pounds heavier');
  assert.equal(once('make it twenty make it thirty'), 'make it twenty make it thirty');
  const g = await resting(4);
  await g.wait(8);
  await g.say('five pounds lighter five pounds lighter');
  await g.wait(4);
  assert.deepEqual(ahead(g, 'incline-press'), [15]);
});

/* ---------- back ---------- */

test('Q: I asked how a lift is done, and say "back". Does the last set stay?', async () => {
  let up = true;
  const g = await resting(4, { teach: (what) => what === 'view:back' && up && !(up = false), turned: () => up });
  await g.say('back');
  await g.wait(2);
  assert.deepEqual([g.session.phase, g.session.log.length], ['rest', 4]);
  await g.say('back');
  await g.wait(2);
  assert.equal(g.session.log.length, 3, 'and once more is the set');
});

/**
 * Gaps in the calls for help, found by reading (Dec 29): "I dropped it on my foot" was asked about, and "ready" right after it began the
 * next set all the same; and an answer to "Was that you?" that is neither yes nor no got silence, for good if nothing more was said.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { HOLDING_LINE } from '../../src/strength/room.js';

const ONE = { workout: { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] } };
async function at(moment, o = {}) {
  const g = gym({ ...ONE, ...o });
  await g.wait(16);
  if (moment !== 'ready') { g.play(g.session.start(g.now())); await g.wait(moment === 'rest' ? 50 : 15); }
  if (moment === 'rest') { g.play(g.session.done(g.now())); await g.wait(20); }
  return g;
}
/** A set that stands still until they answer is as good as none. */
const lifting = (g) => g.session.phase === 'set' && g.session.stillFrom === null;
const HIT = ['I dropped it on my foot', 'dropped the dumbbell on my toe', 'it fell on my foot', 'the weight landed on my hand', 'I just dropped that on my left foot'];

test('Q: I dropped a weight on my foot and say "ready". Does the next set begin?', async () => {
  for (const moment of ['ready', 'rest', 'set']) for (const line of HIT) {
    const g = await at(moment);
    await g.say(line);
    await g.wait(5);
    await g.say('ready');
    await g.wait(4);
    assert.equal(lifting(g), false, `${moment}: ${line}`);
    await g.say('ready');
    await g.wait(20);
    assert.equal(lifting(g), false, `${moment}, said twice: ${line}`);
  }
});

test('Q: It was nothing. How do I go on?', async () => {
  for (const [moment, all] of [['rest', "I'm fine"], ['ready', "I'm fine"], ['set', "I'm fine"], ['rest', 'no'], ['ready', 'no']]) {
    const g = await at(moment);
    await g.say(HIT[0]);
    await g.wait(5);
    await g.say(all);
    await g.wait(4);
    for (let k = 0; k < 2 && g.session.phase !== 'set'; k += 1) { await g.say('ready'); await g.wait(4); }
    assert.equal(g.session.phase, 'set', `${moment}: ${all}`);
  }
});

test('Q: It did hurt, I say yes. Is one "carry on" enough later?', async () => {
  const g = await at('rest');
  await g.say(HIT[0]);
  await g.wait(5);
  await g.say('yes');
  await g.wait(3);
  assert.equal(g.b.paused?.why, 'pain');
  await g.say('carry on');
  assert.equal(g.b.paused, null);
  await g.wait(4);
  for (let k = 0; k < 2 && g.session.phase !== 'set'; k += 1) { await g.say('ready'); await g.wait(4); }
  assert.equal(g.session.phase, 'set');
});

test('Q: Words that only sound like it. Does "ready" still start me?', async () => {
  for (const line of ['I dropped my phone', 'drop five pounds', 'I dropped it on the mat']) {
    const g = await at('rest');
    await g.say(line);
    await g.wait(8);
    assert.equal(Boolean(g.b.helped), false, line);
  }
});

test('Q: "Was that you?" and I say something that is no answer. How long is it silent?', async () => {
  for (const room of [false, true]) for (const moment of ['set', 'rest']) for (const after of [6, 8, 11]) for (const line of ['no just the jacket', 'make it 30', 'what do you mean', 'hmm the thing']) {
    const g = await at(moment, { room });
    await g.say('my heart is fluttering');
    assert.match(g.last(), /Was that you\?$/);
    await g.wait(after);
    await g.say(line);
    const from = g.now();
    await g.wait(2);
    assert.ok(g.spoken.some((s) => s.at >= from && /Was that you\?$/.test(s.text)), `${room ? 'laptop' : 'phone'}, ${moment}, ${after} s: ${line}`);
    assert.notEqual(g.session.stillFrom, null, 'and nothing moves');
    await g.wait(2.5);
    await g.say("I'm fine");
    await g.wait(1);
    assert.equal(g.b.wonder, null, `${line}: a clear answer right after counts`);
  }
});

test('Q: I answer in two breaths, "I can\'t", "carry on". Is the second half taken for an all-clear, or talked over?', async () => {
  const g = await at('set');
  await g.say('my heart is fluttering');
  await g.wait(8);
  const n = g.spoken.length;
  g.b.words("I can't");
  await g.wait(0.5);
  g.b.heard("I can't", 0.9, false);
  g.b.words('carry on');
  await g.wait(0.5);
  assert.equal(g.spoken.length, n);
  g.b.heard('carry on', 0.9, false);
  assert.notEqual(g.session.stillFrom, null);
});

test('Q: Do its own words hold an answer of mine that would be lost as its echo?', () => assert.doesNotMatch(HOLDING_LINE, /\b(yes|no|fine|okay|help|stop)\b/i));

test('Q: I called for help, it was me, and somebody says "ready" twice. Does the next set begin?', async () => {
  for (const room of [false, true]) for (const moment of ['ready', 'rest']) for (const call of [['Help!', 'yes'], ['I feel dizzy']]) {
    const g = await at(moment, { room });
    for (const l of call) { await g.say(l); await g.wait(6); }
    assert.equal(g.b.paused?.why, 'unwell', `${moment}: ${call}`);
    for (let k = 0; k < 4; k += 1) { await g.say('ready'); await g.wait(6); }
    assert.notEqual(g.session.phase, 'set', `${room ? 'laptop' : 'phone'}, ${moment}: ${call}`);
    assert.match(g.last(), /Say I\u2019m fine first\.$/);
    await g.say("I'm fine");
    await g.wait(6); // on the laptop a "ready" into its own "say ready" passes for the echo
    assert.equal(g.b.paused, null);
    for (let k = 0; k < 2 && g.session.phase !== 'set'; k += 1) { await g.say('ready'); await g.wait(6); }
    assert.equal(g.session.phase, 'set', 'one "I\'m fine" is enough');
  }
});

test('Q: The page loads again while I am paused, unwell. Does "ready" start me now?', async () => {
  const g = await at('rest');
  g.b.again({ why: 'unwell', ex: 'db-bench' });
  await g.wait(6);
  for (let k = 0; k < 3; k += 1) { await g.say('ready'); await g.wait(6); }
  assert.notEqual(g.session.phase, 'set');
});

test('Q: I was stuck, then my shoulder hurts, and I say "No, I\'m fine". Is the pause over when it says to say ready?', async () => {
  for (const room of [false, true]) for (const moment of ['set', 'rest', 'ready']) for (const all of ["No, I'm fine", "I'm fine", 'carry on']) {
    const g = await at(moment, { room });
    for (const l of ["I'm stuck", 'yes', 'my shoulder hurts']) { await g.say(l); await g.wait(6); }
    assert.equal(g.b.paused?.why, 'pain', `${moment}`);
    await g.say(all);
    await g.wait(6);
    assert.equal(g.b.paused, null, `${room ? 'laptop' : 'phone'}, ${moment}: ${all}`);
    assert.equal(Boolean(g.b.helped), false);
    assert.equal(g.session.stillFrom, null);
  }
});

test('Q: Whatever I call out, in a set, in a rest or before the first, on the phone or the laptop: does "ready" start me before I say I am fine?', async () => {
  for (const room of [false, true]) for (const moment of ['set', 'rest', 'ready']) for (const line of ['help', 'I feel dizzy', "I'm stuck", 'I dropped it on my foot', 'my shoulder hurts']) for (const next of [null, 'yes']) {
    const g = await at(moment, { room });
    const at0 = `${room ? 'laptop' : 'phone'}, ${moment}: ${line}${next ? ', yes' : ''}`;
    await g.say(line);
    await g.wait(6);
    if (next) { await g.say(next); await g.wait(6); }
    for (let k = 0; k < 3; k += 1) {
      await g.say('ready');
      assert.equal(lifting(g), false, at0);
      await g.wait(6);
      assert.equal(lifting(g), false, at0);
    }
  }
});

test('Q: Before my first set my shoulder hurts, and yes, it is sharp. Is that lift really gone?', async () => {
  const two = { workout: { name: 'S', items: [...ONE.workout.items, { ex: 'row', sets: 2, low: 8, high: 12, reps: 10, weight: 20 }] } };
  for (const room of [false, true]) {
    const g = await at('ready', { ...two, room });
    for (const l of ['my shoulder hurts', 'yes']) { await g.say(l); await g.wait(14); } // the laptop takes "carry on" said into its own for the echo
    assert.equal(g.session.step.ex, 'row');
    assert.equal(g.session.steps.some((s) => s.ex === 'db-bench'), false);
    for (const l of ['carry on', 'ready']) { await g.say(l); await g.wait(14); }
    assert.equal(g.session.phase, 'set');
    assert.equal(g.session.step.ex, 'row');
  }
});

test('Q: Others talk about being stuck. Does the laptop leave my rest alone?', async () => {
  for (const line of ["I'm stuck on what to eat", 'we got stuck in traffic', "it's stuck", 'he is stuck at work']) {
    const g = await at('rest', { room: true });
    await g.say(line);
    await g.wait(4);
    assert.equal(g.session.stillFrom, null, line);
  }
});

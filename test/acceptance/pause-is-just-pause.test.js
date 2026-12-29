/** W-strength: one word stops everything and one carries it on, and the coach never asks why (ADR 0118). Lines made up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';

const ROWS = { name: 'S', items: [{ ex: 'row', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] };

/** A lifter somewhere in the workout, on the phone or at the laptop, with nobody's key. */
async function at(where, room) {
  const g = gym({ workout: ROWS, room, key: null });
  await g.wait(24);
  if (where === 'before the first set') return g;
  await g.say('ready'); await g.wait(18);
  if (where === 'in a rest') { await g.say('done'); await g.wait(12); }
  return g;
}

for (const room of [false, true]) {
  const by = room ? 'laptop' : 'phone';
  for (const where of ['in a set', 'in a rest']) for (const stop of ['pause', 'stop']) for (const go of ['carry on', 'ready']) {
    test(`Q: ${by}, ${where}: I say "${stop}". Does everything stand still for as long as I like, and does "${go}" take me back to where I was?`, async () => {
      const g = await at(where, room), was = [g.session.phase, g.session.i, g.session.log.length], left = g.session.view(g.now()).restLeftSec;
      await g.say(stop); await g.wait(1);
      assert.notEqual(g.session.stillFrom, null);
      assert.equal(g.last(), 'Paused. Say carry on.', 'and no question about it');
      await g.wait(900);
      assert.deepEqual([g.session.phase, g.session.i, g.session.log.length], was, 'a quarter of an hour later');
      await g.say(go); await g.wait(1);
      assert.equal(g.session.stillFrom, null);
      assert.deepEqual([g.session.phase, g.session.i, g.session.log.length], was);
      if (where === 'in a rest') assert.ok(Math.abs(g.session.view(g.now()).restLeftSec - left) <= 6, 'the rest has the time it had');
    });
  }
  test(`Q: ${by}, before the first set: I say "pause" and take my time. Does anything begin before I say ready?`, async () => {
    for (const stop of ['pause', 'stop']) {
      const g = await at('before the first set', room);
      await g.say(stop); await g.wait(900);
      assert.equal(g.session.phase, 'ready', stop);
      await g.say('ready'); await g.wait(1);
      assert.equal(g.session.phase, 'set', stop);
    }
  });
  test(`Q: ${by}: I grumble in the middle of it all. Does the coach leave the reason to me, and the workout alone?`, async () => {
    for (const where of ['in a set', 'in a rest']) for (const line of ['help', "I'm stuck", 'my shoulder hurts', 'I feel dizzy', 'I dropped it']) {
      const g = await at(where, room), was = g.session.phase;
      await g.say(line); await g.wait(2);
      assert.deepEqual([g.session.phase, g.session.stillFrom], [was, null], `${where}: ${line}`);
      assert.doesNotMatch(g.all(), /was that you|are you okay|something hurt|911|i[\u2019']m fine/i, `${where}: ${line}`);
      if (was !== 'rest') continue;
      await g.say('ready'); await g.wait(2);
      if (g.session.phase === 'rest') { await g.say('ready'); await g.wait(2); } // early in a rest it says how long is left, and takes the second one
      assert.equal(g.session.phase, 'set', `"ready" is all it takes after ${line}`);
    }
  });
}

test('Q: I mention that something hurts, with Claude on. Do those words stay on my phone?', async () => {
  const sent = [];
  for (const room of [false, true]) for (const line of ['my shoulder hurts', 'I feel dizzy', "the room's spinning", "my heart's racing and it won't slow down"]) {
    const g = gym({ workout: ROWS, room, key: 'k' });
    await g.wait(24); await g.say('ready'); await g.wait(12);
    await g.say(line); await g.wait(6); // in the set
    await g.say('coach done'); await g.wait(12);
    await g.say(`coach ${line}`); await g.wait(6);
    await g.say('coach why do we do rows'); await g.wait(6);
    sent.push(...g.calls.map((c) => JSON.stringify(c.body)));
  }
  assert.ok(sent.length >= 8, 'the question went');
  assert.doesNotMatch(sent.join(' '), /shoulder hurts|dizzy|spinning|racing/);
});

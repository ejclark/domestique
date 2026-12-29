/**
 * "Everything has to be available through the voice" (Dec 28): after Start the phone lies untouched. Every control of a workout is said,
 * in the words a person would use, to the coach as the phone runs it (tools/rehearse/by-voice.mjs). Red on 79bb82d: many rows had a line that
 * did nothing or something else, and "take a rep off" kept the set as one rep.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { all, at, tryLine, unlisted } from '../../tools/rehearse/by-voice.mjs';
import { gym } from '../strength/buddy-gym.js';
import { parseHeard } from '../../src/strength/heard.js';
import { poundsBy, repsBy } from '../../src/strength/by-steps.js';

test('Q: Can I do with a word whatever a button on the screen does? Every control, every way of saying it', async () => {
  const bad = (await all()).flatMap((r) => r.lines.filter((l) => !l.ok).map((l) => `${r.moment}, ${r.what}: "${l.line}" -> ${l.acts.join(',')} ${l.said}`));
  assert.deepEqual(bad, []);
});

test('Q: Was a button added that nobody can say?', () => assert.deepEqual(unlisted(), []));

test('Q: I say "one rep less". Is the set ever kept as one rep?', async () => {
  for (const [line, by] of [['one rep less', -1], ['take a rep off', -1], ['one less rep', -1], ['minus one', -1], ['add a rep', 1]]) {
    const { g } = await at('rest');
    const { reps } = g.session.log.at(-1);
    await g.say(line);
    await g.wait(2);
    assert.equal(g.session.log.at(-1).reps, reps + by, line);
  }
});

test('Q: Five pounds means five pounds, up and down, before the first set and in a rest; back takes it back', async () => {
  for (const moment of ['ready', 'rest']) for (const [line, lb] of [['five pounds lighter', 20], ['go up five', 30], ['take ten pounds off', 15], ['bump it up five pounds', 30]]) {
    const { g } = await at(moment);
    const now = () => (g.session.phase === 'rest' ? g.session.next : g.session.step).weight;
    await g.say(line);
    await g.wait(2);
    if (g.limits.open) { await g.wait(5); await g.say('yes'); await g.wait(2); } // a big step up is asked about first
    assert.equal(now(), lb, `${moment}: ${line}`);
    await g.wait(8);
    await g.say('go back');
    await g.wait(2);
    assert.equal(now(), 25, `${moment}: ${line}, back`);
  }
});

test('what could be pounds or reps, or is somebody muttering in a set, changes neither', async () => {
  for (const t of ['5 less', '5 more', 'add 5', 'one more rep', '2 more', 'take 5', '5 pounds', 'drop it to 20', 'lower the weight to 15', 'go up to 30 pounds', 'down', 'up', 'one', 'take one']) {
    assert.equal(poundsBy(t), null, t);
    assert.ok(!['poundsby', 'repsby'].includes(parseHeard(t)?.type), t);
  }
  assert.equal(repsBy('one more'), null);
  assert.ok((await tryLine('set', 'another ten pounds', ({ before, after }) => before.next === after.next && after.phase === 'set')).ok);
  assert.ok((await tryLine('set', 'one less', ({ before, after }) => before.sets === after.sets && after.phase === 'set')).ok);
});

test('Q: "End the workout here?" I say not yet, or never mind. Is it still on? And "end it" ends it', async () => {
  for (const line of ['not yet', 'never mind', 'hold on']) assert.ok((await tryLine('ending', line, ({ after }) => !after.ending && after.phase === 'set')).ok, line);
  assert.ok((await tryLine('ending', 'end it', ({ after }) => after.phase === 'done')).ok);
});

test('Q: I tell it my reps after a warm-up. Does it take them for a weight, or for the set before?', async () => {
  const g = gym({ key: null, warmup: true, workout: { name: 'W', items: [{ ex: 'db-bench', sets: 2, low: 8, high: 12, reps: 10, weight: 50 }] } });
  await g.wait(20);
  await g.say('ready');
  await g.wait(45);
  await g.say('done');
  await g.wait(6);
  assert.equal(g.session.log.at(-1).kind, 'warmup');
  const weight = g.session.next.weight;
  for (const line of ['I got eight', 'eight reps', 'I did 9']) {
    const from = g.now();
    await g.say(line);
    await g.wait(4);
    assert.ok(g.since(from).includes("That was a warm-up, so it isn't counted."), line);
  }
  assert.equal(g.session.next.weight, weight);
});

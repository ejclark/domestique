/** The end of a workout with the coach on: it asks how hard it was, hears the number, says what follows, and lets them turn it down. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../buddy-gym.js';
import { LESS_LINE } from '../../../src/strength/finish/hard.js';

const ONE = { name: 'S', items: [{ ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 20 }] };
/** One set done, and its answer: the coach is at its goodbye. */
async function ended({ two = false } = {}) {
  const did = { rated: [], full: 0 }, g = gym({ workout: ONE }), { finished } = g.buddy;
  g.buddy.finished = (line) => finished.call(g.buddy, line, { rate: (n) => { did.rated.push(n); return { kept: true, two: two && n >= 9 }; }, full: () => { did.full += 1; } });
  await g.wait(12);
  await g.say('ready');
  await g.wait(50);
  await g.say('done');
  await g.wait(12);
  await g.say('two left');
  await g.wait(16);
  assert.equal(g.session.phase, 'done', g.all());
  return { g, did };
}

test('it asks how hard it was, says the number back, and then what should change', async () => {
  const { g, did } = await ended();
  assert.match(g.last(), /^1 set in .* How hard was it, 1 to 10\?$/);
  await g.wait(9);
  await g.say('um, about a seven');
  await g.wait(4);
  assert.deepEqual(did.rated, [7]);
  assert.equal(g.last(), '7. Anything to change next time?');
  await g.wait(4);
  await g.say('no, eight');
  await g.wait(4);
  assert.deepEqual(did.rated, [7, 8], 'a slip is put right by saying the right one');
});

test('two very hard ones: it says why the next one is shorter, and "keep it full" keeps it', async () => {
  const { g, did } = await ended({ two: true });
  await g.wait(9);
  await g.say('nine');
  await g.wait(3);
  assert.match(g.last(), /^9\. Two very hard ones in a row, so your next workout is one set less of each lift\. Or say keep all sets\.$/);
  await g.wait(9);
  await g.say('keep it full');
  await g.wait(3);
  assert.equal(did.full, 1);
  assert.match(g.last(), /^All your sets, then\./);
});

test('what they would change goes where it always went, numbers and all; and no answer hangs up', async () => {
  const { g, did } = await ended();
  await g.wait(9);
  await g.say('make the rests twenty seconds longer next time');
  await g.wait(6);
  assert.deepEqual(did.rated, []);
  assert.match(g.log.workouts[0].feedback[0].text, /twenty seconds longer/);
  await g.wait(30);
  assert.equal(g.stopped, 1);
});

test('before a workout that is shorter for it: said once, and "keep it full" lays it out again', async () => {
  let full = 0;
  const g = gym({ workout: ONE, check: () => ({ asks: false, less: LESS_LINE, onFull: () => { full += 1; }, onUsual() {}, onEasy() {} }) });
  await g.wait(3);
  assert.ok(g.all().includes(LESS_LINE), g.all());
  await g.wait(12);
  await g.say('keep it full');
  await g.wait(4);
  assert.equal(full, 1);
  assert.match(g.last(), /^All your sets, then\. First up/);
  assert.equal(g.session.phase, 'ready', 'and it waits for ready');
});

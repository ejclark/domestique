/** The end of a workout with the coach on: it asks how hard it was and hears the number. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../buddy-gym.js';
import { liveLine } from '../../../src/strength/buddy-ui.js';

const ONE = { name: 'S', items: [{ ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 20 }] };
/** One set done, and its answer: the coach is at its goodbye. */
async function ended() {
  const did = { rated: [] }, g = gym({ workout: ONE }), { finished } = g.buddy;
  g.buddy.finished = (line) => finished.call(g.buddy, line, { rate: (n) => { did.rated.push(n); return { kept: true }; }, rated: () => did.rated.length > 0 });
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
  assert.equal(liveLine(g.buddy.view(), 'listening').title, 'How hard, 1 to 10?', 'the screen asks what the voice asks');
  await g.wait(9);
  await g.say('um, about a seven');
  await g.wait(4);
  assert.deepEqual(did.rated, [7]);
  assert.equal(g.last(), '7. Anything to change next time?');
  assert.equal(liveLine(g.buddy.view(), 'listening').title, 'Anything to change next time?');
  await g.wait(4);
  await g.say('no, eight');
  await g.wait(4);
  assert.deepEqual(did.rated, [7, 8], 'a slip is put right by saying the right one');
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

test('a set nobody spoke for: "I got six" puts it right, and a bare number still says how hard it was', async () => {
  const { g, did } = await ended();
  const fixed = [];
  Object.assign(g.buddy.how, { open: () => (fixed.length ? null : { i: 0, reps: 10 }), fix: (i, reps) => { fixed.push([i, reps]); return true; } });
  await g.wait(9);
  await g.say('I got six');
  await g.wait(4);
  assert.deepEqual([fixed, did.rated], [[[0, 6]], []]);
  assert.equal(g.last(), 'Got it.');
  await g.say('seven');
  await g.wait(4);
  assert.deepEqual([fixed.length, did.rated], [1, [7]]);
});

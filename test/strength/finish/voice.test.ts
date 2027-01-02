/** The end of a workout with the coach on: it asks how hard it was and hears the number. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../buddy-gym.ts';
import { liveLine } from '../../../src/strength/buddy-ui.ts';
import { WORDS } from '../../../src/strength/not-counted.ts';

const ONE = { name: 'S', items: [{ ex: 'curl', sets: 1, low: 8, high: 12, reps: 10, weight: 20 }] };
const BYE = 'Good work. Tomorrow is bench and row.';
/** Not counted, the same day is up again. */
const AGAIN = 'Good work. Next up is bench and row.';
/** One set done, and its answer: the coach is at its goodbye. */
async function ended() {
  const did: { rated: number[], not?: number } = { rated: [] }, g = gym({ workout: ONE }), { finished } = g.buddy;
  g.buddy.finished = (line) => finished.call(g.buddy, line, { rate: (n) => { did.rated.push(n); return { kept: true }; }, rated: () => did.rated.length > 0 || did.not, not: async (on) => { did.not = on; return true; } }, () => (did.not ? AGAIN : BYE));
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

test('it asks how hard it was, says the number back, and the goodbye is the last thing they hear; what should change is still asked on the screen and heard', async () => {
  const { g, did } = await ended();
  assert.match(g.last(), /^1 set in .* How hard was it, 1 to 10\?$/);
  assert.equal(liveLine(g.buddy.view(), 'listening').title, 'How hard, 1 to 10?', 'the screen asks what the voice asks');
  await g.wait(9);
  await g.say('um, about a seven');
  await g.wait(4);
  assert.deepEqual(did.rated, [7]);
  assert.equal(g.last(), `7. ${BYE}`);
  assert.equal(liveLine(g.buddy.view(), 'listening').title, 'Anything to change next time?');
  await g.wait(4);
  await g.say('no, eight');
  await g.wait(4);
  assert.deepEqual(did.rated, [7, 8], 'a slip is put right by saying the right one');
  assert.equal(g.last(), '8. Good work.', 'and tomorrow is not said twice');
});

test('what they would change goes where it always went, numbers and all; and no answer hangs up', async () => {
  const { g, did } = await ended();
  await g.wait(9);
  await g.say('make the rests twenty seconds longer next time');
  await g.wait(6);
  assert.deepEqual(did.rated, []);
  assert.ok(g.log.workouts[0].lines.some(([, , d]) => /twenty seconds longer/.test(d.text) && d.about === 'after the workout'));
  await g.wait(45);
  assert.equal(g.last(), BYE);
  assert.equal(g.stopped, 1);
});

test('a tap on the number gets the goodbye too, and so does a no', async () => {
  const tap = await ended();
  await tap.g.wait(9);
  tap.did.rated.push(6);
  await tap.g.wait(3);
  assert.equal(tap.g.last(), BYE);
  const no = await ended();
  await no.g.wait(9);
  await no.g.say('no thanks');
  await no.g.wait(8);
  assert.equal(no.g.last(), BYE);
  assert.equal(no.g.stopped, 1);
});

test('a set nobody spoke for: "I got six" puts it right, and a bare number still says how hard it was', async () => {
  const { g, did } = await ended();
  const fixed = [];
  Object.assign(g.buddy.how, { open: () => (fixed.length ? null : { i: 0, reps: 10 }), fix: (i, reps) => { fixed.push([i, reps]); return { next: null }; }, log: () => [{ kind: 'work', ex: 'curl', set: 1, reps: 10 }] });
  await g.wait(9);
  await g.say('I got six');
  await g.wait(4);
  assert.deepEqual([fixed, did.rated], [[[0, 6]], []]);
  assert.equal(g.last(), 'Curl, set 1: 6 reps.');
  await g.say('seven');
  await g.wait(4);
  assert.deepEqual([fixed.length, did.rated], [1, [7]]);
});

test('"Don’t count this workout" at the end: how hard it was is not asked any more, and what comes next is told as it is now', async () => {
  const { g, did } = await ended();
  await g.wait(9);
  await g.say('don’t count this workout');
  await g.wait(12);
  assert.equal(did.not, true);
  assert.equal(g.last(), `${WORDS.kept} ${AGAIN}`);
  assert.equal(liveLine(g.buddy.view(), 'listening').title, 'Anything to change next time?');
  await g.wait(20);
  assert.equal(g.all().match(/Good work/g).length, 1, 'said once');
});

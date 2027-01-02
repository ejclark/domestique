/** A weight for today, said while "What do you usually lift?" is still open: each answer lays the workout out again, and the weight has to outlive it. Made-up numbers and lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advance, bench, said, say, toTheEnd, toUsual } from './page-voice.ts';

test('Q: "I said make it 30, and went on with what I usually lift." The bench stays at 30, and so does what was heard beside it', async () => {
  await toUsual();
  assert.match(said.at(-1), /^What do you usually lift/);
  await say('bench 40'); await advance(3000);
  await say('something feels off'); await advance(3000);
  await say('make it 30'); await advance(6000);
  assert.match(said.at(-1), /^Bench press, 30 pounds each hand/);
  await say('curl 20'); await advance(6000); // another lift named: the bench was named before its 30, and that is over
  await say('thats all'); await advance(15000);
  assert.ok(said.some((l) => /First up, bench press, 15 pounds each hand/.test(l)), `warmed up for 30: ${said.slice(-4).join('\n')}`);
  assert.equal(await toTheEnd(), 'finished');
  assert.deepEqual(bench(), [30, 'hold'], 'lifted at 30, and in doubt the lower weight stays');
});

/** A weight for today, said while "What do you usually lift?" is still open: the answer to that lays the workout out again, and the weight has to outlive it. Made-up numbers and lines. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readyWhenTaught } from './page-dom.ts';
import { $, advance, bench, said, say, toTheEnd } from './page-voice.ts';

test('Q: "I said make it 30, and then that I\'m not sure what I usually lift." The bench stays at 30, and so does what was heard beside it', async () => {
  $('start').click(); await advance(1000);
  readyWhenTaught(mock); await advance(12000);
  await say('nothing hurts'); await advance(12000);
  assert.match(said.at(-1), /^What do you usually lift/);
  await say('something feels off'); await advance(3000);
  await say('make it 30'); await advance(6000);
  assert.match(said.at(-1), /^Bench press, 30 pounds each hand/);
  await say('not sure'); await advance(15000);
  assert.ok(said.some((l) => /First up, bench press, 15 pounds each hand/.test(l)), `warmed up for 30: ${said.slice(-4).join('\n')}`);
  assert.equal(await toTheEnd(), 'finished');
  assert.deepEqual(bench(), [30, 'hold'], 'lifted at 30, and in doubt the lower weight stays');
});

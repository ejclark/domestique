/** A light day by voice on the page itself, and what is told on its finish page afterwards: the saved weight follows (ADR 0157). Made-up numbers and lines. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readyWhenTaught } from './page-dom.ts';
import { $, advance, bench, said, say, toTheEnd } from './page-voice.ts';


test('Q: "Make it 30", three sets, done. "My shoulder was acting up, though." The usual weight was coming back, and the finish page takes that back', async () => {
  $('start').click(); await advance(1000);
  readyWhenTaught(mock); await advance(12000);
  if (!$('ask-box').hidden) { await say('nothing hurts'); await advance(12000); }
  await say('not sure'); await advance(15000);
  for (let n = 0; n < 12 && !/bench/i.test($('exercise').textContent); n += 1) { $('skip').click(); await advance(1000); }
  await say('make it 30'); await advance(9000);
  assert.ok(said.some((l) => /30 pounds.*35 again next time/.test(l)), said.slice(-4).join('\n'));
  assert.equal(await toTheEnd(), 'finished');
  assert.deepEqual(bench(), [35, 'light']);
  await advance(15000);
  await say('my shoulder was acting up on the bench'); await advance(3000);
  assert.deepEqual(bench(), [30, 'hold']);
  assert.doesNotMatch($('summary').textContent, /Back to 35/);
});

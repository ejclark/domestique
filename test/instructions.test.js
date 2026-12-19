/** Workout panel words: the instruction now, the next step, when it's brought forward. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { doLine, nextLine, soonMs } from '../src/instructions.js';

test('the instruction says what to do with the band', () => {
  assert.equal(doLine('work', 'power', 212, 235), 'Hold 212–235 W');
  assert.equal(doLine('rest', 'power', 100, 140), 'Under 140 W'); // a ceiling, the target the voice says (r2-2b)
  assert.equal(doLine('steady', 'hr', 145, 160), 'Hold 145–160 bpm');
});

test('the next step comes with its length and band', () => {
  const rest = { kind: 'rest', rep: 1, ms: 180000 };
  assert.match(nextLine(rest, 5, 'power', 200), /^Next · Rest · 3 min at \d+–\d+ W$/);
  assert.equal(nextLine(null, 5, 'power', 200), 'Next · Finish');
  assert.match(nextLine(rest, 5, 'power', 200, 34000), /^Rest in 0:34 · \d+–\d+ W$/);
  assert.equal(nextLine(null, 5, 'power', 200, 5000), 'Finish in 0:05');
});

test('the next step is brought forward 10 s out, sooner in the quick demo', () => {
  assert.equal(soonMs(1), 10000);
  assert.equal(soonMs(0.2), 4000);
});

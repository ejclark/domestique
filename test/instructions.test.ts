/** Workout panel words: the instruction now, the next step, when it's brought forward. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { doLine, nextLine, soonMs } from '../src/instructions.ts';

test('the instruction says what to do with the band', () => {
  assert.equal(doLine('work', 'power', 212, 235), 'Hold 212–235 W');
  assert.equal(doLine('rest', 'power', 100, 140), 'Under 140 W'); // a ceiling, the target the voice says (r2-2b)
  assert.equal(doLine('steady', 'hr', 145, 160), 'Hold 145–160 bpm');
});

test('the next step comes with its length and band', () => {
  const rest = { kind: 'rest' as const, rep: 1, ms: 180000 };
  assert.equal(nextLine(rest, 5, 'power', 200), 'Rest · 3 min under 110 W'); // a rest's ceiling, as the panel and voice say it
  assert.equal(nextLine(null, 5, 'power', 200), 'Finish'); // the page labels the line Next
  assert.equal(nextLine(rest, 5, 'power', 200, 34000), 'Rest in 0:34 · under 110 W');
  assert.equal(nextLine(null, 5, 'power', 200, 5000), 'Finish in 0:05');
});

test('the next step is brought forward 10 s out, sooner in the quick demo', () => {
  assert.equal(soonMs(1), 10000);
  assert.equal(soonMs(0.2), 4000);
});

test('a step length reads in seconds under 2 min unless whole minutes, both sides of each edge', () => {
  const at = (ms) => nextLine({ kind: 'work', rep: 1, ms }, 5, 'power', 200).match(/· (.+) at/)[1];
  assert.equal(at(35000), '35 s');
  assert.equal(at(60000), '1 min');
  assert.equal(at(119000), '119 s');
  assert.equal(at(120000), '2 min');
  assert.equal(at(150000), '2:30'); // not "3 min": the other views say 2:30 of the same step (ADR 0148)
  assert.equal(at(34600), '35 s');
});

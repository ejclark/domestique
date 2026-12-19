import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHeard } from '../../src/strength/heard.js';

test('done words', () => {
  for (const t of ['done', 'Done.', "I'm done", 'finished', 'next']) assert.deepEqual(parseHeard(t), { type: 'done' }, t);
});

test('reps left in the tank, as words or digits', () => {
  assert.deepEqual(parseHeard('two'), { type: 'rir', n: 2 });
  assert.deepEqual(parseHeard('3'), { type: 'rir', n: 3 });
  assert.deepEqual(parseHeard('none'), { type: 'rir', n: 0 });
  assert.deepEqual(parseHeard('maybe one'), { type: 'rir', n: 1 });
  assert.deepEqual(parseHeard('four'), { type: 'rir', n: 4 });
});

test('rest controls', () => {
  assert.deepEqual(parseHeard('skip'), { type: 'skip' });
  assert.deepEqual(parseHeard('more time'), { type: 'more' });
});

test('noise is ignored', () => {
  assert.equal(parseHeard(''), null);
  assert.equal(parseHeard('hello there'), null);
  assert.equal(parseHeard(null), null);
  assert.equal(parseHeard('7'), null);
});

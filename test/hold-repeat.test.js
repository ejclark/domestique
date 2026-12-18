/** Hold-to-repeat timing: a pause, then faster and faster, never below the floor. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { repeatDelay, HOLD } from '../src/hold-repeat.js';

test('repeatDelay: pause first, then speeds up to a floor', () => {
  assert.equal(repeatDelay(0), HOLD.delay);
  assert.equal(repeatDelay(1), HOLD.start);
  assert.ok(repeatDelay(5) < repeatDelay(2));
  assert.equal(repeatDelay(100), HOLD.fastest);
  let total = HOLD.delay;
  for (let n = 1; n < 40; n++) total += repeatDelay(n);
  assert.ok(total < 3500, `40 steps take ${total} ms`);
});

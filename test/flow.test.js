import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowLevel } from '../src/flow.js';

test('the wind picks up as the effort climbs toward and past the target', () => {
  assert.equal(flowLevel(null, 200), '0');
  assert.equal(flowLevel(120, 200), '1');
  assert.equal(flowLevel(170, 200), '2');
  assert.equal(flowLevel(205, 200), '3');
  assert.equal(flowLevel(260, 200), '4');
  assert.equal(flowLevel(150, null), '0');
});

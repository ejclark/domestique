/** Tests for the Adjust panel's band width steps. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resizeBand } from '../src/coach-ui.js';

test('wider and narrower keep the band centered', () => {
  assert.deepEqual(resizeBand('hr', 145, 160, 1), [144, 161]);
  assert.deepEqual(resizeBand('hr', 145, 160, -1), [146, 159]);
  assert.deepEqual(resizeBand('power', 140, 170, 1), [135, 175]);
});

test('a band never gets narrower than the minimum', () => {
  assert.deepEqual(resizeBand('hr', 150, 156, -1), [150, 156]);
  assert.deepEqual(resizeBand('power', 150, 170, -1), [150, 170]);
});

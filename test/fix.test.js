/** Tests for the shared fix words (screen and voice). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixHint, spokenFix } from '../src/fix.js';

test('spoken fix: a spin when it lands in range, else the resistance', () => {
  assert.equal(spokenFix(200, 90, 212, 240), 'Spin 5 rpm faster, or add resistance.');
  assert.equal(spokenFix(150, 100, 212, 240), 'Add resistance.');
  assert.equal(spokenFix(400, 75, 212, 240), 'Ease the resistance.');
  assert.equal(spokenFix(225, 90, 212, 240), '');
  assert.equal(spokenFix(200, null, 212, 240), '');
  assert.equal(fixHint(260, 92, 212, 240), '7 rpm slower, or ease resistance');
});

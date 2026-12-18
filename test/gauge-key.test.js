/** Tests for the gauge key's rows (src/gauge-key.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { keyRows } from '../src/gauge-key.js';

test('the key follows the lead: power outside, heart rate inside', () => {
  const rows = keyRows('power');
  assert.equal(rows[0].title, 'Power now');
  assert.match(rows[0].text, /zones 1 to 7.*watts/);
  assert.equal(rows[3].title, 'Heart rate');
  assert.match(rows[3].text, /zones 1 to 5/);
});

test('when heart rate leads the rings swap in the key too', () => {
  const rows = keyRows('hr');
  assert.match(rows[0].text, /heart rate zones 1 to 5.*bpm/);
  assert.equal(rows[3].title, 'Power');
});

test('every part of the dial has one row and a picture', () => {
  const pics = keyRows('power').map((r) => r.pic);
  assert.deepEqual(pics, ['zones-outer', 'target', 'gap', 'zones-inner', 'cadence', 'next']);
});

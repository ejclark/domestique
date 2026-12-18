import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickTheme, nextPick } from '../src/theme.js';

test('a hand pick wins over everything', () => {
  assert.equal(pickTheme('day', 'dark', 23), 'day');
  assert.equal(pickTheme('night', 'light', 12), 'night');
});

test('auto follows the phone, then the clock', () => {
  assert.equal(pickTheme('auto', 'dark', 12), 'night');
  assert.equal(pickTheme('auto', 'light', 23), 'day');
  assert.equal(pickTheme('auto', null, 12), 'day');
  assert.equal(pickTheme('auto', null, 19), 'night');
  assert.equal(pickTheme('auto', null, 6), 'night');
  assert.equal(pickTheme('auto', null, 7), 'day');
});

test('the clock tap cycles auto, day, night', () => {
  assert.equal(nextPick('auto'), 'day');
  assert.equal(nextPick('day'), 'night');
  assert.equal(nextPick('night'), 'auto');
});

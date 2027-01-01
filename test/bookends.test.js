/** Tests for the spoken bookends: the fixed opening and closing lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, freeStartLine, workoutStartLead, closingLine } from '../src/bookends.js';
import { Coach } from '../src/coach.js';

test('opening words come first and are the same for both kinds of ride', () => {
  assert.ok(freeStartLine('power', '1 to 2').startsWith(OPENING + ' '));
  assert.ok(workoutStartLead('Quick demo. ').startsWith(OPENING + ' '));
  assert.equal(workoutStartLead(), OPENING + ' ');
});

test('free ride names the band by the coach mode', () => {
  assert.match(freeStartLine('hr', '140 to 150'), /heart rate 140 to 150\.$/);
  assert.match(freeStartLine('power', '150 to 180 watts'), /Hold 150 to 180 watts\.$/);
});

test('a free ride opens with the coach\'s own band, and says its unit once', () => { // it was handed a band of the test's own, and said "watts watts" on every free ride
  const said = (mode, low, high) => { const c = new Coach(); c.setBand(mode, low, high); return freeStartLine(mode, c.bandText()); };
  assert.equal(said('power', 150, 180), 'Rolling. Hold 150 to 180 watts.');
  assert.equal(said('hr', 140, 150), 'Rolling. Keep your heart rate 140 to 150.');
});

test('closing always starts with Ride done, and says nothing the screen shows', () => {
  for (const h of ['Endurance ride', 'Harder than threshold']) assert.equal(closingLine(h), `Ride done. ${h}.`);
  for (const h of [null, '']) assert.equal(closingLine(h), 'Ride done.');
});

/** Tests for the spoken bookends: the fixed opening and closing lines. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, CLOSING, freeStartLine, workoutStartLead, closingLine } from '../src/bookends.js';

test('opening words come first and are the same for both kinds of ride', () => {
  assert.ok(freeStartLine('power', '1 to 2').startsWith(OPENING + ' '));
  assert.ok(workoutStartLead('Quick demo. ').startsWith(OPENING + ' '));
  assert.equal(workoutStartLead(), OPENING + ' ');
});

test('free ride names the band by the coach mode', () => {
  assert.match(freeStartLine('hr', '140 to 150'), /Heart rate band 140 to 150\.$/);
  assert.match(freeStartLine('power', '150 to 180'), /Power band 150 to 180\.$/);
});

test('closing always starts with Ride done and ends with the fixed close', () => {
  for (const h of [null, '', 'Endurance ride', 'All-out ride, harder than threshold']) {
    const line = closingLine(h);
    assert.ok(line.startsWith('Ride done. '));
    assert.ok(line.endsWith(CLOSING));
  }
  assert.equal(closingLine(''), 'Ride done. Your summary is ready.');
});

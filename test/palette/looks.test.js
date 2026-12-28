/** The colors have to work for everybody who looks at them (tools/palette/check.mjs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, measure } from '../../tools/palette/check.mjs';

test('Q1 can everybody read each look, and tell finished, press this, working on it and needs you apart?', () => {
  for (const [name, look] of Object.entries(LOOKS)) assert.deepEqual(measure(look).short, [], name);
});

test('Q2 a paint that goes gray for some eyes, or a warning as bright as the paint, is refused', () => {
  const look = LOOKS['lights-on-green'];
  assert.match(measure({ ...look, finished: '#3bbd92' }).short.join('; '), /color left in the paint, deutan/);
  assert.match(measure({ ...look, warn: '#a8d936' }).short.join('; '), /finished and warn/);
  assert.match(measure({ ...look, finished: '#b3261e' }).short.join('; '), /the paint on the page, protan/);
});

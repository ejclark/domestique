/**
 * F-71 with P-344 (picture riders on the deploy shot, older strap-only
 * rider): with Start on top and green, the one thing left that made riders
 * second-guess was the Preflight head still saying "1 of 2 ready" in the
 * caution colour.
 * Q1 (held-out, paraphrased) only a strap, can I ride: the Preflight head says
 *    the ride is ready with heart rate only, in the go colour, when what's in
 *    hand is enough; pedals paired but asleep still say they have no numbers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readiness } from '../../src/preflight.js';
import { startScreen } from '../../tools/ux-eval/screens.mjs';

test('Q1 strap only: the Preflight head says ready with heart rate only, in the go colour', () => {
  assert.equal(readiness({ hr: 'live', power: 'off' }).summary, 'Ready with heart rate only');
  assert.equal(readiness({ hr: 'off', power: 'live' }).summary, 'Ready with power only');
  assert.equal(readiness({ hr: 'live', power: 'quiet' }).summary, 'Power pedals: no numbers', 'asleep pedals still flag');
  assert.equal(readiness({ hr: 'live', power: 'connecting' }).summary, '1 of 2 ready');
  assert.match(startScreen({ hr: 'live', power: 'off', profile: 'new' }).screen, /^Preflight {3}Ready with heart rate only$/m);
  const css = readFileSync(new URL('../../start.css', import.meta.url), 'utf8');
  assert.match(css, /\.preflight\[data-enough="true"\] \.pf-summary \{ color: var\(--ok\); \}/);
});

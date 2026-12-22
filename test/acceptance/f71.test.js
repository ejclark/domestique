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

// P-347 (picture riders on the F-71 shot): a heart-rate-only rider asked to cut the small print above Start
// and the FTP talk under it. Q2 Steady's line says the band and how to change it, once, with no "coached by"
// repeat (the band names the metric; the guesses sit under Start). Q3 under Start, a heart-rate-only rider
// reads only the number their ride uses; a rider with power keeps both.
test('P-347 Q2 Steady says the band it holds, short, and a tap changes it', async () => {
  const { targetLine } = await import('../../src/start-steps.js');
  const { PLANS } = await import('../../src/plan.js');
  const o = { plan: PLANS.steady, ftp: 200, maxHr: 190, own: { power: false, hr: false } };
  assert.deepEqual(targetLine({ ...o, mode: 'hr', band: { low: 145, high: 160 } }), { main: 'Hold 145\u2013160 bpm', from: 'The effort you set. Tap to change it', page: 'prefs', at: 'band-low' });
  assert.equal(targetLine({ ...o, mode: 'power', band: { low: 140, high: 170 } }).main, 'Hold 140\u2013170 W');
});

test('P-347 Q3 a heart-rate-only rider reads only the number the ride uses', async () => {
  const { guessNote } = await import('../../src/preflight.js');
  const own = { power: false, hr: false };
  assert.equal(guessNote({ ftp: 200, maxHr: 190, own }, { hrOnly: true }), 'Max heart rate 190 is a guess');
  assert.equal(guessNote({ ftp: 200, maxHr: 185, own: { power: false, hr: true } }, { hrOnly: true }), '', 'a number of theirs is a setting, not a check');
  assert.equal(guessNote({ ftp: 200, maxHr: 190, own }), 'FTP 200 W and max heart rate 190 are guesses', 'with power, both');
  const s = startScreen({ hr: 'live', power: 'off', profile: 'new' }).screen;
  assert.doesNotMatch(s.slice(0, s.indexOf('After tapping')), /FTP/, 'no FTP on the screen itself');
});

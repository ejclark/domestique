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
test('P-347 Q2 Steady says the band and how to change it, with no coached-by repeat', async () => {
  const { goLine } = await import('../../src/start-steps.js');
  const { PLANS } = await import('../../src/plan.js');
  const own = { power: false, hr: false };
  const hr = goLine({ plan: PLANS.steady, mode: 'hr', ftp: 200, maxHr: 190, own, band: { low: 145, high: 160 } });
  assert.equal(hr, 'Steady · Any length · holds heart rate 145 to 160 bpm. To change it: Settings, Band, before you start, or \u22121% and +1% as you ride');
  const pw = goLine({ plan: PLANS.steady, mode: 'power', ftp: 200, maxHr: 190, own, band: { low: 140, high: 170 } });
  assert.match(pw, /^Steady · Any length · holds power 140 to 170 W\. /);
  assert.match(goLine({ plan: PLANS.vo2, mode: 'hr', ftp: 200, maxHr: 190, own }), /coached by heart rate, max 190 bpm \(a starting guess\)/, 'a workout keeps what it is coached by');
});

test('P-347 Q3 under Start, a heart-rate-only rider reads only the number the ride uses', async () => {
  const { guessNote } = await import('../../src/preflight.js');
  assert.equal(guessNote({ ftp: 200, maxHr: 190, own: { power: false, hr: false } }, { hrOnly: true }), 'Max heart rate 190 is a starting guess, so heart-rate targets may feel off.');
  assert.equal(guessNote({ ftp: 200, maxHr: 185, own: { power: false, hr: true } }, { hrOnly: true }), 'Your max heart rate: 185.');
  assert.match(guessNote({ ftp: 200, maxHr: 190, own: { power: false, hr: false } }), /^FTP 200 W and max heart rate 190 are starting guesses/, 'with power, both');
  const s = startScreen({ hr: 'live', power: 'off', profile: 'new' }).screen;
  const start = s.indexOf('[button: Start with heart rate only]');
  assert.doesNotMatch(s.slice(0, s.indexOf('Preflight')), /FTP/, 'no FTP from the top of the screen to the sensors');
  assert.ok(s.indexOf('Max heart rate 190 is a starting guess') > start);
});

/**
 * W3 first run: a new rider's questions on the way from opening the app to
 * riding, each with its answer key, checked against the words the start
 * screens really show (the same pure functions the page paints with).
 *
 * Rider: has never used a power meter and doesn't know their FTP.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numbersLine, ownNumbers, rowView, readiness } from '../../src/preflight.js';
import { goLine, wordsKey } from '../../src/start-steps.js';
import { PLANS } from '../../src/plan.js';

const store = (obj) => ({ getItem: (k) => (k in obj ? obj[k] : null) });
const fresh = store({});

test('Q1 "Which numbers will the coach use, and are they mine?" A new rider is told they are starting guesses', () => {
  const own = ownNumbers(fresh);
  assert.deepEqual(own, { power: false, hr: false });
  const line = numbersLine({ ftp: 200, maxHr: 190, mode: 'power', own });
  assert.match(line, /FTP 200 W/);
  assert.match(line, /max heart rate 190/);
  assert.match(line, /starting guess/i);
});

test('Q2 "What do I put for FTP if I don\'t know it?" The start screen says what FTP is and how to get one', () => {
  const line = numbersLine({ ftp: 200, maxHr: 190, mode: 'power', own: { power: false, hr: false } });
  assert.match(line, /power you can hold for about an hour/);
  // answer key (sources.js 'ftp-estimate'): from your rides, or 95% of a hard 20 minutes; or keep the guess
  assert.match(line, /Garmin|intervals\.icu/);
  assert.match(line, /20 minutes/);
  assert.match(line, /keep the guess/i);
});

test('Q2b numbers the rider set read as theirs, with no guess warning', () => {
  const own = ownNumbers(store({ 'ride-coach:coach': JSON.stringify({ anchors: { power: 250, hr: 185 }, anchorsAt: {} }) }));
  assert.deepEqual(own, { power: true, hr: true });
  const stamped = ownNumbers(store({ 'ride-coach:coach': JSON.stringify({ anchors: { power: 200, hr: 190 }, anchorsAt: { power: 1 } }) }));
  assert.deepEqual(stamped, { power: true, hr: false });
  const line = numbersLine({ ftp: 250, maxHr: 185, mode: 'power', own });
  assert.doesNotMatch(line, /guess/i);
  assert.match(line, /FTP 250 W/);
});

test('Q3 "What do FTP, load and Z3/Z4/Z5 on these cards mean?" Every term on a card is in the key under them', () => {
  const key = wordsKey().replace(/<[^>]+>/g, ' ');
  assert.match(key, /FTP[^.]*power you can hold for about an hour/);
  assert.match(key, /an hour at FTP scores 100/i);
  const terms = new Set();
  for (const p of Object.values(PLANS)) {
    for (const z of `${p.name} ${p.blurb}`.match(/Z\d/g) ?? []) terms.add(z);
    for (const w of ['tempo', 'sweet spot', 'threshold', 'VO2']) if (`${p.name} ${p.blurb}`.toLowerCase().includes(w.toLowerCase())) terms.add(w);
  }
  assert.ok(terms.size >= 6, `found ${[...terms]}`);
  for (const t of terms) assert.ok(key.toLowerCase().includes(t.toLowerCase()), `key explains ${t}`);
});

test('Q4 "What am I about to ride, on which number?" Step 3 names the number the coach really uses', () => {
  const hr = goLine({ plan: PLANS.steady, mode: 'hr', ftp: 200, maxHr: 190, own: { power: false, hr: false } });
  assert.match(hr, /heart rate/);
  assert.match(hr, /190/);
  assert.doesNotMatch(hr, /FTP/);
  assert.match(hr, /guess/);
  const pw = goLine({ plan: PLANS.vo2, mode: 'power', ftp: 250, maxHr: 185, own: { power: true, hr: true } });
  assert.match(pw, /FTP 250 W/);
  assert.doesNotMatch(pw, /guess/);
});
test('Q5 "My phone says Unavailable. Can I still try it?" The hint points to Show me a ride', () => {
  const v = rowView('hr', 'nobt');
  assert.match(v.hint, /Chrome on Android/);
  assert.match(v.hint, /Show me a ride/);
});

test('Q6 "I have no sensors with me. How do I see a ride?" Step 1 points to Show me a ride while nothing is connected', () => {
  const r = readiness({ hr: 'off', power: 'off', speed: 'off' });
  assert.match(r.summary, /Show me a ride/);
  // once one sensor is live, the rider is pairing: say progress, not the practice ride
  assert.doesNotMatch(readiness({ hr: 'live', power: 'off', speed: 'off' }).summary, /Show me/);
});

test('Q7 "Steady says an effort I set. What will it hold me to, and how do I change it?" Step 3 says the band and the control', () => {
  const line = goLine({ plan: PLANS.steady, mode: 'hr', ftp: 200, maxHr: 190, own: { power: false, hr: false }, band: { low: 145, high: 160 } });
  assert.match(line, /heart rate 145 to 160 bpm/);
  assert.match(line, /\+1%/);
  const pw = goLine({ plan: PLANS.steady, mode: 'power', ftp: 200, maxHr: 190, own: { power: true, hr: true }, band: { low: 140, high: 170 } });
  assert.match(pw, /power 140 to 170 W/);
  // a workout sets its own targets step by step, so no fixed band is promised
  assert.doesNotMatch(goLine({ plan: PLANS.vo2, mode: 'power', ftp: 200, maxHr: 190, own: { power: true, hr: true }, band: { low: 140, high: 170 } }), /140 to 170/);
});

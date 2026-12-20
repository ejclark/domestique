/**
 * F-61 (round 10, held-out hv3-start-02, older rider, ease 3.0; expert
 * start-02 severity 3): a rider with only a heart-rate strap found the start
 * button below the workout cards and zone definitions, and its label told
 * them to wake pedals they don't have.
 * Q1 (held-out, paraphrased) a rider with only a strap asks whether they can
 *    ride and what to press: the button says what the ride uses, "Start with
 *    heart rate only", with no pedal fix on it, and the Power pedals row no
 *    longer pulls focus as the next thing to fix.
 * Q2 Same question, where it sits: the ride and its Start lead, as they do
 *    once every sensor reads, then the sensors that say the strap is enough,
 *    then the workout list, for a new and a returning rider (a re-test with
 *    Start under the sensors: 4 of 4 riders still asked for it on top).
 * Q3 Pedals paired but asleep (tuned start-02) keep the fix on the button:
 *    that rider has pedals, so "spin the cranks" is the answer.
 * Q4 The page does the same: the preflight marks "enough to ride" and the
 *    Ride path puts Start before the workouts only then (Demo and Build &
 *    test untouched).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readiness, enoughToRide } from '../../src/preflight.js';
import { startScreen } from '../../tools/ux-eval/screens.mjs';

const at = (s, re) => s.search(re);

test('Q1 strap only: the button says what the ride uses, with no pedal fix', () => {
  const r = readiness({ hr: 'live', power: 'off', speed: 'off' });
  assert.equal(r.start, 'Start with heart rate only');
  assert.doesNotMatch(r.start, /pedal|crank|spin/i);
  assert.equal(readiness({ hr: 'off', power: 'live' }).start, 'Start with power only', 'and the other way round');
  const s = startScreen({ hr: 'live', power: 'off', profile: 'new' }).screen;
  assert.match(s, /\[button: Start with heart rate only\]/);
  assert.match(s, /\[button: Power pedals — Not connected\]/, 'no next fix on the pedal row: the strap is enough');
  assert.match(startScreen({ hr: 'live', power: 'quiet', profile: 'new' }).screen, /\[button: Power pedals — Asleep — Paired, but quiet\. Spin the cranks\]/, 'asleep pedals keep their fix');
});

test('Q2 strap only: the ride and Start lead, above the sensors, the workout cards and definitions', () => {
  for (const profile of ['new', 'owner']) {
    const s = startScreen({ hr: 'live', power: 'off', profile }).screen;
    const start = at(s, /\[button: Start with heart rate only\]/);
    assert.ok(start < at(s, /Your strap is enough/), `${profile}: the line that says the strap is enough follows`);
    assert.ok(start < at(s, /\[button: Heart rate strap/), `${profile}: before the sensor rows`);
    assert.ok(start < at(s, /\[card/), `${profile}: before the workout cards`);
    assert.ok(start < at(s, /What FTP, load and the zones mean/), `${profile}: before the definitions`);
    assert.ok(at(s, /^Your ride$/m) < start, `${profile}: the ride it starts is named above it`);
  }
});

test('Q3 pedals paired but asleep: the fix stays on the button', () => {
  assert.equal(readiness({ hr: 'live', power: 'quiet' }).start, 'Start without power \u00b7 Pedals asleep: spin the cranks to wake them');
  assert.match(readiness({ hr: 'live', power: 'connecting' }).start, /^Start without power · Pedals not reading/);
  assert.match(readiness({ hr: 'quiet', power: 'live' }).start, /^Start without heart rate · Strap not reading/);
});

test('Q4 enough to ride: the coached sensor reads and another needed one does not', () => {
  assert.equal(enoughToRide({ hr: 'live', power: 'off' }, 'hr'), true);
  assert.equal(enoughToRide({ hr: 'live', power: 'quiet' }, 'hr'), true);
  assert.equal(enoughToRide({ hr: 'off', power: 'live' }, 'power'), true);
  assert.equal(enoughToRide({ hr: 'live', power: 'off' }, 'power'), false, 'coached by power with no power: not enough');
  assert.equal(enoughToRide({ hr: 'live', power: 'live' }, 'hr'), false, 'all set: the usual layout');
  assert.equal(enoughToRide({ hr: 'off', power: 'off' }, 'hr'), false);
  const pf = readFileSync(new URL('../../src/preflight.js', import.meta.url), 'utf8');
  assert.match(pf, /dataset\.enough\s*=/, 'the page marks it on the preflight');
  const css = readFileSync(new URL('../../entry.css', import.meta.url), 'utf8');
  const rule = (sel) => new RegExp(`\\[data-intent="ride"\\]:has\\(#preflight\\[data-enough="true"\\]\\)\\s*${sel}\\s*\\{\\s*order:\\s*(\\d)`).exec(css)?.[1];
  const pre = rule('\\.preflight');
  const go = rule(':is\\(\\.go, main\\.ride, \\.go-numbers\\)');
  const wk = rule('\\.workouts');
  assert.ok(pre && go && wk, 'Ride path orders Start, preflight and workouts');
  assert.ok(+go < +pre && +pre < +wk, `Start ${go} < preflight ${pre} < workouts ${wk}`);
  assert.ok(css.lastIndexOf('data-enough') > css.indexOf(':has(#preflight[data-ready="false"]) main.ride'), 'after the not-ready rule, so it wins the tie');
});

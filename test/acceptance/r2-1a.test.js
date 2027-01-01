/**
 * Round 2, direction 1a (smallest honest fix): four live-ride questions blind
 * riders found hard (test/ux/tasks.json live-03, live-09, live-10, live-11),
 * each with its answer key, written before the change (LESSONS.md). Only
 * existing words change: no new marks, no layout moves. They read the same
 * screen text the blind riders get (tools/ux-eval/screens.mjs).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen } from '../../tools/ux-eval/screens.mjs';
import { zoneBarsSvg } from '../../src/zone-bars.js';
import { meaningOf } from '../../src/zone-style.js';

const main = (screen) => screen.slice(screen.indexOf('[Main panel]'), screen.indexOf('[Effort control]'));

test('Q: How long until this hard part is over? A: 1:20, and the screen says it counts down (live-03)', () => {
  const { screen } = liveScreen({ plan: 'vo2', at: 700, profile: 'new' });
  assert.match(screen, /Interval 1 of 5[^\n]*1:20/, 'the step clock');
  // the coached row names the time left in this step, so "1:20" reads as a countdown, not time done
  assert.match(main(screen), /target Z5 · 1:20 left/);
  // and a hold length ("3–8 min efforts") no longer sits beside the countdown to be read as time to go
  assert.doesNotMatch(main(screen), /3–8 min/);
});

test('step time left: the same clock as the workout panel, only on a step with a target', () => {
  const mean = (o) => zoneBarsSvg({ live: { watts: 223, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, lead: 'power', ...o }).svg.match(/class="tr-mean" data-m="power"[^>]*>([^<]*)</)?.[1];
  // the zone line under the status (F-40): the zone you're in, then the target, then the clock
  assert.equal(mean({ band: { power: [212, 240] }, leftMs: 80999 }), 'now Z5 · target Z5 · 1:21 left'); // to the nearest second, as in every view (ADR 0148)
  assert.equal(mean({ band: { power: [212, 240] }, leftMs: 80400 }), 'now Z5 · target Z5 · 1:20 left');
  assert.equal(mean({ band: { power: [212, 240] }, leftMs: 81000 }), 'now Z5 · target Z5 · 1:21 left');
  assert.equal(mean({ band: { power: [212, 240] } }), 'now Z5 VO2 max · target Z5'); // free ride: no step clock; the zone you're in before a hold length
  assert.equal(mean({ band: { power: [140, 170] }, leftMs: 80000 }), 'target Z2–Z3 · 1:20 left'); // too long with the zone you're in: the clock stays
});

test('Q: It says my heart rate is up 7% at the same power. What does that mean? A: drift from heat or thirst, not a harder effort (live-09)', () => {
  const { screen } = liveScreen({ plan: 'steady', mode: 'hr', at: 900, persona: 'eager', profile: 'new', heart: { driftPct: 38 } });
  assert.match(main(screen), /Drink: heart rate \+7% at the same power/); // action first since r5-b
  // two-digit drift still fits the line (audit: text inside the frame)
  assert.equal(meaningOf('hr', 3, 12.4), 'same power, +12% vs 1st half: drink');
  assert.equal(meaningOf('hr', 3, 4.9), 'hard, lactate likely building'); // under the 5% mark, the zone's meaning as before
});

test('Q: Which zone am I in, and is it the right one? A: power Z5, the target; the heart-rate zone is a guide (live-10)', () => {
  const { screen } = liveScreen({ plan: 'vo2', at: 700, profile: 'new' });
  // the direction first, the zones under it (F-40)
  assert.match(screen, /POWER on target: hold it\nnow Z5 · target Z5 · 1:20 left/);
  // one zone on screen since r5-b: the heart-rate row is a number and a plain word, no zone of its own
  assert.match(main(screen), /HEART RATE\s+very hard, near max/);
  // on a heart-rate step, the other way round
  const hr = zoneBarsSvg({ live: { watts: 150, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { hr: [145, 160], power: [120, 160] }, lead: 'hr' }).svg;
  assert.match(hr, /class="tr-mean" data-m="power" data-plain="true"[^>]*>all-day pace</);
  // no target (a free ride): the other row still gives its plain word
  const free = zoneBarsSvg({ live: { watts: 150, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, lead: 'power' }).svg;
  assert.match(free, /class="tr-mean" data-m="hr"[^>]*>aerobic, steady</);
});

test('Q: Stopped at a light: is the ride clock still counting, does the workout go on? A: clock runs, workout waits (live-11)', () => {
  const { screen } = liveScreen({ plan: 'steady', mode: 'power', at: 290, persona: 'stopper', profile: 'new' });
  assert.match(main(screen), /On hold · roll to resume/);
  // honest: the ride bar's clock is elapsed time and keeps running (metrics.js); the workout and moving time wait
  assert.match(main(screen), /Stopped: workout waits, ride clock runs/);
  assert.doesNotMatch(main(screen), /This ride: no time/, 'the story line gives way while held');
  // rolling again, the story returns
  const rolling = zoneBarsSvg({ live: { watts: 150, hr: 120, rpm: 85 }, ftp: 200, maxHr: 190, lead: 'power', zoneMs: { power: [0, 0, 0, 0, 0, 0, 0], hr: [0, 0, 0, 0, 0] } }).svg;
  assert.match(rolling, /This ride: no time in Z4 or harder yet/);
});

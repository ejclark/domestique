/** Tests for the rule-based coach: bands, corrections, stops and Easier/Harder taps. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Coach } from '../src/coach.js';

/** Run the coach once a second from `from` to `to` seconds with fixed readings; return cues said. */
function run(coach, from, to, live) {
  const cues = [];
  for (let s = from; s <= to; s++) {
    const { cue } = coach.update(s * 1000, live);
    if (cue) cues.push({ s, cue });
  }
  return cues;
}

test('quiet while in the band, counting time in band', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  assert.deepEqual(run(c, 0, 120, { hr: 155, watts: 160 }), []);
  assert.equal(c.totals.inBandMs, 120000);
});

test('one heart rate nudge after 30 s above the band, then a gap', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  const cues = run(c, 0, 70, { hr: 170, watts: 200 });
  assert.equal(cues.length, 1);
  assert.equal(cues[0].s, 30);
  assert.match(cues[0].cue, /Heart rate 170, above your 150 to 160 band/);
});

test('says back in the band after a nudge', () => {
  const c = new Coach({ mode: 'power', low: 160, high: 180 });
  run(c, 0, 20, { hr: 150, watts: 120 });
  const cues = run(c, 21, 60, { hr: 150, watts: 170 });
  assert.deepEqual(cues.map((x) => x.cue), ['Back in your band.']);
});

test('a stop holds the workout and pauses corrections and band time', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  run(c, 0, 10, { hr: 155, watts: 160 });
  const stopCues = run(c, 11, 80, { hr: 130, watts: 0 });
  assert.equal(stopCues.length, 1);
  assert.match(stopCues[0].cue, /^Stopped/);
  assert.equal(c.phase, 'stopped');
  assert.equal(c.totals.stops, 1);
  const rollCues = run(c, 81, 100, { hr: 135, watts: 150 });
  assert.match(rollCues[0].cue, /^Rolling again/);
  assert.equal(rollCues.length, 1, 'no correction during the ease-back-in');
});

test('coasting on a wheel sensor is not a stop', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  run(c, 0, 20, { hr: 155, watts: 0, mph: 18, speedSource: 'wheel' });
  assert.equal(c.phase, 'rolling');
});

test('Harder and Easier move the band one step', () => {
  const c = new Coach({ mode: 'power', low: 160, high: 180 });
  assert.equal(c.nudge(1, 0), 'Harder. New band 170 to 190 watts.');
  c.nudge(-1, 1000);
  c.nudge(-1, 2000);
  assert.deepEqual([c.low, c.high], [150, 170]);
});

test('no correction without a reading', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  assert.deepEqual(run(c, 0, 90, { hr: null, watts: 150 }), []);
});

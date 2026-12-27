/** Tests for the rule-based coach: bands, corrections, stops and Easier/Harder taps. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Coach, correctionText, cadenceTarget } from '../src/coach.js';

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
  assert.equal(cues[0].cue, 'Heart rate over 160. Ease off.');
});

test('a nudge says which way in plain words: the band edge it crossed, in watts or heart rate', () => {
  assert.equal(correctionText('hr', 'below', 12, 145), 'Heart rate under 145. Pick it up.');
  assert.equal(correctionText('hr', 'above', 1, 160), 'Heart rate over 160. Ease off.');
  assert.equal(correctionText('power', 'below', 23, 140), 'Push above 140 watts.');
  assert.equal(correctionText('power', 'above', 2, 170), 'Ease under 170 watts.');
  const c = new Coach({ mode: 'power', low: 200, high: 220 });
  let got = null;
  for (let s = 0; s <= 20 && !got; s++) {
    const r = c.update(s * 1000, { hr: 150, watts: 170 });
    if (r.cue) got = r;
  }
  assert.deepEqual([got.cue, got.dir], ['Push above 200 watts.', 'up']);
});

test('a near miss gets no nudge', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 220 });
  assert.deepEqual(run(c, 0, 120, { hr: 150, watts: 195 }), []);
});

test('no repeat while the gap is closing; a repeat when it stalls', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  const first = run(c, 0, 30, { hr: 130, watts: 150 });
  assert.deepEqual(first.map((x) => x.cue), ['Heart rate under 150. Pick it up.']);
  // climbing: 140 at the next chance is half the gap, so nothing is said
  assert.deepEqual(run(c, 31, 80, { hr: 140, watts: 150 }), []);
  // stuck at 140: the next chance speaks again, now with what to do
  const stuck = run(c, 81, 130, { hr: 140, watts: 150 });
  assert.deepEqual(stuck.map((x) => x.cue), ['Heart rate under 150. Add a gear.']);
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
  assert.match(rollCues[0].cue, /^Back on\./);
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

test('during a rest, riding under the band gets no "push", over it still gets "ease"', () => {
  const c = new Coach({ mode: 'power', low: 80, high: 110 });
  c.ceilingOnly = true;
  assert.deepEqual(run(c, 0, 120, { hr: 120, watts: 45 }), []);
  const over = run(c, 121, 200, { hr: 120, watts: 160 });
  assert.match(over[0].cue, /^Ease/);
});

test('after a band change, heart rate already heading back is "settling": no nudge', () => {
  const c = new Coach({ mode: 'hr', low: 105, high: 137 });
  c.retarget(105, 137, 0); // a rest starts
  let hr = 165;
  const cues = [];
  for (let s = 1; s <= 80; s++) {
    hr -= 0.5; // coming down, as heart rate does after a hard interval
    const { cue } = c.update(s * 1000, { hr, watts: 100 });
    if (cue) cues.push(cue);
    if (s === 20) assert.equal(c.settling, true);
  }
  assert.deepEqual(cues, []);
});

test('heart rate that stalls outside the band stops settling and gets its nudge', () => {
  const c = new Coach({ mode: 'hr', low: 105, high: 137 });
  c.retarget(105, 137, 0);
  run(c, 1, 10, { hr: 160, watts: 100 });
  assert.equal(c.settling, false);
  const cues = run(c, 11, 60, { hr: 160, watts: 100 });
  assert.equal(cues.length, 1);
});

test('the status line leaves out "over your band" right after a nudge said it', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  const cues = run(c, 0, 40, { hr: 170, watts: 200 });
  assert.equal(cues.length, 1);
  assert.doesNotMatch(c.statusLine(), /over your band/i);
  run(c, 41, 100, { hr: 170, watts: 200 }); // the next nudge comes at 75 s, so still fresh
  run(c, 101, 140, { hr: 155, watts: 180 });
  assert.match(c.statusLine(), /^Heart rate in your band/);
});

test('a power nudge also says how: a cadence to spin at, or resistance', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 220 });
  let got = null;
  for (let s = 0; s <= 20 && !got; s++) {
    const r = c.update(s * 1000, { hr: 150, watts: 180, rpm: 85 });
    if (r.cue) got = r;
  }
  assert.equal(got.cue, 'Push above 200 watts. Spin about 94 rpm.'); // 85 x 200 / 180 = 94.4
  // a cadence that isn't whole: 85 x 212 / 200 = 90.1, 86 x 212 / 200 = 91.2
  assert.equal(cadenceTarget(200, 85.4, 212, 240), 'Spin about 90 rpm.');
  assert.equal(cadenceTarget(200, 85.6, 212, 240), 'Spin about 91 rpm.');
  assert.equal(cadenceTarget(100, 90, 212, 240), 'Add resistance.'); // no cadence closes that gap
  // over the band the edge says it all: one number, one act
  assert.equal(cadenceTarget(260, 92, 212, 240), '');
  assert.equal(cadenceTarget(240, 92, 212, 240), '');
  assert.equal(cadenceTarget(225, 90, 212, 240), '');
});

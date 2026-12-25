/**
 * Answer key for the coach: when a ride counts as stopped and rolling, when a
 * miss is worth a word, how long it waits, when it goes quiet because the
 * rider is already fixing it, and what the status line says. Both sides of every edge.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Coach, STEP, DEFAULT_BAND, correctionText } from '../src/coach.js';

/** Ride one value per second from t0 to t1 (inclusive), collecting what is said. */
const ride = (c, t0, t1, live, every = 1000) => {
  const said = [];
  for (let t = t0; t <= t1; t += every) {
    const r = c.update(t, { hr: null, watts: null, ...live });
    if (r.cue) said.push([t, r.cue, r.dir]);
  }
  return said;
};

test('coach key: the default bands and step sizes', () => {
  assert.deepEqual(STEP, { hr: 5, power: 10 });
  assert.deepEqual(DEFAULT_BAND, { hr: [133, 151], power: [155, 180] }); // both inside zone 3 at the starting guesses: max HR 190 (F-24), FTP 200 (P-349)
  const c = new Coach({ mode: 'power' });
  assert.deepEqual([c.low, c.high], [155, 180]);
  assert.equal(new Coach({ mode: 'hr', low: 160, high: 150 }).bandText(), '150 to 160');
});

test('coach key: the band edges count as in', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  assert.equal(c.zoneOf(199.9), 'below');
  assert.equal(c.zoneOf(200), 'in');
  assert.equal(c.zoneOf(250), 'in');
  assert.equal(c.zoneOf(250.1), 'above');
  assert.equal(c.zoneOf(NaN), null);
  assert.equal(c.zoneOf(undefined), null);
  assert.equal(c.zoneOf(0), 'below'); // zero watts is a reading
});

test('coach key: under 15 W for exactly 5 s is a stop; 40 W rolls again; the ramp lasts 30 s', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(c, 0, 10000, { watts: 220 });
  assert.deepEqual(ride(c, 11000, 15000, { watts: 14.9 }), []);
  assert.deepEqual(ride(c, 16000, 16000, { watts: 14.9 }), [[16000, 'Stopped. On hold until you pedal.', null]]);
  assert.equal(c.totals.stops, 1);
  assert.deepEqual(ride(c, 17000, 18000, { watts: 39.9 }), []);
  assert.deepEqual(ride(c, 19000, 19000, { watts: 40 }), [[19000, 'Back on. Build to 200 watts.', null]]);
  assert.equal(c.phase, 'ramping');
  ride(c, 20000, 48000, { watts: 220 });
  assert.equal(c.phase, 'ramping');
  ride(c, 49000, 49000, { watts: 220 });
  assert.equal(c.phase, 'rolling');
  const k = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(k, 0, 10000, { watts: 15 }); // 15 W is pedaling, just softly
  assert.equal(k.phase, 'rolling');
});

test('coach key: coasting on a wheel sensor above 4 mph is not a stop; a brief lift resets the clock', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(c, 0, 10000, { watts: 0, mph: 4.1, speedSource: 'wheel' });
  assert.equal(c.phase, 'rolling');
  ride(c, 11000, 16000, { watts: 0, mph: 4, speedSource: 'wheel' });
  assert.equal(c.phase, 'stopped');
  const p = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(p, 0, 10000, { watts: 0, mph: 20, speedSource: 'power' }); // speed from power is no sign of coasting
  assert.equal(p.phase, 'stopped');
  const b = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(b, 0, 3000, { watts: 0 });
  ride(b, 4000, 4000, { watts: 100 });
  ride(b, 5000, 9000, { watts: 0 });
  assert.equal(b.phase, 'rolling');
});

test('coach key: time is split into in band, under, over and stopped, with gaps capped at 5 s', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(c, 0, 4000, { watts: 220 });
  ride(c, 5000, 7000, { watts: 180 });
  ride(c, 8000, 9000, { watts: 300 });
  c.update(30000, { watts: 220, hr: null }); // a 21 s gap counts 5 s
  assert.deepEqual(c.totals, { activeMs: 14000, stoppedMs: 0, inBandMs: 9000, belowMs: 3000, aboveMs: 2000, stops: 0 });
});

test('coach key: a power miss of 8 W is worth a word after 15 s; 7 W never is', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  assert.deepEqual(ride(c, 0, 60000, { watts: 192.6 }), []); // rounds to 7
  const d = new Coach({ mode: 'power', low: 200, high: 250 });
  const said = ride(d, 0, 20000, { watts: 192 });
  assert.equal(said.length, 1);
  assert.equal(said[0][0], 15000);
  assert.equal(said[0][2], 'up');
  assert.match(said[0][1], /^Push above 200 watts\./); // the band edge, not the gap (r2-2b)
  const e = new Coach({ mode: 'power', low: 200, high: 250 });
  assert.equal(ride(e, 0, 20000, { watts: 263 })[0][2], 'down');
});

test('coach key: a heart-rate miss of 3 beats waits 30 s', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  assert.deepEqual(ride(c, 0, 60000, { hr: 162 }), []);
  const d = new Coach({ mode: 'hr', low: 150, high: 160 });
  assert.deepEqual(ride(d, 0, 40000, { hr: 163 }).map((s) => [s[0], s[1]]), [[30000, 'Heart rate over 160. Ease off.']]);
});

test('coach key: nudges are at least 45 s apart, and stay quiet while the gap closes to 75%', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  ride(c, 0, 30000, { hr: 172 }); // first nudge at 30 s, 12 over
  assert.deepEqual(ride(c, 31000, 74000, { hr: 172 }), []);
  assert.equal(ride(c, 75000, 75000, { hr: 172 }).length, 1); // 45 s later, not closing: said again
  ride(c, 76000, 76000, { hr: 169 }); // 9 over: 75% of 12, closing
  assert.deepEqual(ride(c, 77000, 120000, { hr: 169 }), []);
  const d = new Coach({ mode: 'hr', low: 150, high: 160 });
  ride(d, 0, 30000, { hr: 172 });
  assert.equal(ride(d, 31000, 75000, { hr: 170 }).length, 1); // 10 over is more than 75%: said again
});

test('coach key: back in the band gets a word only 15 s after the last nudge', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  ride(c, 0, 30000, { hr: 172 });
  assert.deepEqual(ride(c, 31000, 44000, { hr: 155 }), []);
  const d = new Coach({ mode: 'hr', low: 150, high: 160 });
  ride(d, 0, 30000, { hr: 172 });
  assert.deepEqual(ride(d, 45000, 45000, { hr: 155 }).map((s) => s[1]), ['Back in your band.']);
});

test('coach key: a rest never says push', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  c.ceilingOnly = true;
  assert.deepEqual(ride(c, 0, 60000, { watts: 100 }), []);
  assert.equal(ride(c, 61000, 80000, { watts: 300 }).length, 1);
});

test('coach key: heart rate heading toward a band that just moved is settling for up to 90 s', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  ride(c, 0, 10000, { hr: 155 });
  c.retarget(130, 140, 10000);
  let hr = 155;
  for (let t = 11000; t <= 100000; t += 1000) c.update(t, { hr: (hr -= 0.1), watts: null });
  assert.equal(c.settling, true); // 90 s after the move, still heading down
  c.update(101000, { hr: (hr -= 0.1), watts: null });
  assert.equal(c.settling, false);
  const s = new Coach({ mode: 'hr', low: 150, high: 160 });
  s.retarget(130, 140, 0);
  assert.equal(s.isSettling(1000, 'above', 150), true); // no reading yet: give it time
  s.trail = [150];
  assert.equal(s.isSettling(1000, 'above', 150), false); // not dropping
  assert.equal(s.isSettling(1000, 'above', 149), true);
  assert.equal(s.isSettling(1000, 'below', 151), true);
  assert.equal(s.isSettling(1000, 'in', 135), false);
  assert.equal(s.isSettling(1000, 'above', null), false);
  const p = new Coach({ mode: 'power', low: 200, high: 250 });
  p.retarget(100, 150, 0);
  assert.equal(p.isSettling(1000, 'above', 180), false); // power answers at once
});

test('coach key: settling compares with the oldest of the last six readings, this one included', () => {
  const c = new Coach({ mode: 'hr', low: 150, high: 160 });
  for (const [t, hr] of [[0, 170], [1000, 171], [2000, 172], [3000, 173], [4000, 174], [5000, 175]]) c.update(t, { hr, watts: null });
  c.retarget(150, 160, 5000);
  assert.deepEqual(c.trail, [170, 171, 172, 173, 174, 175]);
  c.update(6000, { hr: 171.5, watts: null }); // compared with the oldest kept once this one is in, 171 (5 s back)
  assert.equal(c.settling, false);
  assert.deepEqual(c.trail, [171, 172, 173, 174, 175, 171.5]);
  c.update(7000, { hr: 171.9, watts: null }); // now the oldest is 172: heading down
  assert.equal(c.settling, true);
  c.update(8000, { hr: null, watts: null });
  assert.equal(c.trail.length, 6); // a dropout is not added
});

test('coach key: moving the band clears a nudge and restarts the wait if you are already out', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(c, 0, 5000, { watts: 180 });
  c.retarget(210, 260, 5000);
  assert.equal(c.outSince, 5000);
  const d = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(d, 0, 5000, { watts: 220 });
  d.retarget(210, 260, 5000);
  assert.equal(d.outSince, null);
  assert.equal(new Coach({ mode: 'hr', low: 150, high: 160 }).nudge(1, 0), 'Harder. New heart rate band 155 to 165.');
  assert.equal(new Coach({ mode: 'power', low: 200, high: 250 }).nudge(-1, 0), 'Easier. New band 190 to 240 watts.');
});

test('coach key: the status line rounds minutes, counts plurals and skips where you are after a recent nudge', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  c.totals.inBandMs = 89999;
  c.zone = 'in';
  assert.equal(c.statusLine(), 'Power in your band. 1 minute in band so far.');
  c.totals.inBandMs = 90000;
  assert.equal(c.statusLine(), 'Power in your band. 2 minutes in band so far.');
  c.totals.inBandMs = 29999;
  c.zone = 'below';
  assert.equal(c.statusLine(), 'Power under your band.');
  c.totals.inBandMs = 30000;
  assert.equal(c.statusLine(), 'Power under your band. 1 minute in band so far.');
  c.corrected = true;
  c.lastCueAt = 0;
  c.lastNow = 59999;
  assert.equal(c.statusLine(), '1 minute in band so far.');
  c.lastNow = 60000;
  assert.equal(c.statusLine(), 'Power under your band. 1 minute in band so far.');
  c.lastNow = 1000;
  c.zone = 'in';
  assert.equal(c.statusLine(), 'Power in your band. 1 minute in band so far.');
  c.phase = 'stopped';
  assert.equal(c.statusLine(), 'On hold.');
});

test('coach key: corrections round watts to 5 (at least 5) and say beat or beats', () => {
  assert.equal(correctionText('power', 'below', 2, 212), 'Push above 212 watts.'); // the edge, not the gap (r2-2b)
  assert.equal(correctionText('power', 'above', 12, 110), 'Ease under 110 watts.');
  assert.equal(correctionText('power', 'above', 13, 240), 'Ease under 240 watts.');
  assert.equal(correctionText('hr', 'below', 1, 145), 'Heart rate under 145. Pick it up.');
  assert.equal(correctionText('hr', 'above', 2, 160), 'Heart rate over 160. Ease off.');
});

test('coach key: pause and resume each say their line once, and resume eases in for exactly 30 s', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  ride(c, 0, 5000, { watts: 220 });
  assert.match(c.pause(6000), /^Paused/);
  assert.equal(c.pause(7000), null);
  assert.deepEqual(ride(c, 8000, 20000, { watts: 300 }), []); // pedalling hard does not end a pause
  assert.equal(c.phase, 'stopped');
  assert.equal(c.totals.stops, 0); // a pause is not counted as a stop
  assert.equal(c.resume(21000), 'Back on.'); // already pedalling over the target: nothing to build
  assert.equal(c.resume(22000), null);
  // back into a rest there is nothing to build to; by heart rate there is no watts number on the screen
  const back = (o) => Object.assign(new Coach({ mode: 'power', low: 80, high: 110 }), o).backOn();
  assert.equal(back({ ceilingOnly: true }), 'Back on. Keep it easy.');
  assert.equal(back({ mode: 'hr' }), 'Back on. Build up again.');
  ride(c, 22000, 50000, { watts: 220 });
  assert.equal(c.phase, 'ramping');
  ride(c, 51000, 51000, { watts: 220 });
  assert.equal(c.phase, 'rolling');
  assert.equal(new Coach().resume(0), null);
});

test('coach key: no nudge right after resuming', () => {
  const c = new Coach({ mode: 'power', low: 200, high: 250 });
  c.pause(0);
  c.resume(1000);
  assert.deepEqual(ride(c, 2000, 31000, { watts: 150 }), []); // easing in: no corrections
});

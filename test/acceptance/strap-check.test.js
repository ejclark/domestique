/**
 * On Eric's try, Dec 21, the strap said 60 with the watch at 85 and the coach believed it. The rider's question:
 * "should I really pick it up?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { StrapCheck } from '../../src/strap-check.js';
import { SensorWatch } from '../../src/sensors.js';
import { lossLine, fallbackTarget, watchItems } from '../../src/spotlight.js';

const ERIC = { ftp: 174, maxHr: 190 };
/** Ride seconds from..to at these numbers; the first second doubted, or null. */
function ride(c, from, to, watts, hr, who = ERIC) {
  let first = null;
  for (let s = from; s < to; s++) if (c.push({ now: s * 1000, watts, hr, ...who }) && first === null) first = s;
  return first;
}

test('a strap at 60 with real work being done is doubted once heart rate has had time to answer', () => {
  const c = new StrapCheck();
  const at = ride(c, 0, 200, 110, 60);
  assert.ok(at >= 85 && at <= 95, `doubted at ${at} s`); assert.equal(c.reads, 60);
});

test('what a real heart can do is never doubted', () => {
  assert.equal(ride(new StrapCheck(), 0, 600, 60, 80), null, 'an easy spin');
  assert.equal(ride(new StrapCheck(), 0, 600, 110, 96), null, 'a fit rider at an endurance pace');
  assert.equal(ride(new StrapCheck(), 0, 600, null, 60), null, 'no power to judge it by');
  const c = new StrapCheck(); ride(c, 0, 90, 20, 70); // a hard start: heart rate is still on its way
  assert.equal(ride(c, 90, 130, 170, 90), null);
  const d = new StrapCheck(); ride(d, 0, 300, 150, 130);
  assert.equal(ride(d, 300, 315, 150, 55), null, 'a short dropout');
});

test('the edges: 56% of FTP, 50% of max', () => {
  const who = { ftp: 200, maxHr: 190 };
  assert.equal(ride(new StrapCheck(), 0, 300, 111, 60, who), null); assert.notEqual(ride(new StrapCheck(), 0, 300, 112, 60, who), null);
  assert.equal(ride(new StrapCheck(), 0, 300, 150, 95, who), null); assert.notEqual(ride(new StrapCheck(), 0, 300, 150, 94, who), null);
});

test('it is trusted again once it reads sense for a few seconds, not on one jump', () => {
  const c = new StrapCheck(); ride(c, 0, 120, 150, 60); assert.equal(c.doubted, true);
  ride(c, 120, 123, 150, 128); assert.equal(c.doubted, true); ride(c, 123, 124, 150, 61);
  ride(c, 124, 128, 0, null); assert.equal(c.doubted, true, 'stopping proves nothing');
  ride(c, 128, 135, 150, 130); assert.equal(c.doubted, false); assert.equal(c.reads, null);
  ride(c, 135, 300, 150, 60); assert.equal(c.doubted, true); c.start(); assert.equal(c.doubted, false);
});

test('a doubted strap is coached like a lost one, said once, in words that name the reading', () => {
  const w = new SensorWatch(); w.seen('hr', 1000); w.doubt('hr', true);
  assert.equal(w.lost('hr', 1000), true); assert.deepEqual(w.check(1000), [{ kind: 'hr', change: 'lost' }]); assert.deepEqual(w.check(1500), []);
  w.doubt('hr', false); assert.deepEqual(w.check(1600), [{ kind: 'hr', change: 'back' }]);
  const fallback = fallbackTarget({ mode: 'hr', kind: 'hr', ftp: 174, powerOk: true, recentW: 111 });
  const l = lossLine('hr', 'lost', { mode: 'hr', planned: false, fallback, reads: 60 });
  assert.equal(l.say, 'Your strap says 60, too low for this effort. Ride by power now: about 111 watts. Check the strap.');
  assert.equal(l.screen, 'Heart rate 60 looks wrong: ride by power, about 111 W');
  assert.equal(lossLine('hr', 'lost', { mode: 'power', planned: false, reads: 60 }).say, 'Your strap says 60, too low for this effort. Power still leads; check the strap.');
  const items = watchItems({ live: { watts: 111, hr: null }, snap: {}, mode: 'hr', zone: null, phase: 'steady', lost: ['hr'], fallback, hrReads: 60 });
  assert.equal(items[0].text, l.screen);
});

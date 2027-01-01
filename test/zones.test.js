/** Tests for zones, the reserve above FTP, stress and the zone dial math. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HR_ZONES, POWER_ZONES, zoneIndex, Reserve, holdText, stress, ZoneClock } from '../src/zones.js';
import { gone as clock } from '../src/kit/time/clock.js';
import { ringAngle, ringArc } from '../src/ring.js';

test('zone index by share of the anchor', () => {
  assert.equal(zoneIndex(152, 190, HR_ZONES), 3); // 80% of max: Z4
  assert.equal(zoneIndex(100, 190, HR_ZONES), 0);
  assert.equal(zoneIndex(200, 190, HR_ZONES), 4);
  assert.equal(zoneIndex(200, 200, POWER_ZONES), 3); // at FTP: Z4
  assert.equal(zoneIndex(400, 200, POWER_ZONES), 6);
  assert.equal(zoneIndex(null, 200, POWER_ZONES), -1);
});

test('reserve drains above FTP and refills below', () => {
  const r = new Reserve(200, 20000);
  for (let i = 0; i < 60; i++) r.tick(300, 1); // 100 W over for 60 s = 6 kJ
  assert.ok(Math.abs(r.left - 14000) < 1e-6);
  assert.ok(Math.abs(r.secondsLeft(300) - 140) < 1e-6);
  assert.equal(holdText(300, 200, r), '2 min');
  for (let i = 0; i < 600; i++) r.tick(120, 1);
  assert.ok(r.pct() > 85 && r.pct() < 95); // refill is slower than the drain
  assert.equal(r.secondsLeft(150), null);
  assert.equal(holdText(150, 200, r), 'an hour or more');
});

test('stress: an hour at FTP is 100 TSS', () => {
  const { tss, ifactor } = stress(200, 200, 3600000);
  assert.ok(Math.abs(tss - 100) < 1e-9);
  assert.equal(ifactor, 1);
  assert.deepEqual(stress(null, 200, 1000), { tss: null, ifactor: null });
});

test('zone clock shares and the m:ss clock', () => {
  const c = new ZoneClock(3);
  c.add(0, 1000); c.add(2, 3000); c.add(-1, 5000);
  assert.deepEqual(c.shares(), [25, 0, 75]);
  assert.equal(clock(372000), '6:12');
});

test('zone dial spans -135 to 135 degrees and clamps', () => {
  assert.equal(ringAngle(0.5, [0.5, 1]), -105);
  assert.equal(ringAngle(0.75, [0.5, 1]), 0);
  assert.equal(ringAngle(2, [0.5, 1]), 105);
  assert.match(ringArc(-105, 105), / 0 1 1 /);
});


test('heart-rate zones follow threshold heart rate when the rider knows it', async () => {
  const { applyHrThreshold, HR_ZONES, zoneIndex } = await import('../src/zones.js');
  // a long ride held a beat or two over threshold is Z4; well past it is Z5
  assert.equal(applyHrThreshold(173, 190), true);
  assert.equal(zoneIndex(174, 190, HR_ZONES), 3); // Z4 threshold, not Z5
  assert.equal(zoneIndex(182, 190, HR_ZONES), 3);
  assert.equal(zoneIndex(185, 190, HR_ZONES), 4);
  assert.equal(zoneIndex(140, 190, HR_ZONES), 1); // under 84% of 173
  // cleared: back to % of max
  assert.equal(applyHrThreshold(0, 190), false);
  assert.equal(zoneIndex(174, 190, HR_ZONES), 4);
  assert.deepEqual(HR_ZONES.map((z) => z.hi), [0.6, 0.7, 0.8, 0.9, Infinity]);
});

test('workout heart-rate guides keep their place in the zones when the zones follow threshold heart rate', async () => {
  const { applyHrThreshold, hrShare } = await import('../src/zones.js');
  const { PLANS, bandOf } = await import('../src/plan.js');
  applyHrThreshold(0, 190);
  assert.equal(hrShare(0.85), 0.85); // %-of-max zones: unchanged
  const step = PLANS.threshold.steps.find((s) => s.kind === 'work');
  assert.deepEqual(bandOf(step, 'hr', 190), [156, 171]);
  applyHrThreshold(173, 190);
  const [lo, hi] = bandOf(step, 'hr', 190);
  assert.ok(lo >= 160 && hi <= 184 && hi > lo, `${lo}-${hi}`); // now around his Z4 (164-183)
  const vo2 = PLANS.vo2.steps.find((s) => s.kind === 'work');
  assert.ok(bandOf(vo2, 'hr', 190)[1] <= 184, 'no guide reaches above the start of Z5');
  applyHrThreshold(0, 190);
});

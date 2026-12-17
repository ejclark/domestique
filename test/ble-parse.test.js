/** Tests for the GATT notification parsers, using hand-built byte arrays. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHeartRate, parseCyclingPower, parseCsc } from '../src/ble-parse.js';

const dv = (bytes) => new DataView(Uint8Array.from(bytes).buffer);

test('heart rate, 8-bit value, no RR', () => {
  assert.deepEqual(parseHeartRate(dv([0x00, 142])), { bpm: 142, rrMs: [] });
});

test('heart rate, 16-bit value with RR intervals', () => {
  // flags: 16-bit HR + RR present; HR 171; RR 1024/1024 s = 1000 ms, 512 -> 500 ms
  const r = parseHeartRate(dv([0x11, 171, 0, 0x00, 0x04, 0x00, 0x02]));
  assert.deepEqual(r, { bpm: 171, rrMs: [1000, 500] });
});

test('heart rate skips energy expended field', () => {
  // flags: energy expended + RR; HR 120; energy 0x0102; RR 1024
  const r = parseHeartRate(dv([0x18, 120, 0x02, 0x01, 0x00, 0x04]));
  assert.deepEqual(r, { bpm: 120, rrMs: [1000] });
});

test('cycling power with balance and crank data', () => {
  // flags 0x0021: balance + crank; power 250 W; balance 100 (=50%); revs 300; time 2048
  const r = parseCyclingPower(dv([0x21, 0x00, 0xfa, 0x00, 100, 0x2c, 0x01, 0x00, 0x08]));
  assert.deepEqual(r, {
    watts: 250, balance: 50, leftPct: null, crank: { revs: 300, time: 2048 },
    fields: ['pedal-balance', 'crank-revs'], stroke: null,
  });
});

test('cycling power balance with left reference fills leftPct', () => {
  // flags 0x0003: balance + reference is left; power 200; balance 98 (=49%)
  const r = parseCyclingPower(dv([0x03, 0x00, 200, 0x00, 98]));
  assert.equal(r.leftPct, 49);
  assert.deepEqual(r.fields, ['pedal-balance', 'balance-ref-left']);
});

test('cycling power skips torque and wheel fields before crank data', () => {
  // flags 0x0034: torque + wheel + crank; power 180
  const bytes = [0x34, 0x00, 180, 0x00, 1, 2, 1, 2, 3, 4, 5, 6, 10, 0, 0x00, 0x04];
  const r = parseCyclingPower(dv(bytes));
  assert.deepEqual(r.crank, { revs: 10, time: 1024 });
  assert.equal(r.watts, 180);
  assert.deepEqual(r.fields, ['accumulated-torque', 'wheel-revs', 'crank-revs']);
});

test('cycling power with power only', () => {
  assert.deepEqual(parseCyclingPower(dv([0, 0, 0x2c, 0x01])), {
    watts: 300, balance: null, leftPct: null, crank: null, fields: [], stroke: null,
  });
});

test('CSC wheel only', () => {
  // flags: wheel; revs 70000 (0x00011170); time 4096
  const r = parseCsc(dv([0x01, 0x70, 0x11, 0x01, 0x00, 0x00, 0x10]));
  assert.deepEqual(r, { wheel: { revs: 70000, time: 4096 }, crank: null });
});

test('CSC wheel and crank', () => {
  const r = parseCsc(dv([0x03, 5, 0, 0, 0, 0, 4, 9, 0, 0, 8]));
  assert.deepEqual(r, { wheel: { revs: 5, time: 1024 }, crank: { revs: 9, time: 2048 } });
});

test('cycling power reads stroke angles and dead spots', () => {
  // flags 0x0700: extreme angles + top + bottom dead spot; power 300;
  // max angle 95 (0x05F), min angle 270 (0x10E) packed as 5F E0 10; TDS 350; BDS 170
  const r = parseCyclingPower(dv([0x00, 0x07, 0x2c, 0x01, 0x5f, 0xe0, 0x10, 0x5e, 0x01, 0xaa, 0x00]));
  assert.deepEqual(r.stroke, { maxAngle: 95, minAngle: 270, topDead: 350, bottomDead: 170 });
  assert.deepEqual(r.fields, ['extreme-angles', 'top-dead-spot', 'bottom-dead-spot']);
});

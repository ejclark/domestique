/** Tests for the FIT writer: check digits, laps, edges and the file name. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideToFit, fitName } from '../src/fit-write.js';
import { parseFit, fitCrc } from '../src/fit.js';

test('fit write: the check digits follow CRC-16/ARC (known answer 0xBB3D for "123456789")', () => {
  assert.equal(fitCrc(new TextEncoder().encode('123456789')), 0xbb3d);
  assert.equal(fitCrc(new Uint8Array([])), 0);
});

test('fit write: the header names a FIT file, its size and its own check digits', () => {
  const f = rideToFit({ samples: [{ t: 1e12, watts: 100 }] });
  const v = new DataView(f.buffer);
  assert.equal(v.getUint8(0), 14);
  assert.equal(String.fromCharCode(...f.slice(8, 12)), '.FIT');
  assert.equal(v.getUint32(4, true), f.length - 16);
  assert.equal(v.getUint16(12, true), fitCrc(f.subarray(0, 12)));
  assert.equal(parseFit(f.buffer).crcOk, true);
  f[20] ^= 0xff; // one flipped byte fails the check
  assert.equal(parseFit(f.buffer).crcOk, false);
});

test('fit write: a lap tap outside the ride is ignored, and an empty ride cannot be written', () => {
  const samples = Array.from({ length: 60 }, (_, i) => ({ t: 1e12 + i * 1000, watts: 200 }));
  const fit = parseFit(rideToFit({ samples, events: [{ t: 1e12 - 5000, type: 'lap' }, { t: 1e12 + 99e6, type: 'lap' }, { t: 1e12 + 30000, type: 'note' }] }).buffer);
  assert.equal(fit.laps.length, 1);
  assert.equal(fit.laps[0].minutes, 1);
  assert.throws(() => rideToFit({ samples: [] }), /No samples/);
});

test('fit write: glitch power readings are written as gaps, the same as the summary drops them', () => {
  const samples = [{ t: 1e12, watts: -5, hr: 300.4 }, { t: 1e12 + 1000, watts: 3000 }, { t: 1e12 + 2000, watts: 200 }];
  const fit = parseFit(rideToFit({ samples }).buffer);
  assert.equal(fit.records[0].watts, null); // under 0 W is a dropout, not a coast
  assert.equal(fit.records[1].watts, null); // 2500 W and up is a glitch
  assert.equal(fit.records[2].watts, 200);
  assert.equal(fit.records[0].hr, 254); // heart rate tops out at the field's largest valid value
  assert.equal(fit.laps[0].watts, 200);
});

test('fit write: the file name carries the local date and start time', () => {
  const t = new Date(2026, 11, 19, 7, 5).getTime();
  assert.equal(fitName(t), 'domestique-2026-12-19-0705.fit');
});

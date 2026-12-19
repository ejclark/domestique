/** The devices browser checks render on (tools/e2e/devices.mjs): the owner's Pixel 6 first. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PIXEL_6, MAC_LAPTOP, PRIMARY, DEVICES, pickDevices, emulate } from '../tools/e2e/devices.mjs';
import { MM_PER_CSS_PX } from '../tools/audit/vision.mjs';
import { VIEWPORT } from '../tools/pixel-eval/shoot.mjs';

test('the Pixel 6 in Chrome is the primary device, the Mac laptop second', () => {
  assert.equal(PRIMARY, PIXEL_6);
  assert.deepEqual(DEVICES.map((d) => d.id), ['pixel6', 'mac']);
  assert.deepEqual(PIXEL_6.metrics, { width: 412, height: 915, deviceScaleFactor: 2.625, mobile: true });
  assert.ok(Math.abs(1080 / PIXEL_6.metrics.deviceScaleFactor - PIXEL_6.metrics.width) < 1, '1080 device px across');
  assert.match(PIXEL_6.userAgent, /Android .*Pixel 6.*Chrome\/.*Mobile/);
  assert.equal(MAC_LAPTOP.metrics.mobile, false);
});

test('the audit and the pixel riders assume the same phone', () => {
  assert.ok(Math.abs(MM_PER_CSS_PX - (25.4 / 411) * 2.625) < 1e-12);
  assert.deepEqual(VIEWPORT, PIXEL_6.metrics);
});

test('devices from the command line: none is the primary, all is both, unknown throws', () => {
  assert.deepEqual(pickDevices(), [PIXEL_6]);
  assert.deepEqual(pickDevices('all'), DEVICES);
  assert.deepEqual(pickDevices('mac,pixel6'), [MAC_LAPTOP, PIXEL_6]);
  assert.throws(() => pickDevices('iphone'), /unknown device "iphone"/);
});

test('emulation sends metrics, touch and user agent; desktop turns touch off', async () => {
  const calls = [];
  await emulate(async (m, p) => calls.push([m, p]), PIXEL_6);
  assert.deepEqual(calls.map((c) => c[0]), ['Emulation.setDeviceMetricsOverride', 'Emulation.setTouchEmulationEnabled', 'Emulation.setUserAgentOverride']);
  assert.equal(calls[0][1], PIXEL_6.metrics);
  assert.deepEqual(calls[1][1], { enabled: true, maxTouchPoints: 5 });
  calls.length = 0;
  await emulate(async (m, p) => calls.push([m, p]), MAC_LAPTOP);
  assert.deepEqual(calls[1][1], { enabled: false }, 'DevTools refuses 0 touch points');
});

/** Tests for rider weight and watts per kilo. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toKg, loadWeight, saveWeight, wkg, ftpWkgText, KG_RANGE, LB_PER_KG } from '../src/weight.js';

const mem = () => {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

test('weight: pounds convert at 2.20462 to the kilo, to two decimals', () => {
  assert.equal(LB_PER_KG, 2.20462);
  assert.equal(toKg(165, 'lb'), 74.84);
  assert.equal(toKg(70.555, 'kg'), 70.56);
});

test('weight: 30 to 250 kg is accepted at both ends; outside is a typo and clears the saved weight', () => {
  assert.deepEqual(KG_RANGE, [30, 250]);
  const s = mem();
  assert.equal(saveWeight(s, 30, 'kg'), true);
  assert.equal(saveWeight(s, 250, 'kg'), true);
  assert.equal(saveWeight(s, 29.99, 'kg'), false);
  assert.equal(loadWeight(s), null);
  assert.equal(saveWeight(s, 250.01, 'kg'), false);
  assert.equal(saveWeight(s, 551, 'lb'), true); // 249.93 kg
  assert.equal(saveWeight(s, 552, 'lb'), false); // 250.38 kg
});

test('weight: an empty box clears it; a broken saved value reads as no weight', () => {
  const s = mem();
  saveWeight(s, 70, 'kg');
  assert.equal(saveWeight(s, null, 'kg'), false);
  assert.equal(loadWeight(s), null);
  s.setItem('domestique:weight', '{oops');
  assert.equal(loadWeight(s), null);
  s.setItem('domestique:weight', JSON.stringify({ value: 70, unit: 'stone' }));
  assert.equal(loadWeight(s), null);
});

test('weight: watts per kilo rounds to one decimal and needs both numbers', () => {
  assert.equal(wkg(230, 74.84), 3.1);
  assert.equal(wkg(225, 75), 3);
  assert.equal(wkg(226, 100), 2.3); // 2.26
  assert.equal(wkg(0, 75), null);
  assert.equal(wkg(200, 0), null);
  assert.equal(wkg(200, null), null);
  assert.equal(ftpWkgText(225, 75), 'FTP 225 W is 3.0 W/kg.');
});

test('weight: a saved value is read back only inside 30 to 250 kg, edges included', () => {
  const s = mem();
  const put = (value, unit) => s.setItem('domestique:weight', JSON.stringify({ value, unit }));
  put(30, 'kg');
  assert.equal(loadWeight(s).kg, 30);
  put(250, 'kg');
  assert.equal(loadWeight(s).kg, 250);
  put(29.9, 'kg');
  assert.equal(loadWeight(s), null);
  put(250.1, 'kg');
  assert.equal(loadWeight(s), null);
  put('70', 'kg');
  assert.equal(loadWeight(s), null);
  s.setItem('domestique:weight', 'null');
  assert.equal(loadWeight(s), null);
});

test('weight: small but real numbers still divide', () => {
  assert.equal(wkg(10, 1), 10);
  assert.equal(wkg(1, 10), 0.1);
  assert.equal(wkg(NaN, 75), null);
  assert.equal(wkg(200, -70), null);
});

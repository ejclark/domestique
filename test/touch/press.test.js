/** The thumb press check judges a press the way Eric does: the ride stops, and no words get selected. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, pressScript, verdict } from '../../tools/touch/press.mjs';

const stop = CASES.find((c) => c.id === 'stop-roll');
const down = { ev: 'pointerdown' };

test('T1 a stopped ride with nothing selected passes', () => {
  assert.deepEqual(verdict(stop, { events: [down, { ev: 'pointerup' }], selection: '', riding: false }), { pass: true, why: '' });
});

test("T2 Eric's bug fails: the words are selected, the press is cancelled, the ride goes on", () => {
  const { pass, why } = verdict(stop, { events: [down, { ev: 'selected', text: 'Hold' }, { ev: 'pointercancel' }], selection: 'Hold', riding: true });
  assert.equal(pass, false);
  assert.match(why, /selected "Hold".*didn't stop \(Android cancelled the press\)/);
});

test('T3 selected words fail even when the ride stops, and on a button that only has to stay clean', () => {
  const seen = { events: [down, { ev: 'selected', text: 'Pause' }], selection: '', riding: false };
  assert.equal(verdict(stop, seen).pass, false);
  assert.equal(verdict(CASES.find((c) => c.id === 'pause-roll'), { ...seen, riding: true }).pass, false);
});

test('T4 a press that never reached the page is a failure, not a clean pass', () => {
  assert.match(verdict(CASES.find((c) => c.id === 'pause-roll'), { events: [], selection: '', riding: true }).why, /never reached/);
});

test('T5 a rolling press starts on the button, ends the drift away in screen px, and lasts the hold', () => {
  const line = pressScript({ x: 500, y: 900 }, stop, 2);
  assert.match(line, /^input motionevent DOWN 500 900;/);
  assert.ok(line.endsWith(`input motionevent UP ${500 + stop.drift * 2} 900`));
  const held = [...line.matchAll(/sleep ([\d.]+)/g)].reduce((s, m) => s + Number(m[1]), 0);
  assert.ok(Math.abs(held - stop.hold / 1000) < 0.01, `held ${held} s`);
});

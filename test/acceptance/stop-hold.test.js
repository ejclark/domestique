/** Holding Stop survives Android's long-press text selection and a small finger drift (Eric, Dec 21). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startStopButton, HOLD_MS } from '../../src/start-stop.js';

const fakeBtn = () => {
  const on = {};
  return { dataset: {}, captured: null, on,
    addEventListener(ev, fn) { (on[ev] ??= []).push(fn); },
    setPointerCapture(id) { this.captured = id; },
    fire(ev, e = {}) { for (const fn of on[ev] ?? []) fn({ preventDefault() { this.prevented = true; }, ...e }); } };
};

test('Q1 a press captures the pointer, so a drift off the edge keeps the hold', () => {
  const btn = fakeBtn();
  startStopButton(btn, { isRiding: () => true, onStart() {}, onStop() {} });
  btn.fire('pointerdown', { pointerId: 7 });
  assert.equal(btn.captured, 7);
});

test('Q2 the button refuses text selection, in CSS and in script', () => {
  const btn = fakeBtn();
  startStopButton(btn, { isRiding: () => true, onStart() {}, onStop() {} });
  let prevented = false;
  for (const fn of btn.on.selectstart ?? []) fn({ preventDefault() { prevented = true; } });
  assert.ok(prevented, 'selectstart is not prevented');
  const css = readFileSync(new URL('../../polish.css', import.meta.url), 'utf8');
  const rule = css.slice(css.indexOf('.controls :is(#start, #pause)'));
  for (const d of ['user-select: none', '-webkit-touch-callout: none', 'touch-action: none']) assert.ok(rule.includes(d), `missing ${d}`);
});

test('Q3 the hold still ends the ride after HOLD_MS', async () => {
  const btn = fakeBtn(); let stopped = false;
  startStopButton(btn, { isRiding: () => true, onStart() {}, onStop() { stopped = true; } });
  btn.fire('pointerdown', { pointerId: 1 });
  await new Promise((r) => setTimeout(r, HOLD_MS + 50));
  assert.ok(stopped);
});

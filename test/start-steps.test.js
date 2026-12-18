/**
 * The start screen's pure parts: which step shows, and how a workout
 * card draws its shape.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileBars, stepOf } from '../src/start-steps.js';
import { PLANS } from '../src/plan.js';

test('the tapped step wins; otherwise sensors first, then workout once ready or simulating', () => {
  assert.equal(stepOf(null, false, false), '1');
  assert.equal(stepOf(null, true, false), '2');
  assert.equal(stepOf(null, false, true), '2');
  assert.equal(stepOf('3', false, false), '3');
  assert.equal(stepOf('1', true, true), '1');
  assert.equal(stepOf('9', false, false), '1');
});

test('steady is one open bar; a plan fills the width with a bar per step', () => {
  const steady = profileBars([]);
  assert.equal(steady.length, 1);
  assert.equal(steady[0].kind, 'steady');
  const bars = profileBars(PLANS.vo2.steps);
  assert.equal(bars.length, PLANS.vo2.steps.length);
  const end = bars.at(-1).x + bars.at(-1).w;
  assert.ok(Math.abs(end - 100) < 1e-9);
  const work = bars.find((b) => b.kind === 'work');
  const rest = bars.find((b) => b.kind === 'rest');
  assert.ok(work.h > rest.h, 'intervals stand taller than rests');
  assert.ok(bars.every((b) => b.h <= 24));
});

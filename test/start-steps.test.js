/**
 * The start screen's pure parts: which screen shows, and how a workout
 * card draws its shape.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { profileBars, entryOf, FEEL_LEVELS } from '../src/start-steps.js';
import { PLANS } from '../src/plan.js';

test('which start screen: a paired sensor means a returning rider; an answer or own numbers mean setting up; else the first question', () => {
  assert.equal(entryOf({ choice: null, known: false, own: false }), 'choose');
  assert.equal(entryOf({ choice: 'other', known: false, own: false }), 'choose');
  assert.equal(entryOf({ choice: 'setup', known: false, own: false }), 'setup');
  assert.equal(entryOf({ choice: null, known: false, own: true }), 'setup');
  assert.equal(entryOf({ choice: null, known: true, own: false }), 'ride');
  assert.equal(entryOf({ choice: 'setup', known: true, own: true }), 'ride');
});

test('every power level has a difficulty word', () => {
  assert.equal(FEEL_LEVELS, true);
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

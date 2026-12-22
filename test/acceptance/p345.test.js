/**
 * P-345 (tuned start-05 "which workout is hardest?"): two cards said only
 * "very hard" while load ranked a third card higher, so riders weighed
 * unlike things. Every card now carries the same short measures: its top
 * zone with the feel word, and from Z5 up the minutes spent there, beside
 * the length and load it already showed.
 * Q1 the two very hard cards part by zone (Z5 against Z6) and by time at
 *    Z5 or harder (15 min against 5 min).
 * Q2 every card with steps names its top zone, so cards compare like with
 *    like; Steady keeps "one steady effort".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardMeasure } from '../../src/start-steps.js';
import { PLANS } from '../../src/plan.js';
import { startScreen } from '../../tools/ux-eval/screens.mjs';

test('Q1 the two very hard cards part by zone and by time at Z5 or harder', () => {
  assert.equal(cardMeasure(PLANS.vo2), 'top Z5, very hard · 15 min at Z5+');
  assert.equal(cardMeasure(PLANS.anaerobic), 'top Z6, very hard · 5 min at Z5+');
  const s = startScreen({ hr: 'live', power: 'live', profile: 'owner' }).screen;
  assert.match(s, /\[card: 5 × 3 min VO2 · 47 min · load 48 · top Z5, very hard · 15 min at Z5\+ · /);
});

test('Q2 every card with steps names its top zone; Steady keeps one steady effort', () => {
  assert.equal(cardMeasure(PLANS.threshold), 'top Z4, hard');
  assert.equal(cardMeasure(PLANS.tempo), 'top Z3, moderate');
  assert.equal(cardMeasure(PLANS.recovery), 'top Z1, easy');
  assert.equal(cardMeasure(PLANS.steady), 'one steady effort');
});

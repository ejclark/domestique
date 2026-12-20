/**
 * Workout types (Eric, Dec 20 1:01 AM: "what are the common workout types?
 * We should provide these workout types, which become training options, and
 * also populated for demo too").
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, WORKOUT_TYPES, stepName, quickSteps, bandOf } from '../../src/plan.js';
import { POWER_ZONES, zoneIndex } from '../../src/zones.js';

test('Q1 every training level from recovery to anaerobic has a workout, and each plan names its type', () => {
  for (const [k, p] of Object.entries(PLANS)) assert.ok(WORKOUT_TYPES[p.type], `${k} names a known type`);
  const levels = new Set(Object.values(PLANS).map((p) => WORKOUT_TYPES[p.type].level).filter(Boolean));
  for (const l of [1, 2, 3, 4, 5, 6]) assert.ok(levels.has(l), `a workout trains level ${l}`);
  for (const t of Object.values(WORKOUT_TYPES)) assert.ok(t.trains.length > 10, `${t.name} says what it trains`);
});

test('Q2 each work block sits in its type\'s own power zone', () => {
  for (const [k, p] of Object.entries(PLANS)) {
    const level = WORKOUT_TYPES[p.type].level;
    if (!level || p.type === 'sweetspot') continue; // sweet spot straddles Z3 and Z4 by definition
    for (const s of p.steps.filter((x) => x.kind === 'work')) {
      const [lo, hi] = bandOf(s, 'power', 1000);
      assert.equal(zoneIndex((lo + hi) / 2000, 1, POWER_ZONES) + 1, level, `${k} work mid-band in Z${level}`);
    }
  }
});

test('Q3 a single long block has its own name, not "Interval 1 of 1"; and every type plays in the demo', () => {
  assert.equal(stepName(PLANS.recovery.steps[0], 1), 'Easy spin');
  assert.equal(stepName(PLANS.endurance.steps[1], 1), 'Endurance');
  assert.equal(stepName(PLANS.vo2.steps[1], 5), 'Interval 1 of 5');
  for (const [k, p] of Object.entries(PLANS)) if (p.steps.length) assert.ok(quickSteps(p.steps).some((s) => s.kind === 'work'), `${k} has work in its sped-up version`);
});

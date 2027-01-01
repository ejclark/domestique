/** Demo has one button to watch the picked workout, no switch (Eric, Dec 20: "One button"); every pretend ride lives there (Dec 22). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { demoLine } from '../../src/start-steps.js';
import { PLANS } from '../../src/plan.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

test('Q1 the sensors are played on the Demo page and nowhere else: no switch to forget', () => {
  assert.match(read('src/start-pages.js'), /dataset\.sim = String\(page === 'demo'\)/);
  assert.doesNotMatch(read('ride.html'), /Simulate any workout|id="sim"/);
});

test('Q2 "What will I watch?" One line says what plays and for how long, then one button', () => {
  assert.equal(demoLine({ plan: PLANS.vo2 }), '5 × 3 min VO2, played fast: 3 short intervals in about 3 min.');
  assert.match(demoLine({ plan: PLANS.steady }), /Hold Stop/);
  assert.match(read('ride.html'), /<button id="demo" class="start sim-go"[^>]*>Watch it ride<\/button>/);
});

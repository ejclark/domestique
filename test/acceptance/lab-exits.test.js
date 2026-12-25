/**
 * The lab finds the pieces to adopt and the pieces to drop (Eric, Dec 20): every experiment leaves by a door, and every one
 * still on trial says what it has to prove, by when, and what happens else (ADR 0027, ADR 0068).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHOICES, EXPERIMENTS, GRADUATED, RETIRED, loadLab } from '../../src/lab.js';
import { WAITING } from '../../src/lab-state.js';
import { pagesHtml, rowsHtml } from '../../src/experiments.js';

const DOORS = [GRADUATED, RETIRED, CHOICES];

test('Q1 every experiment on trial says what it has to prove, by when, and else what', () => {
  for (const e of WAITING) assert.match(e.exit, /^(by|nothing).+else/, e.id);
});

test('Q2 an experiment leaves by one door, and its switch goes', () => {
  const ids = EXPERIMENTS.map((e) => e.id);
  const left = DOORS.flatMap((d) => [...d]);
  assert.equal(new Set(left).size, left.length, 'one left by two doors');
  const html = rowsHtml(loadLab({ getItem: () => null })) + pagesHtml(loadLab({ getItem: () => null }));
  for (const id of left) {
    assert.ok(ids.includes(id), `${id} is not an experiment`);
    assert.ok(!html.includes(`data-lab="${id}"`) && !html.includes(`data-xp="${id}"`), `${id} still shows`);
  }
});

test('Q3 the lab stays small: at most 7 experiments wait for a verdict', () => {
  assert.ok(WAITING.length <= 7, `${WAITING.length} experiments wait; give some a verdict`);
});

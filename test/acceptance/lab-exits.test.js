/**
 * The lab finds the pieces to adopt and the pieces to drop (Eric, Dec 20):
 * every experiment leaves by a door, and every one still in the lab names
 * what would graduate it (ADR 0027).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPERIMENTS, GRADUATED, RETIRED, labListHtml, loadLab } from '../../src/lab.js';

test('Q1 every experiment still in the lab names its exit test', () => {
  for (const e of EXPERIMENTS) {
    if (GRADUATED.has(e.id) || RETIRED.has(e.id)) continue;
    assert.ok(typeof e.exit === 'string' && e.exit.length > 15, `${e.id} has no exit test`);
  }
});

test('Q2 an experiment leaves by one door, not both, and its switch goes', () => {
  for (const id of GRADUATED) assert.ok(!RETIRED.has(id), `${id} both graduated and retired`);
  const ids = new Set(EXPERIMENTS.map((e) => e.id));
  for (const id of [...GRADUATED, ...RETIRED]) assert.ok(ids.has(id), `${id} is not an experiment`);
  const html = labListHtml(loadLab({ getItem: () => null }));
  for (const id of [...GRADUATED, ...RETIRED]) assert.ok(!html.includes(`data-lab="${id}"`), `${id} still shows a switch`);
  assert.match(html, /Joins the app when/);
  assert.match(html, /Now in the app:/);
  assert.match(html, /Dropped:/);
});

test('Q3 the lab stays small: at most 7 experiments wait for a verdict', () => {
  const waiting = EXPERIMENTS.filter((e) => !GRADUATED.has(e.id) && !RETIRED.has(e.id));
  assert.ok(waiting.length <= 7, `${waiting.length} experiments wait; give some a verdict`);
});

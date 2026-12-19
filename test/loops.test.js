/** The loop board (tools/loop/loops.mjs): one number per loop and whether the loop moves it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trend, median, board } from '../tools/loop/loops.mjs';

const registry = JSON.parse(readFileSync(new URL('../metrics/loops.json', import.meta.url), 'utf8'));

test('trend reads direction: down is better for times and sizes', () => {
  assert.equal(trend([0.8, 0.85], 'up'), 'moving');
  assert.equal(trend([40, 35], 'down'), 'moving');
  assert.equal(trend([0.9, 0.8], 'up'), 'slipping');
  assert.equal(trend([5], 'up'), 'new');
  assert.equal(trend([0.8, 0.8], 'up'), 'new', 'too few snapshots to call it flat');
  assert.equal(trend([0.8, 0.8, 0.8, 0.8], 'up'), 'flat');
  assert.equal(trend([0.7, 0.8, 0.8, 0.8, 0.8], 'up'), 'flat', 'only the last snapshots count');
});

test('median of mixed values ignores gaps', () => {
  assert.equal(median([30, null, 40, 50]), 40);
  assert.equal(median([30, 40]), 35);
  assert.equal(median([]), null);
});

test('a flat running loop is flagged for the retro; proposed loops never run', () => {
  const history = [0, 1, 2].map((i) => ({ at: `2026-12-1${i}`, loop: 'ux', value: 0.8 }));
  const rows = board(registry, { 'heldout.pass': 0.8, prev: {} }, history);
  assert.match(rows.find((r) => r.id === 'ux').verdict, /flat: change or retire/);
  assert.match(rows.find((r) => r.id === 'strength').verdict, /proposed/);
});

test('without snapshots a loop uses its measure’s previous round', () => {
  const rows = board(registry, { 'heldout.pass': 0.87, prev: { 'heldout.pass': 0.82 } }, []);
  assert.equal(rows.find((r) => r.id === 'ux').trend, 'moving');
});

test('the loops loop scores the share of judged loops that are moving', () => {
  const vals = { 'heldout.pass': 0.87, 'eyesoff.pass': 0.5, 'ship.pushToLive': 50, prev: { 'heldout.pass': 0.82, 'eyesoff.pass': 0.6, 'ship.pushToLive': 40 } };
  const meta = board(registry, vals, []).find((r) => r.id === 'loops');
  assert.equal(meta.value, 1 / 3);
  assert.match(meta.verdict, /stuck/);
});

test('every registered loop names an area, an outcome and a direction', () => {
  for (const l of registry.loops) {
    assert.ok(l.area && l.outcome, l.id);
    assert.ok(['up', 'down'].includes(l.better), l.id);
    assert.ok(l.status !== 'running' || l.measure, `${l.id}: a running loop needs a measure`);
  }
});

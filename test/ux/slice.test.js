/** Held-out slices (tools/ux-eval/slice.mjs) and the default batch size (render.mjs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sliceFor, areaOf, SLICE_SIZE } from '../../tools/ux-eval/slice.mjs';
import { batchSize, DEFAULT_BATCH } from '../../tools/ux-eval/render.mjs';

// a 15-task held-out-shaped bank: 7 live, 3 start, 5 summary
const bank = [...['01', '02', '03', '04', '05', '06', '07'].map((n) => `hv3-live-${n}`), 'hv3-start-01', 'hv3-start-02', 'hv3-start-03', ...['01', '02', '03', '04', '05'].map((n) => `hv3-sum-${n}`)]
  .map((id) => ({ id }));

test('a slice is 5 tasks spread across areas, and every task comes up once every 3 rounds', () => {
  const ids = (r) => sliceFor(bank, { round: r }).tasks.map((t) => t.id);
  assert.equal(SLICE_SIZE, 5);
  const three = [ids(9), ids(10), ids(11)];
  for (const s of three) {
    assert.equal(s.length, 5);
    assert.ok(new Set(s.map((id) => areaOf({ id }))).size >= 2, `spans areas: ${s}`);
  }
  assert.deepEqual(three.flat().sort(), bank.map((t) => t.id).sort(), 'three rounds cover the bank once');
  assert.deepEqual(ids(12), ids(9), 'deterministic by round');
  assert.equal(sliceFor(bank, { round: 10 }).full, true, 'even rounds also run the full set');
  assert.equal(sliceFor(bank, { round: 11 }).full, false);
  assert.throws(() => sliceFor(bank, { round: NaN }), /--round/);
});

test('areas come from the task, else from an hv id, else one lane', () => {
  assert.equal(areaOf({ id: 'live-01', area: 'live' }), 'live');
  assert.equal(areaOf({ id: 'hv3-sum-02' }), 'sum');
  assert.equal(areaOf({ id: 'ho-04' }), 'all');
});

test('--batch alone is 15 a batch; a number still wins', () => {
  assert.equal(DEFAULT_BATCH, 15);
  assert.equal(batchSize(['--batch']), 15);
  assert.equal(batchSize(['--batch', '--ask']), 15);
  assert.equal(batchSize(['--batch', '10']), 10);
  assert.equal(batchSize([]), 0);
});

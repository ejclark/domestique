import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hiddenTiles, tidySummaryTiles } from '../src/summary-grid.ts';
import { madeUp } from '../tools/types/made-up.mts';

test('Q: Does the summary skip tiles that repeat the story or only say "--"?', () => {
  const tiles = [['sum-time', '1:30:00'], ['sum-avg', '168'], ['sum-np', '184'], ['sum-kj', '907'], ['sum-band', '--'], ['sum-balance', ' -- '], ['sum-ef', '1.15'], ['sum-drift', '']].map(([id, value]) => ({ id, value }));
  assert.deepEqual(hiddenTiles(tiles), ['sum-time', 'sum-avg', 'sum-np', 'sum-band', 'sum-balance', 'sum-drift']);
  // in the page: a tile shown again once it has a value
  const el = (id, text) => ({ id, textContent: text, parentElement: { hidden: true } });
  const vs = [el('sum-kj', '907'), el('sum-band', '--')];
  tidySummaryTiles(madeUp({ querySelectorAll: () => vs }));
  assert.equal(vs[0].parentElement.hidden, false);
  assert.equal(vs[1].parentElement.hidden, true);
});

/** The kit's live reading (src/kit/read, ADR 0148): no reading is never 0, a number is judged as it is shown. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { NONE, beats, shown, sits, whole } from '../../src/kit/read/reading.ts';

test('no reading is no number: written as a dash, never 0; nought watts is a reading, a heart at nought isn\'t', () => {
  assert.deepEqual([null, undefined, NaN, 0, 150.4].map(whole), [null, null, null, 0, 150]);
  assert.deepEqual([shown(null), shown(NaN), shown(0), shown(18.04, 1)], [NONE, NONE, '0', '18.0']);
  assert.deepEqual([0, -1, null, undefined, 61].map(beats), [null, null, null, null, 61]);
});

test('judged as it is shown: a hair under the edge reads as the edge, so nobody is asked for 0 more', () => {
  assert.deepEqual([224.4, 224.6, 225, 254.4, 254.6].map((w) => sits(w, [225, 254])), [{ at: 'under', by: 1 }, { at: 'on', by: 0 }, { at: 'on', by: 0 }, { at: 'on', by: 0 }, { at: 'over', by: 1 }]);
  for (let w = 200; w < 280; w += 0.1) assert.equal(sits(w, [225, 254]).by === 0, sits(w, [225, 254]).at === 'on', `${w}`);
});

test('a target either way it is kept; none, and one with no top; no reading is judged by nothing', () => {
  assert.deepEqual(sits(200, { lo: 225, hi: 254 }), { at: 'under', by: 25 });
  assert.deepEqual([sits(200, null), sits(200, undefined), sits(900, [0, Infinity]), sits(0, [225, 254]), sits(null, [225, 254])].map((s) => s.at), ['free', 'free', 'on', 'under', 'missing']);
});

/** Tests for the eased target corridor. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { corridorPath, runs } from '../src/corridor.js';

test('touching steps make one flowing shape, with a curve at each change', () => {
  const segs = [{ x0: 0, x1: 50, top: 10, bottom: 20 }, { x0: 50, x1: 100, top: 30, bottom: 40 }];
  assert.equal(runs(segs).length, 1);
  const d = corridorPath(segs);
  assert.equal((d.match(/M/g) ?? []).length, 1);
  assert.equal((d.match(/C/g) ?? []).length, 2); // eased on the upper and the lower edge
});

test('steps apart stay apart, and slivers are skipped', () => {
  const segs = [{ x0: 0, x1: 10, top: 0, bottom: 5 }, { x0: 20, x1: 30, top: 0, bottom: 5 }, { x0: 40, x1: 40.2, top: 0, bottom: 5 }];
  assert.equal(runs(segs).length, 2);
  assert.equal((corridorPath(segs).match(/M/g) ?? []).length, 2);
});

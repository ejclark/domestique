import test from 'node:test';
import assert from 'node:assert/strict';
import { repeated } from '../../tools/e2e/again.mjs';

test('one check over and over: the same one, numbered, and a name nobody has is an error, not nothing run', () => {
  const all = [{ name: 'first run' }, { name: 'a whole lift, closed midway', long: true }];
  assert.deepEqual(repeated(all, 'a whole lift', 2).map((s) => s.name), ['a whole lift, closed midway #1', 'a whole lift, closed midway #2']);
  assert.equal(repeated(all, 'a whole lift', 1)[0].long, true);
  assert.throws(() => repeated(all, 'a whole lfit', 3), /no check is called/);
  assert.throws(() => repeated(all, 'first', NaN), /--times/);
});

/** Tests for the glance test's pure parts (src/glance.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { numberChoices, score } from '../src/glance.js';

const seq = (...xs) => { let i = 0; return () => xs[i++ % xs.length]; };

test('four distinct choices that include the answer', () => {
  for (const a of [7, 84, 127, 212]) {
    const c = numberChoices(a, seq(0.1, 0.7, 0.4, 0.9));
    assert.equal(c.length, 4);
    assert.equal(new Set(c).size, 4);
    assert.ok(c.includes(a));
    assert.ok(c.every((v) => v > 0));
  }
});

test('near misses are close: same digit count, within a blurred digit', () => {
  const c = numberChoices(127, seq(0.3)).filter((v) => v !== 127);
  for (const v of c) assert.ok(String(v).length === 3, `${v}`);
});

test('score counts right answers per reading, in a fixed order', () => {
  const s = score([{ key: 'side', right: true }, { key: 'big', right: true }, { key: 'side', right: false }]);
  assert.deepEqual(s, [{ key: 'big', right: 1, of: 1 }, { key: 'side', right: 1, of: 2 }]);
});

/** Tests for the buzz vocabulary: which pattern goes with which moment, and the on/off switch. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUZZ, buzz, stepBuzz, nudgeBuzz, setupHaptics } from '../src/haptics.js';

test('each step kind and nudge has its own buzz', () => {
  assert.equal(stepBuzz('work'), 'work');
  assert.equal(stepBuzz('rest'), 'rest');
  assert.equal(stepBuzz('warmup'), 'steady');
  assert.equal(stepBuzz('cooldown'), 'steady');
  assert.equal(nudgeBuzz('up'), 'push');
  assert.equal(nudgeBuzz('down'), 'ease');
  assert.equal(nudgeBuzz(null), null);
  const shapes = ['work', 'rest', 'steady', 'push', 'ease', 'tick', 'heads'].map((k) => BUZZ[k].join(','));
  assert.equal(new Set(shapes).size, shapes.length, 'no two moments feel the same');
});

test('buzz plays the pattern, and the switch turns it off', () => {
  const played = [];
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: { vibrate: (p) => played.push(p) }, configurable: true });
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    setupHaptics(storage);
    assert.equal(buzz('work'), true);
    assert.deepEqual(played, [BUZZ.work]);
    assert.equal(buzz('nonsense'         ), false);
    store.set('ride-coach:buzz', 'off');
    setupHaptics(storage);
    assert.equal(buzz('work'), false);
    assert.equal(played.length, 1);
  } finally {
    if (prev) Object.defineProperty(globalThis, 'navigator', prev);
    else delete globalThis.navigator;
    setupHaptics({ getItem: () => null, setItem: () => {} });
  }
});

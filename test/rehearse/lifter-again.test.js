// The made-up lifter of the browser's whole lift (tools/rehearse/lifter.js): a "ready" the closed microphone never got is said again; one it got is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lifter } from '../../tools/rehearse/lifter.js';

/** A page that stands in a rest and waits for "ready". misses: how many of the first ones the microphone doesn't get; takes: it goes on when it hears one. */
async function stand({ misses, takes = true }) {
  let now = 0, over = false;
  const said = [], lost = [];
  const el = (textContent = '', dataset = {}) => ({ textContent, dataset, getClientRects: () => (over ? [] : [1]) });
  const page = { live: el('', { screen: 'rest', held: 'true' }), 'sets-done': el('1 of 22 sets'), exercise: el(), next: el('Row'), label: el(), wait: el() };
  const kept = Object.fromEntries(['window', 'document', 'speechSynthesis'].map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]));
  const ear = { lost, say: (w) => { said.push(now / 1000); if (said.length <= misses) lost.push(w); else if (takes) over = true; } };
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  put('window', { rehearsal: { now: () => now, sec: () => Math.round(now / 1000), run: async (ms) => { now += ms; }, says: [], ear } });
  put('document', { getElementById: (id) => page[id] });
  put('speechSynthesis', { speaking: false });
  const did = await lifter({ maxMin: 5 });
  for (const [k, d] of Object.entries(kept)) if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k];
  return { said, over: did.over, timedOut: Boolean(did.timedOut) };
}

test('a "ready" said while the microphone was closed is said again, and the lift goes on', async () => {
  const { said, over } = await stand({ misses: 1 });
  assert.equal(said.length, 2);
  assert.ok(over && said[1] - said[0] >= 8);
});
test('one the page heard and did nothing with is never said again: that stall is still seen', async () => {
  const { said, timedOut } = await stand({ misses: 0, takes: false });
  assert.deepEqual([said.length, timedOut], [1, true]);
});

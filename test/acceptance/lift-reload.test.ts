/** The page loads again in the middle of a lift, and the lifter is across the room (open-lift.ts; the browser's part: tools/e2e/lift-screens.mts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wasHere, isHere, openLines } from '../../src/strength/open-lift.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const kept = new Map();
globalThis.sessionStorage = madeUp({ getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) });
const open = { savedAt: 1_000_000, workout: { name: 'Easy day' }, session: { i: 0, phase: 'rest', steps: [{ kind: 'work', name: 'Curl' }, { kind: 'work', name: 'Curl' }], log: [{ kind: 'work' }] } };

test('Q: The page reloaded while I was on the bench. Do I have to walk to the laptop?', () => {
  isHere(true);
  assert.equal(wasHere(open, open.savedAt + 20_000), true, 'no: the same tab, moments ago');
  assert.equal(wasHere(open, open.savedAt + 20 * 60_000), false, 'twenty minutes later it asks first');
});

test('Q: I opened it in a second tab. Does a second coach start?', () => {
  isHere(false);
  assert.equal(wasHere(open, open.savedAt + 1000), false);
});

test('Q: Does the page only explain buttons that are there?', () => {
  assert.match(openLines(open, open.savedAt).keeps, /Done keeps.*New workout deletes/);
  const none = openLines({ ...open, session: { ...open.session, phase: 'set', log: [] } }, open.savedAt);
  assert.doesNotMatch(none.keeps, /Done/);
  assert.match(none.keeps, /New workout starts over/);
});

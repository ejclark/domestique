/** Before the first heavy press on the back two things stay on the screen: are the plates locked, and what to do under a weight that is stuck. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { safeLines, PLATES, STUCK, CLIPS } from '../../src/strength/safe-lines.js';
import { STUCK_SAY } from '../../src/strength/put-down.js';
import { LOCK_LINE, gearStep } from '../../src/strength/words.js';

const kit = { lightdb: true };
const step = (o) => ({ ex: 'db-bench', kind: 'work', set: 1, load: 'each', weight: 25, ...o });

test('is every plate locked, and what do I do if it gets stuck? Both stand there before the first heavy press', () => {
  assert.deepEqual(safeLines(step(), kit), [PLATES, ...STUCK]);
  assert.deepEqual(safeLines(step({ ex: 'incline-press' }), kit), [PLATES, ...STUCK]);
});

test('a fixed pair has no plates to look at', () => assert.deepEqual(safeLines(step({ weight: 8 }), kit), STUCK));

test('nothing before a warm-up, a later set, a lift that never goes over them, or no set at all', () => {
  for (const o of [{ kind: 'warmup' }, { set: 2 }, { ex: 'curl' }, { ex: 'row' }]) assert.deepEqual(safeLines(step(o), kit), [], JSON.stringify(o));
  assert.deepEqual(safeLines(null, kit), []);
});

test('a loaded bar: are the clips on? Said while it is loaded, and it stands there until the set', () => {
  const bar = { ex: 'ez-curl', load: 'ez', weight: 40 };
  assert.deepEqual(safeLines(step(bar), kit), [CLIPS]);
  assert.match(gearStep(null, bar, kit), /Clips on both ends\.$/);
  assert.deepEqual(safeLines(step({ ...bar, weight: 20 }), kit), [], 'an empty bar has nothing to hold');
  assert.doesNotMatch(gearStep(null, { ...bar, weight: 20 }, kit), /clips/i);
  assert.deepEqual(safeLines(step({ ...bar, set: 2 }), kit), []);
});

test('it says what the coach says, shorter', () => {
  const plain = (s) => s.toLowerCase().replace(/’/g, '\'').replace(/[^a-z' ]/g, '');
  for (const word of ['shake', 'no plate moves', 'dial']) for (const line of [LOCK_LINE, PLATES.join(' ')]) assert.ok(plain(line).includes(word), `${word}: ${line}`);
  for (const [lead, rest] of STUCK) assert.ok(plain(STUCK_SAY).includes(plain(`${lead} ${rest}`)), lead);
  for (const row of [PLATES, ...STUCK, CLIPS]) assert.ok(row.join(' ').length <= 46, 'one look a row');
});

test('the page has a place for it, on a phone and on a laptop', () => {
  const page = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), css = readFileSync(new URL('../../lift-safe.css', import.meta.url), 'utf8');
  assert.match(page, /id="safe"/); assert.match(page, /href="lift-safe\.css"/);
  assert.match(css, /orientation: portrait/); assert.match(css, /min-height: 421px/);
});

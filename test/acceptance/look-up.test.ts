/**
 * "How to do it" in the middle of a set. A reader opened it eight seconds before the first rep and came back to five counted
 * reps nobody had done. Whoever is reading isn't lifting: the set stands still, and there is time to get into place, with a 3, 2, 1, before the next rep.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from '../strength/page-dom.ts';
import { madeUp } from '../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
storage.set('domestique:strength:v2', JSON.stringify({ usual: { at: 0, weights: {} } })); // asked before (usual-ui.ts)
await import('../../src/strength/main.ts');

const $ = (id) => byId[id];
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await new Promise((ok) => setImmediate(ok)); } };
const live = () => $('live').dataset;
const reps = () => (/^Go/.test($('target').textContent) ? 0 : Number($('target').textContent.match(/\d+/)[0])); // "Go" until the first is done
const until = async (state) => { for (let k = 0; k < 400 && live().count !== state; k += 1) await advance(250); assert.equal(live().count, state); };
/** The lift shown on the figure, to its end: then the set is back by itself. */
const lookUp = async () => {
  $('how').click();
  await advance(500);
  assert.deepEqual([live().screen, live().lesson, $('how').textContent], ['set', 'true', 'Back to the set']);
  for (let k = 0; k < 400 && $('how').textContent !== 'How to do it'; k += 1) await advance(250);
  assert.equal($('how').textContent, 'How to do it');
};

test('Q: "I only looked up how it goes. Why does it say five?" Opened before the first rep, nothing is counted, however long they look', async () => {
  $('week').children.find((b) => /Easy day/.test(b.textContent)).click();
  startWell(mock);
  for (let k = 0; k < 20 && live().screen !== 'set'; k += 1) { if (live().screen === 'ready' && !$('done').hidden) $('done').click(); await advance(1000); }
  assert.match(live().count, /watch|lead/);
  await lookUp();
  await advance(500);
  assert.match(live().count, /watch|lead/, 'back before the first rep');
  await until('follow');
  assert.ok(reps() <= 1, `${reps()} reps`);
});

test('Q: "And in the middle?" The reps they had stand; there is time to get into place, and a 3, 2, 1 before the next one', async () => {
  for (let k = 0; k < 200 && reps() < 4; k += 1) await advance(250);
  assert.equal(reps(), 4);
  await lookUp();
  await advance(250);
  assert.match(live().count, /watch|lead/);
  await until('follow');
  assert.ok(reps() >= 4 && reps() <= 5, `${reps()} reps`);
  await until('finished');
  $('done').click();
  await advance(500);
  assert.equal(live().screen, 'rest');
});

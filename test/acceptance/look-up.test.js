/**
 * "How to do it" in the middle of a set. A reader opened it eight seconds before the first rep and came back to five counted
 * reps nobody had done. Whoever is reading isn't lifting: the set stands still, and a 3, 2, 1 comes before the next rep.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, nothingHurts } from '../strength/page-dom.js';

globalThis.fetch = async () => ({ ok: false });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.js');

const $ = (id) => byId[id];
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await new Promise((ok) => setImmediate(ok)); } };
const count = () => $('live').dataset.count;
const reps = () => Number($('target').textContent.match(/\d+/)?.[0] ?? 0);
const until = async (state) => { for (let k = 0; k < 200 && count() !== state; k += 1) await advance(250); assert.equal(count(), state); };

test('Q: "I only looked up how it goes. Why does it say five?" Opened before the first rep, nothing is counted, however long they read', async () => {
  $('week').children.find((b) => /Easy day/.test(b.textContent)).click();
  $('start').click();
  await advance(1000);

  nothingHurts(mock);
  for (let k = 0; k < 40 && $('live').dataset.screen !== 'set'; k += 1) { $('done').click(); await advance(1000); }
  await until('watch');
  $('how').click();
  if (!document.body.dataset.sheet) $('how').click(); // first the lift's own points, then everything
  assert.equal(document.body.dataset.sheet, 'live');
  await advance(90000);
  $('tech-close').click();
  await advance(500);
  assert.match(count(), /watch|lead/, 'back before the first rep');
  await until('follow');
  assert.ok(reps() <= 1, `${reps()} reps`);
});

test('Q: "And in the middle?" The reps they had stand; the next one waits for its own 3, 2, 1', async () => {
  for (let k = 0; k < 200 && reps() < 4; k += 1) await advance(250);
  $('how').click();
  if (!document.body.dataset.sheet) $('how').click();
  await advance(60000);
  $('tech-close').click();
  await advance(250);
  assert.equal(count(), 'lead');
  await until('follow');
  assert.ok(reps() >= 4 && reps() <= 5, `${reps()} reps`);
  await until('finished');
  $('done').click();
  await advance(500);
  assert.equal($('live').dataset.screen, 'rest', 'and the set was no quick one');
});

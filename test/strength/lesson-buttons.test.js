/** A day's new lifts with the buttons alone, and a workout they know: the first lift waits for a tap, the rest for the lesson. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { $, button, did, open, said, screen, shown, start, wait } from './lesson/walk.js';
import { storage } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { ON } from '../../src/strength/lesson/index.js';

const twice = ON.filter((ex) => !['reverse-lunge', 'reverse-crunch'].includes(ex));
await open({ voice: false, sessions: [did([...twice, 'reverse-lunge'], 8), did(twice, 11)] });
const before = JSON.stringify(JSON.parse(storage.get(KEY)).sessions);
await start();
const set = async () => { await wait(/lunge|Single/.test($('exercise').textContent) ? 80 : 48); $('done').click(); await wait(1); };

test('a lift done twice before teaches nothing, asks nothing and starts by itself, as it always did', async () => {
  await wait(3);
  assert.equal(screen(), 'set');
  while (!/lunge/i.test($('next').textContent) || screen() !== 'rest') { if (screen() === 'set') await set(); else { $('skip').click(); await wait(1); } }
  assert.equal(shown.some((s) => s.tone), false);
  assert.equal($('ask-box').hidden, true);
});

test('a lift they don’t know yet: its lesson, once', async () => {
  const at = shown.length;
  await wait(44); // 20 to land, then the lesson
  assert.deepEqual(shown.slice(at).filter((s) => s.tone).map((s) => s.tone), ['wrong', 'right', 'why']);
  assert.ok(shown.slice(at).filter((s) => s.tone).every((s) => s.on === 'true'), 'each line is drawn: an unlit one is out of sight, and a cross with no words says nothing');
});

test('sent away with "Skip rest", and brought back with "Tell me more"', async () => {
  $('skip').click();
  await wait(1);
  assert.equal(screen(), 'set');
  await set();
  await wait(12); // the crunch's lesson is on, and the rest was 18 seconds
  assert.equal(screen(), 'rest');
  await wait(36);
  assert.equal(screen(), 'set', 'with no microphone the clock goes on by itself once it is over');
  $('how').click();
  await wait(4);
  assert.equal($('steps').dataset.tone, 'wrong');
  await wait(14);
  assert.equal($('steps').hidden, true, 'played through, and back to the set');
});

test('the workouts saved before are untouched, and what was taught is noted without a word of it', () => {
  assert.equal(JSON.stringify(JSON.parse(storage.get(KEY)).sessions), before);
  assert.ok(said.some((s) => s.text === 'Not this: legs swing, hips stay down.'));
});

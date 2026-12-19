import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StrengthStore, memoryStorage, KEY, KEEP } from '../../src/strength/store.js';
import { TEMPLATES } from '../../src/strength/library.js';

test('a fresh phone gets the templates, default kit, supersets on', () => {
  const st = new StrengthStore(memoryStorage());
  assert.deepEqual(st.workout('a'), TEMPLATES.a);
  assert.equal(st.kit.dbMax, 50);
  assert.equal(st.data.superset, true);
});

test('edits, kit and sessions survive a reload; reset goes back to the template', () => {
  const mem = memoryStorage();
  const st = new StrengthStore(mem);
  const w = st.workout('a');
  w.items[0].weight = 45;
  st.setWorkout(w);
  st.setKit({ dbMax: 70 });
  st.addSession({ name: 'Full body A', minutes: 28 });
  const again = new StrengthStore(mem);
  assert.equal(again.workout('a').items[0].weight, 45);
  assert.equal(again.kit.dbMax, 70);
  assert.equal(again.kit.dbStep, 5, 'other kit fields kept');
  assert.equal(again.sessions.length, 1);
  again.resetWorkout('a');
  assert.equal(new StrengthStore(mem).workout('a').items[0].weight, 35);
});

test('the template itself is never changed by an edit', () => {
  const st = new StrengthStore(memoryStorage());
  st.workout('a').items[0].weight = 99;
  assert.equal(TEMPLATES.a.items[0].weight, 35);
});

test('keeps the newest sessions only', () => {
  const st = new StrengthStore(memoryStorage());
  for (let k = 0; k < KEEP + 5; k++) st.addSession({ k });
  assert.equal(st.sessions.length, KEEP);
  assert.equal(st.sessions[0].k, KEEP + 4);
});

test('a broken saved value starts fresh instead of breaking the page', () => {
  const mem = memoryStorage();
  mem.setItem(KEY, '{nope');
  assert.deepEqual(new StrengthStore(mem).workout('b'), TEMPLATES.b);
});

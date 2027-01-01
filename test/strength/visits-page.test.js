/** The page itself, over a day with a break in it: stopped after a few lifts, back at night, finished. A made-up lifter. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, nothingHurts, storage } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { K } from '../../src/saved-keys.js';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';

const kept = new Map();
const later = (result) => { const r = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const shelf = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: structuredClone(kept.get(id)) }), getAll: () => ({ result: [...kept.values()].map((v) => structuredClone(v)) }), getAllKeys: () => ({ result: [...kept.keys()] }), delete: (id) => { kept.delete(id); return {}; } };
globalThis.indexedDB = { open: () => later({ transaction: () => { const tx = { objectStore: () => shelf }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) };
globalThis.cancelAnimationFrame = () => {};
globalThis.fetch = async () => ({ ok: false });
const MONDAY = new Date(2027, 0, 11, 7, 30).getTime(), H = 3600000;
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: MONDAY });
const day = resolveDay('u4a', { kit: DEFAULT_KIT }), done = ['db-bench', 'row'];
const step = (it, k) => ({ kind: 'work', ex: it.ex, name: EXERCISES[it.ex].name, load: EXERCISES[it.ex].load, set: k + 1, of: it.sets, reps: it.reps, low: it.low, high: it.high, weight: it.weight, restSec: 90, rir: [2, 3] });
const steps = day.items.flatMap((it) => Array.from({ length: it.sets }, (_, k) => step(it, k))), log = steps.filter((s) => done.includes(s.ex)).map((s) => ({ ...s, rir: 2, t: MONDAY }));
const began = MONDAY - 20 * 60000;
storage.set(KEY, JSON.stringify({ days: 4, startAt: 1, planAt: MONDAY - 7.5 * H, ease: false, buddy: false, gearSeen: true, superset: false, usual: { at: 0, weights: {} }, lifts: {}, sessions: [] }));
storage.set(K.liftOpen, JSON.stringify({ savedAt: MONDAY - 1000, dayId: 'u4a', watch: false, workout: day, session: { steps, phase: 'rest', i: log.length - 1, log, pending: null, startedAt: began, awayMs: 0, raised: [], limits: [], times: {}, restSec: 90, restEnd: MONDAY + 60000 } }));
await import('../../src/strength/main.js');
const $ = (id) => byId[id], text = (id) => $(id).textContent.replace(/\s+/g, ' ').trim(), value = () => JSON.parse(storage.get(KEY));
const settle = async () => { for (let i = 0; i < 600; i++) await Promise.resolve(); };
const advance = (ms) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); };

test('Q: "I have to leave after two lifts. What happens to the rest?" It says how many are left and until when, and the page opens on them tonight', async () => {
  $('open-done').click(); await settle();
  assert.equal(text('sum-title'), 'Done for now');
  assert.equal(text('sum-still'), '3 lifts left, open today.');
  assert.match(text('sum-next'), /^Still open/);
  assert.equal(value().sessions.length, 1, 'saved, as any workout is');
  $('again').click(); await settle();
  mock.timers.setTime(MONDAY + 11 * H);
  mock.timers.tick(20000); // the page looks at the time by itself
  assert.equal(text('left-title'), '3 left');
  assert.equal($('left-over').hidden, false, 'the page opens on it');
});

test('Q: "It’s evening. How do I go on?" One button: only what is left, a question about aches as before any workout, and a light set first', async () => {
  $('left-later').click(); await settle();
  assert.equal($('left-over').hidden, true, 'put aside');
  assert.match(text('left-row-title'), /^3 lifts left in Bench and rows/);
  assert.equal(text('left-row-sub'), 'Open today');
  assert.match(text('today-title'), /Bench and rows/, 'its name, not Done: it isn’t over');
  assert.equal($('live').hidden, true, 'and nothing began');
  const was = JSON.stringify(value());
  mock.timers.tick(20000);
  assert.equal(JSON.stringify(value()), was, 'later writes nothing down');
  assert.equal(text('start'), 'Carry on Bench and rows', 'the big button goes on with it, and says so');
  assert.deepEqual([$('start').classList.contains('st-early'), $('start').classList.contains('st-left')], [false, false], 'in full color, and not in the look of the reps left, which spilled its words out on a phone');
  assert.match(text('start-day'), /^Start .+ instead$/, 'the plan’s own next workout is one button down');
  assert.equal($('start-day').hidden, false);
  assert.equal($('done-by').hidden, true, 'that time was the other workout’s');
  assert.match(text('today-meta'), /^3 lifts, about \d+ min left$/, 'the time is for what is left');
  assert.equal($('day-lifts').children.length, 3, 'and so are the lifts beside it');
  $('left-row').click();
  assert.equal($('left-over').hidden, false, 'and it comes back at a tap');
  assert.deepEqual([$('start').textContent.startsWith('Start'), $('start-day').hidden, $('done-by').hidden], [true, true, false], 'as it was');
  assert.equal(text('left-title'), '3 left');
  assert.match(text('left-go'), /^Carry on\s*About \d+ min$/);
  assert.equal($('left-menu').children.length, 5, 'the whole day in pictures');
  $('left-later').click(); await settle();
  $('start').click(); await settle(); // put aside, and then Start: the unfinished one, not another
  assert.equal($('live').hidden, false);
  nothingHurts(mock); await settle();
  advance(5000);
  const on = JSON.parse(storage.get(K.liftOpen));
  assert.deepEqual([on.partOf, on.workout.items.map((it) => it.ex)], [began, ['close-press', 'hammer-curl', 'lateral-raise']]);
  assert.equal(on.session.steps[0].kind, 'warmup', 'he has cooled down: light first');
});

test('Q: "And when I stop again?" The second go is saved beside the first; the finish shows both; the plan counts one workout, on Monday', async () => {
  for (let n = 0; n < 400 && value().sessions.length < 2 && $('summary').hidden; n++) {
    advance(3000);
    if (!$('done').hidden) $('done').click();
    if (n > 40) { $('finish').click(); if (!$('sure').hidden) $('sure-go').click(); }
  }
  await settle();
  const [second, first] = value().sessions;
  assert.equal(second.partOf, first.at);
  assert.equal(first.setsDone, 8, 'the first go is as it was');
  assert.ok(second.setsDone > 0);
  assert.equal(kept.get(second.at).partOf, first.at, 'on its own row too');
  const tiles = $('sum-menu').children;
  assert.equal(tiles.length, 5);
  const all = first.setsDone + second.setsDone;
  assert.match(text('sum-facts'), new RegExp(`^${all} (of \\d+ )?sets?\\b.* ${first.minutes + second.minutes} min$`), 'the sets and the time of both, not of the last one');
  assert.match(text('sum-line'), new RegExp(`^(${all} sets in ${first.minutes + second.minutes} minutes|.* more than last time)$`));
  assert.match(text('sum-at'), /^Done at .*, 2 visits$/);
  assert.deepEqual(tiles.slice(0, 3).map((t) => t.dataset.did), ['true', 'true', value().sessions[0].lifts.find((l) => l.ex === 'close-press').done >= 4 ? 'true' : 'false'], 'this morning’s lifts are bright as well');
});

test('Q: "It’s the next evening, and I never finished." It is gone without a word, and nobody asks what got in the way', async () => {
  $('again').click(); await settle();
  mock.timers.setTime(MONDAY + 25 * H);
  mock.timers.tick(20000); await settle();
  assert.equal($('left-over').hidden, true);
  assert.equal($('left-row').hidden, true);
  assert.equal($('week-note').hidden, true);
});

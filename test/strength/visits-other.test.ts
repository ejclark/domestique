/** The start page with an easy day left open, and a plan whose next workout has other lifts: the page is about the one Start goes on with. A made-up lifter. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';
import { K } from '../../src/saved-keys.ts';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { resolveDay } from '../../src/strength/program.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const kept = new Map();
const later = <T,>(result: T) => { const r: { result: T, onsuccess?: () => void } = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const shelf = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: structuredClone(kept.get(id)) }), getAll: () => ({ result: [...kept.values()].map((v) => structuredClone(v)) }), getAllKeys: () => ({ result: [...kept.keys()] }), delete: (id) => { kept.delete(id); return {}; } };
globalThis.indexedDB = madeUp({ open: () => later({ transaction: () => { const tx: { objectStore: () => typeof shelf, oncomplete?: () => void } = { objectStore: () => shelf }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) });
globalThis.cancelAnimationFrame = () => {};
globalThis.fetch = madeUp(async () => ({ ok: false }));
const MONDAY = new Date(2027, 0, 11, 7, 30).getTime(), H = 3600000;
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: MONDAY });
const day = resolveDay('easy', { kit: DEFAULT_KIT }), done = resolveDay('easy', { kit: DEFAULT_KIT }).items.slice(0, 2).map((it) => it.ex);
const step = (it, k) => ({ kind: 'work', ex: it.ex, name: EXERCISES[it.ex].name, load: EXERCISES[it.ex].load, set: k + 1, of: it.sets, reps: it.reps, low: it.low, high: it.high, weight: it.weight, restSec: 90, rir: [2, 3] });
const steps = day.items.flatMap((it) => Array.from({ length: it.sets }, (_, k) => step(it, k))), log = steps.filter((s) => done.includes(s.ex)).map((s) => ({ ...s, rir: 2, t: MONDAY }));
const began = MONDAY - 20 * 60000;
storage.set(KEY, JSON.stringify({ days: 3, startAt: 1, planAt: MONDAY - 7.5 * H, ease: false, buddy: false, gearSeen: true, superset: false, usual: { at: 0, weights: {} }, lifts: {}, sessions: [] }));
storage.set(K.liftOpen, JSON.stringify({ savedAt: MONDAY - 1000, dayId: 'easy', watch: false, workout: day, session: { steps, phase: 'rest', i: log.length - 1, log, pending: null, startedAt: began, awayMs: 0, raised: [], limits: [], times: {}, restSec: 90, restEnd: MONDAY + 60000 } }));
await import('../../src/strength/main.ts');
const $ = (id) => byId[id], text = (id) => $(id).textContent.replace(/\s+/g, ' ').trim();
const settle = async () => { for (let i = 0; i < 600; i++) await Promise.resolve(); };

test('Q: "I put the rest of my easy day off. What does this page start?" The easy day, by name, with its own lifts and time', async () => {
  $('open-done').click(); await settle();
  $('again').click(); await settle();
  mock.timers.setTime(MONDAY + 2 * H);
  mock.timers.tick(20000);
  $('left-later').click(); await settle();
  assert.equal(text('start'), 'Carry on Easy day');
  assert.match(text('today-title'), /^\w+, \w+ · Easy day · about \d+ min left$|^\w+, \w+\s*Easy day\s*about \d+ min left$/);
  const left = day.items.length - 2;
  assert.equal($('plan').all().filter((e) => e.className === 'st-tile-go').length, left);
  const week = () => $('day-week').children.map((c) => c.textContent).filter((t) => !/Rest$/.test(t));
  assert.deepEqual(week().slice(0, 2), ['MonEasy', 'WedDay A'], 'today in the week is that workout too, and the plan moves on by a day');
  assert.equal(text('week-sub'), '0 of 3 done · Easy day today, then Day A');
  const next = $('day-week').children.find((c) => c.textContent === 'WedDay A'); next.control.click();
  assert.deepEqual([$('start').hidden, $('day-do').textContent], [true, 'Do it today'], 'the plan’s own next workout is a day away in the week');
  $('day-do').click(); assert.deepEqual([text('start'), $('day-undo').hidden], ['Start Day A', false]);
  $('day-undo').click(); assert.equal(text('start'), 'Carry on Easy day');
  $('front-line').click(); await settle();
  assert.equal($('left-over').hidden, false, 'and what is left comes back at a press');
});

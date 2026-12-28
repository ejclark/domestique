/** A page closed in the middle of a second go, or after something hurt, and ended from the start screen. A made-up lifter. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.js';
import { KEY } from '../../src/strength/store.js';
import { K } from '../../src/saved.js';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';

const kept = new Map();
const later = (result) => { const r = { result }; queueMicrotask(() => r.onsuccess?.()); return r; };
const shelf = { put: (v) => { kept.set(v.id, structuredClone(v)); return {}; }, get: (id) => ({ result: structuredClone(kept.get(id)) }), getAll: () => ({ result: [...kept.values()].map((v) => structuredClone(v)) }), getAllKeys: () => ({ result: [...kept.keys()] }), delete: (id) => { kept.delete(id); return {}; } };
globalThis.indexedDB = { open: () => later({ transaction: () => { const tx = { objectStore: () => shelf }; queueMicrotask(() => queueMicrotask(() => tx.oncomplete())); return tx; }, close() {} }) };
globalThis.cancelAnimationFrame = () => {};
globalThis.fetch = async () => ({ ok: false });
const H = 3600000, NOW = new Date(2027, 0, 11, 19, 30).getTime(), root = NOW - 12 * H, began = NOW - 20 * 60000;
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: NOW });
const day = resolveDay('u4a', { kit: DEFAULT_KIT }), done = ['db-bench', 'row'];
const step = (it, k) => ({ kind: 'work', ex: it.ex, name: EXERCISES[it.ex].name, load: EXERCISES[it.ex].load, set: k + 1, of: it.sets, reps: it.reps, low: it.low, high: it.high, weight: it.weight, restSec: 90, rir: [2, 3] });
const stepsOf = (items) => items.flatMap((it) => Array.from({ length: it.sets }, (_, k) => step(it, k)));
const log1 = stepsOf(day.items).filter((s) => done.includes(s.ex)).map((s) => ({ ...s, rir: 2, t: root }));
const first = { dayId: 'u4a', name: day.name, at: root, coached: true, minutes: 20, setsDone: 8, setsPlanned: 19, reps: 80, upCount: 0, lifts: day.items.map((it) => ({ ex: it.ex, name: it.ex, done: done.includes(it.ex) ? 4 : 0 })) };
kept.set(root, { ...first, id: root, items: day.items, weights: {}, log: log1, end: root + 1e6, changed: root });
const rest = { ...day, items: day.items.slice(2) }, steps = stepsOf(rest.items);
storage.set(KEY, JSON.stringify({ days: 4, startAt: 1, planAt: NOW - 19.5 * H, ease: false, buddy: false, gearSeen: true, superset: false, usual: { at: 0, weights: {} }, lifts: {}, sessions: [first] }));
const open = (more) => storage.set(K.liftOpen, JSON.stringify({ savedAt: Date.now() - 600000, dayId: 'u4a', watch: false, workout: rest, partOf: root, ...more, session: { steps, phase: 'rest', i: 3, log: steps.slice(0, 4).map((s) => ({ ...s, rir: 2, t: began })), pending: null, startedAt: began, awayMs: 0, raised: [], limits: [], times: {}, restSec: 90, restEnd: NOW } }));
open({});
await import('../../src/strength/main.js');
const settle = async () => { for (let i = 0; i < 600; i++) await Promise.resolve(); };
const value = () => JSON.parse(storage.get(KEY));

test('Q: "The page closed in my second go and I ended it from the first screen." It is still the same workout, and its day is the first go’s', async () => {
  byId['open-done'].click(); await settle(); // at once, before the sets of the first go are read
  assert.equal(byId['sum-menu'].children.length, 5, 'the whole day in pictures all the same');
  assert.match(byId['sum-next'].textContent, /^Still open/);
  assert.deepEqual(value().sessions.map((s) => s.partOf ?? null), [root, null]);
  assert.match(byId['sum-still'].textContent, /^2 lifts left, open today\.$/);
});

test('Q: "It hurt, the page closed, and I ended it there." Nothing more of it is offered', async () => {
  byId['again'].click(); await settle();
  assert.equal(byId['left-over'].hidden, false, 'before: two lifts are');
  storage.set(KEY, JSON.stringify({ ...value(), sessions: [first] })); kept.delete(began);
  open({ calm: true });
  mock.timers.tick(20000); await settle();
  globalThis.dispatchEvent?.(new Event('pageshow'));
  byId['open-done'].click(); await settle();
  assert.doesNotMatch(byId['sum-still'].textContent, /open until/);
  byId['again'].click(); await settle();
  assert.equal(byId['left-over'].hidden, true);
  assert.equal(byId['left-row'].hidden, true);
});

/** A lift done lighter in the morning, and something that hurts told at night, before the rest of the workout: on the page itself (ADR 0157). A made-up lifter. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';
import { K } from '../../src/saved-keys.ts';
import { DEFAULT_KIT, EXERCISES } from '../../src/strength/library.ts';
import { resolveDay } from '../../src/strength/program.ts';

globalThis.cancelAnimationFrame = () => {};
Object.assign(globalThis, { fetch: async () => ({ ok: false }) });
const MONDAY = new Date(2027, 0, 11, 7, 30).getTime(), H = 3600000;
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: MONDAY });
const day = resolveDay('u4a', { kit: DEFAULT_KIT }), done = ['db-bench', 'row'];
const step = (it, k) => ({ kind: 'work', ex: it.ex, name: EXERCISES[it.ex].name, load: EXERCISES[it.ex].load, set: k + 1, of: it.sets, reps: it.reps, low: it.low, high: it.high, weight: it.weight, restSec: 90, rir: [2, 3] });
const steps = day.items.flatMap((it) => Array.from({ length: it.sets }, (_, k) => step(it, k))), log = steps.filter((s) => done.includes(s.ex)).map((s) => ({ ...s, rir: 2, t: MONDAY, ...(s.ex === 'db-bench' && { weight: 30, reps: 10 }) }));
const began = MONDAY - 20 * 60000;
storage.set(KEY, JSON.stringify({ days: 4, startAt: 1, planAt: MONDAY - 7.5 * H, ease: false, buddy: false, gearSeen: true, superset: false, usual: { at: 0, weights: {} }, lifts: { 'db-bench': { weight: 35, reps: 10 } }, sessions: [] }));
storage.set(K.liftOpen, JSON.stringify({ savedAt: MONDAY - 1000, dayId: 'u4a', watch: false, workout: { ...day, items: day.items.map((it) => (it.ex === 'db-bench' ? { ...it, weight: 35, last: 'hold', guess: false } : it)) }, session: { steps, phase: 'rest', i: log.length - 1, log, pending: null, startedAt: began, awayMs: 0, raised: [], limits: [], times: {}, restSec: 90, restEnd: MONDAY + 60000 } }));
await import('../../src/strength/main.ts');
const $ = (id) => byId[id], value = () => JSON.parse(storage.get(KEY));
const settle = async () => { for (let i = 0; i < 600; i++) await Promise.resolve(); };
const advance = (ms) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); };
const bench = () => { const { weight, last } = value().lifts['db-bench']; return [weight, last]; };

test('Q: "I did the bench light this morning. Tonight my shoulder hurts." The bench is in no list any more, and it stays lighter all the same', async () => {
  $('open-done').click(); await settle();
  assert.deepEqual(bench(), [35, 'light'], 'so far a light day');
  $('again').click(); await settle();
  mock.timers.setTime(MONDAY + 11 * H); mock.timers.tick(20000);
  $('left-go').click(); await settle();
  const tap = async (words: string) => { advance(750); $('ask-box').all().find((e) => e.tagName === 'BUTTON' && e.textContent.startsWith(words)).click(); await settle(); };
  await tap('Shoulder'); await tap('Only with weight'); await tap('No');
  for (let n = 0; n < 400 && value().sessions.length < 2; n++) {
    advance(3000);
    if (!$('done').hidden) $('done').click();
    if (n > 40) { $('finish').click(); if (!$('sure').hidden) $('sure-go').click(); }
  }
  await settle();
  assert.equal(value().sessions[0].lifts.some((l: {ex: string}) => l.ex === 'db-bench'), false, 'it was no part of the second go');
  assert.deepEqual(bench(), [30, 'hold']);
});

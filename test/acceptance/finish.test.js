/**
 * Ending and storing a ride, one open ride at a time (ADR 0046). The rider's questions, each with its answer key:
 * 1. "Is my ride safe if the phone dies?"  2. "I hop in and out to test: does that pollute anything?"
 * 3. "Does a 5-minute cool-down count?"  4. "What do I do on the finish screen?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RideLog } from '../../src/ride-log.js';
import { History, idbBackend, memoryBackend, shouldKeep } from '../../src/history.js';
import { fileLeftovers, countRide } from '../../src/ride-keep.js';
import { finishModel, finishHtml, noteHtml } from '../../src/finish.js';
import { loadBests, loadSteady } from '../../src/summary.js';

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
};
const T0 = Date.UTC(2026, 11, 23, 15, 0);
/** A made-up ride's log: `sec` seconds at `watts`, last saved as its last second was written. */
function logOf(sec, { at = T0, watts = 160, hr = 140, stopped = false, open = true } = {}) {
  const samples = Array.from({ length: sec }, (_, i) => ({ t: at + i * 1000, watts, hr, rpm: 85, mph: 18 }));
  const events = [{ t: at, type: 'ride-start' }, ...(stopped ? [{ t: at + sec * 1000, type: 'ride-stop' }] : [])];
  return { startedAt: new Date(at).toISOString(), version: 'test', open, samples, events, savedAt: at + sec * 1000 };
}
const rider = { ftp: 200, maxHr: 190, lthr: 173 };
const put = (s, data) => s.setItem(RideLog.KEY, JSON.stringify(data));

test('1. A ride the page closed on waits, however late the app opens again, and is not filed behind the rider\'s back', async () => {
  const s = store();
  put(s, logOf(1200));
  assert.equal(RideLog.waiting(s).samples.length, 1200);
  const h = new History(memoryBackend());
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
  assert.deepEqual(await h.list(), []);
  assert.ok(RideLog.waiting(s));
});

test('1. A kept ride whose save failed is filed the next time the app opens, once', async () => {
  const s = store();
  put(s, logOf(300, { stopped: true, open: false }));
  const full = new History({ ...memoryBackend(), put: async () => { throw new Error('QuotaExceededError'); } });
  assert.deepEqual(await fileLeftovers({ storage: s, history: full, rider }), []);
  const h = new History(memoryBackend());
  assert.equal((await fileLeftovers({ storage: s, history: h, rider })).length, 1);
  assert.equal((await h.get(T0)).samples.length, 300);
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
});

test('1. Starting over a kept ride that is not filed yet sets it aside; it is filed later', async () => {
  const s = store();
  put(s, logOf(1200, { stopped: true, open: false }));
  const next = new RideLog(s);
  next.start(T0 + 7200000, 'test');
  next.sample(T0 + 7201000, { hr: 100, watts: 90, rpm: 80, mph: 12 });
  next.save();
  const h = new History(memoryBackend());
  await fileLeftovers({ storage: s, history: h, rider });
  assert.deepEqual((await h.list()).map((r) => r.id), [T0], 'the ride under way is not filed');
  assert.equal(RideLog.waiting(s).startedAt, next.data.startedAt);
});

test('1. A ride already in Past rides whole is left alone; an old stop under a minute stays out, as it was meant to', async () => {
  const h = new History(memoryBackend());
  await h.save({ startedAt: T0, sum: { mine: true }, samples: logOf(600).samples });
  const s = store();
  put(s, logOf(600, { stopped: true, open: false }));
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
  assert.deepEqual((await h.get(T0)).sum, { mine: true });
  const old = logOf(40, { at: T0 + 9e6, stopped: true });
  delete old.open;
  put(s, old);
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
  const minute = logOf(60, { at: T0 + 9e6, stopped: true });
  delete minute.open;
  put(s, minute);
  assert.equal((await fileLeftovers({ storage: s, history: h, rider })).length, 1, 'an old one of a minute was meant to be kept');
  put(s, logOf(1, { at: T0 + 1e7, stopped: true, open: false }));
  assert.equal((await fileLeftovers({ storage: s, history: h, rider })).length, 1, 'a kept one of any length');
});

test('2. A ride thrown away is gone once the next one starts, and never reaches Past rides', async () => {
  const s = store();
  put(s, logOf(40, { stopped: true }));
  RideLog.mark(s, { dropped: true, open: false });
  const h = new History(memoryBackend());
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
  const next = new RideLog(s);
  next.start(T0 + 60000, 'test');
  next.save();
  assert.equal(s.length, 1, 'nothing of it is left');
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
});

test('2. A ride discarded in the app from before ADR 0046 stays discarded: the first open after the update files nothing', async () => {
  const s = store();
  const old = logOf(600);
  delete old.open;
  old.events.push({ t: T0 + 700000, type: 'ride-resumed' }, { t: T0 + 700000, type: 'ride-stop', text: 'discarded after reload' });
  put(s, old);
  const h = new History(memoryBackend());
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
  assert.deepEqual(await h.list(), []);
  assert.equal(RideLog.waiting(s), null);
});

test('1. A save the phone gives up on as it commits is an error, not a silence', async () => {
  const tx = { objectStore: () => ({ put: () => ({}) }), error: new Error('QuotaExceededError') };
  const db = { transaction: () => { setTimeout(() => tx.onabort?.()); return tx; } };
  const idb = { open: () => { const req = { result: db }; setTimeout(() => req.onsuccess()); return req; } };
  const late = new Promise((ok) => setTimeout(ok, 200, 'silence'));
  assert.match(String(await Promise.race([idbBackend(idb).put({ id: 1 }).catch((e) => e), late])), /Quota/);
});

test('2. A best counts when the ride is kept, not when it is stopped', () => {
  const s = store();
  countRide(s, { bests: [{ sec: 60, w: 210 }], steady: { zone: 2, drift: 3, minutes: 25 } }, '2026-12-23');
  assert.deepEqual(loadBests(s), { 60: 210 });
  assert.equal(loadSteady(s).length, 1);
  countRide(s, { bests: [{ sec: 60, w: 190 }] }, '2026-12-24');
  assert.deepEqual(loadBests(s), { 60: 210 });
  assert.equal(loadSteady(s).length, 1);
});

test('3. Any length counts: a 5-minute cool-down is kept like an hour; a demo or a ride with no reading is not', () => {
  assert.equal(shouldKeep({ demo: false, movingMs: 300000 }), true);
  assert.equal(shouldKeep({ demo: false, movingMs: 1000 }), true);
  assert.equal(shouldKeep({ demo: true, movingMs: 3600000 }), false);
  assert.equal(shouldKeep({ demo: false, movingMs: 0 }), false);
});

const base = { sum: { moving: '45:01', title: '5 × 3 min VO2', avgW: 148, tss: 57 }, samples: logOf(2701).samples, ftp: 200, maxHr: 190 };
const acts = (o) => [...finishHtml(finishModel({ ...base, ...o })).matchAll(/class="(fin-\w+)" data-finish-act="(\w+)"/g)].map((m) => (m[1] === 'fin-main' ? m[2].toUpperCase() : m[2]));

test('4. After Stop: one lead number, Done first, and the ways on beside it', () => {
  const m = finishModel(base);
  assert.equal(m.time, '45:01');
  assert.equal(m.status, 'Stopped');
  assert.deepEqual(m.facts, [['148 W', 'avg power'], ['140 bpm', 'avg heart rate'], ['57', 'load']]);
  assert.equal(m.bars.length, 60);
  assert.deepEqual(acts({}), ['DONE', 'resume', 'fresh', 'story']);
  assert.deepEqual(acts({ talked: true }), ['DONE', 'resume', 'fresh', 'story', 'copy']);
  assert.match(finishHtml(m), /Done keeps this ride\. New ride deletes it\./);
});

test('4. A ride left open leads with Resume and says when it was', () => {
  const m = finishModel({ ...base, waited: true, timeZone: 'America/Chicago' });
  assert.equal(m.status, 'Left open');
  assert.equal(m.title, 'Wed, Dec 23, 9:00 AM');
  assert.deepEqual(acts({ waited: true }), ['RESUME', 'done', 'fresh', 'story']);
});

test('4. With no reading there is nothing to keep, so the report leads; a short ride draws no gaps', () => {
  const none = { samples: [{ t: T0 }], sum: { moving: '0:00' }, talked: true };
  assert.deepEqual(acts(none), ['COPY', 'done', 'resume', 'fresh']);
  assert.deepEqual(acts({ ...none, copied: true }), ['DONE', 'resume', 'fresh', 'copy']);
  assert.doesNotMatch(finishHtml(finishModel({ ...base, ...none })), /keeps this ride/);
  const short = finishModel({ ...base, samples: logOf(41).samples });
  assert.ok(short.bars.length > 0 && short.bars.every((b) => b > 0));
});

test('4. The start screen then says what became of the ride, with the one tap that may be wanted', () => {
  assert.match(noteHtml('saved', '45:01'), /45:01 ride saved\..*See it/);
  assert.match(noteHtml('deleted', '0:41'), /0:41 ride deleted\..*Undo/);
  assert.match(noteHtml('failed', '45:01'), /not saved yet.*Save the file/);
});

/**
 * Ending and storing a ride (ADR 0045). The rider's questions, each with its answer key:
 * 1. "Is my ride safe if the phone dies?"  2. "Did that test count?"  3. "I stopped by accident, now what?"
 * 4. "What do I do on the finish screen?"  5. "Which of these were real rides?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RideLog } from '../../src/ride-log.js';
import { History, memoryBackend, shouldKeep } from '../../src/history.js';
import { TEST_UNDER_MS, kindOf, counted, countRide, uncountRide } from '../../src/ride-kind.js';
import { fileLeftovers, rideFromLog } from '../../src/ride-keep.js';
import { finishModel, finishHtml, KEEP_RIDING_MS } from '../../src/finish.js';
import { loadBests, loadSteady } from '../../src/summary.js';

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
};
const T0 = Date.UTC(2026, 11, 23, 15, 0);
/** A made-up ride's log: `sec` seconds at `watts`, last saved as its last second was written. */
function logOf(sec, { at = T0, watts = 160, hr = 140, stopped = false } = {}) {
  const samples = Array.from({ length: sec }, (_, i) => ({ t: at + i * 1000, watts, hr, rpm: 85, mph: 18 }));
  const events = [{ t: at, type: 'ride-start' }, ...(stopped ? [{ t: at + sec * 1000, type: 'ride-stop' }] : [])];
  return { startedAt: new Date(at).toISOString(), version: 'test', samples, events, savedAt: at + sec * 1000 };
}
const rider = { ftp: 200, maxHr: 190, lthr: 173 };
const CURRENT = 'ride-coach:current-log';

test('1. A ride the phone cut off is in Past rides when the app opens again, however late', async () => {
  const s = store();
  s.setItem(CURRENT, JSON.stringify(logOf(1200)));
  const h = new History(memoryBackend());
  const filed = await fileLeftovers({ storage: s, history: h, rider });
  assert.equal(filed.length, 1);
  assert.equal(filed[0].cutOff, true);
  const [r] = await h.list();
  assert.equal(r.id, T0);
  assert.equal(r.sum.moving, '20:00');
  assert.equal((await h.get(T0)).samples.length, 1200);
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), [], 'filed once');
});

test('1. Tapping Start over a cut-off ride sets it aside instead of writing over it', async () => {
  const s = store();
  s.setItem(CURRENT, JSON.stringify(logOf(1200)));
  const next = new RideLog(s);
  next.start(T0 + 2 * 3600000, 'test');
  next.sample(T0 + 2 * 3600000 + 1000, { hr: 100, watts: 90, rpm: 80, mph: 12 });
  next.save();
  const h = new History(memoryBackend());
  await fileLeftovers({ storage: s, history: h, rider, riding: true });
  assert.deepEqual((await h.list()).map((r) => r.id), [T0], 'the ride under way is not a leftover');
  assert.equal((await h.get(T0)).samples.length, 1200);
});

test('1. A save that fails is tried again the next time the app opens; nothing is thrown away', async () => {
  const s = store();
  s.setItem(CURRENT, JSON.stringify(logOf(900, { stopped: true })));
  const full = new History({ ...memoryBackend(), put: async () => { throw new Error('QuotaExceededError'); } });
  const failed = await fileLeftovers({ storage: s, history: full, rider });
  assert.deepEqual(failed, []);
  const h = new History(memoryBackend());
  const filed = await fileLeftovers({ storage: s, history: h, rider });
  assert.equal(filed.length, 1);
  assert.equal(filed[0].cutOff, false);
});

test('1. A ride already kept whole is not touched; a longer log of the same ride replaces the shorter one', async () => {
  const h = new History(memoryBackend());
  const short = rideFromLog(logOf(600), rider);
  await h.save({ ...short, extra: { ...short.extra, kind: 'test' } });
  const s = store();
  s.setItem(CURRENT, JSON.stringify(logOf(600, { stopped: true })));
  assert.deepEqual(await fileLeftovers({ storage: s, history: h, rider }), []);
  s.setItem(CURRENT, JSON.stringify(logOf(1500)));
  assert.equal((await fileLeftovers({ storage: s, history: h, rider })).length, 1);
  const row = await h.get(T0);
  assert.equal(row.samples.length, 1500);
  assert.equal(row.kind, 'test', "the rider's own choice stays");
});

test('1. A ride stopped, carried on and then cut off still counts as cut off', () => {
  const s = store();
  const data = logOf(700, { stopped: true });
  data.events.push({ t: data.savedAt, type: 'ride-resumed' });
  s.setItem(CURRENT, JSON.stringify(data));
  assert.ok(RideLog.unfinished(s, data.savedAt + 60000));
});

test('2. Under 10 minutes is a test by itself, 10 and up is a ride; the rider can say otherwise', () => {
  assert.equal(TEST_UNDER_MS, 600000);
  const row = (movingMs, kind) => ({ snap: { movingMs }, sum: {}, ...(kind ? { kind } : {}) });
  assert.equal(kindOf(row(599999)), 'test');
  assert.equal(kindOf(row(600000)), 'ride');
  assert.equal(kindOf(row(40000, 'ride')), 'ride');
  assert.equal(kindOf(row(5400000, 'test')), 'test');
  assert.equal(kindOf({ sum: { moveHours: 0.05 } }), 'test', 'a ride saved before this, by its own time');
  assert.equal(kindOf({ sum: {} }), 'ride', 'one we cannot judge is never hidden');
  assert.equal(kindOf({ sum: { moveHours: 1 / 6 } }), 'ride', '10 minutes to the second');
  assert.equal(kindOf({ sum: { moveHours: 599.9999 / 3600 } }), 'test');
  const [short, long] = [row(60000), row(900000)];
  assert.deepEqual(counted([short, long]), [long]);
});

test('2. A 40-second test is kept, sets no record, and a demo or a ride with no reading is not kept', () => {
  assert.equal(shouldKeep({ demo: false, movingMs: 40000 }), true);
  assert.equal(shouldKeep({ demo: true, movingMs: 3600000 }), false);
  assert.equal(shouldKeep({ demo: false, movingMs: 0 }), false);
});

test('2. Turning a ride into a test takes its records back, to the best of the rides that still count', () => {
  const s = store();
  const old = { id: 1, sum: { bests: [{ sec: 60, w: 210 }, { sec: 600, w: 180 }] } };
  countRide(s, old.sum, '2026-12-01');
  const now = { bests: [{ sec: 60, w: 250 }, { sec: 600, w: 170 }, { sec: 1200, w: 165 }], steady: { zone: 2, drift: 3, minutes: 25 }, saved: loadBests(s) };
  countRide(s, now, '2026-12-23');
  assert.deepEqual(loadBests(s), { 60: 250, 600: 180, 1200: 165 });
  assert.equal(loadSteady(s).length, 1);
  uncountRide(s, now, [old]);
  assert.deepEqual(loadBests(s), { 60: 210, 600: 180 });
  assert.equal(loadSteady(s).length, 0);
});

test('2. Taking one ride back leaves every other steady ride, and falls back to the best of several', () => {
  const s = store();
  const ride = (w, steady) => ({ bests: [{ sec: 60, w }], steady });
  const [a, b, c] = [ride(200, { zone: 2, drift: 3, minutes: 30 }), ride(230, { zone: 2, drift: 4, minutes: 30 }), ride(260, { zone: 2, drift: 3, minutes: 45 })];
  for (const r of [a, b, c]) countRide(s, r, '2026-12-23');
  uncountRide(s, c, [{ sum: a }, { sum: b }]);
  assert.deepEqual(loadBests(s), { 60: 230 });
  assert.deepEqual(loadSteady(s).map((r) => [r.drift, r.minutes]), [[3, 30], [4, 30]]);
  uncountRide(s, a, [{ sum: b }]);
  assert.deepEqual(loadBests(s), { 60: 230 }, "another ride's record is not its to take");
  assert.deepEqual(loadSteady(s).map((r) => r.drift), [4]);
});

const base = { sum: { moving: '45:01', title: '5 × 3 min VO2', avgW: 148, tss: 57 }, samples: logOf(2701).samples, ftp: 200, maxHr: 190, state: 'saved', canResume: true };

test('3. After Stop the ride can be carried on for 10 minutes', () => {
  assert.equal(KEEP_RIDING_MS, 600000);
  assert.match(finishHtml(finishModel({ ...base, kind: 'ride' })), /data-finish-act="resume"[^>]*>Keep riding</);
  assert.doesNotMatch(finishHtml(finishModel({ ...base, kind: 'ride', canResume: false })), /Keep riding/);
});

test('4. One lead number, one main button; the rest is a tap away', () => {
  const m = finishModel({ ...base, kind: 'ride' });
  assert.equal(m.time, '45:01');
  assert.equal(m.status, 'Saved');
  assert.deepEqual(m.facts, [['148 W', 'avg power'], ['140 bpm', 'avg heart rate'], ['57', 'load']]);
  const html = finishHtml(m);
  assert.equal((html.match(/class="fin-main"/g) ?? []).length, 1);
  assert.match(html, /class="fin-main"[^>]*data-finish-act="done"[^>]*>Done</);
  assert.equal(m.bars.length, 60);
});

test('4. A test with talk in it leads with Copy report, then Done; a real ride keeps Done first', () => {
  const main = (o) => /class="fin-main"[^>]*data-finish-act="(\w+)"/.exec(finishHtml(finishModel({ ...base, ...o })))[1];
  assert.equal(main({ kind: 'test', talked: true }), 'copy');
  assert.equal(main({ kind: 'test', talked: true, copied: true }), 'done');
  assert.equal(main({ kind: 'test', talked: false }), 'done');
  assert.equal(main({ kind: 'ride', talked: true }), 'done');
  assert.match(finishHtml(finishModel({ ...base, kind: 'ride', talked: true })), /Copy report/);
});

test('4. The screen never says saved before it is, or when it is not', () => {
  assert.equal(finishModel({ ...base, kind: 'ride', state: 'saving' }).status, 'Saving…');
  const bad = finishModel({ ...base, kind: 'ride', state: 'failed' });
  assert.equal(bad.status, 'Not saved yet');
  assert.match(finishHtml(bad), /class="fin-main"[^>]*data-finish-act="file"/);
  const none = finishModel({ ...base, kind: 'test', state: 'none', samples: [], sum: { moving: '0:00' } });
  assert.equal(none.status, 'Nothing to save');
  assert.doesNotMatch(finishHtml(none), /data-finish-kind/);
});

test('5. Past rides keeps tests in their own fold, and the page words match the rule', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /<section id="finish"/);
  assert.match(html, /<details id="history-tests"/);
  assert.match(html, /Rides under 10 minutes go under Tests/);
});

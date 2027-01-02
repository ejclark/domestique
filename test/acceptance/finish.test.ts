/**
 * Ending and storing a ride, one open ride at a time (ADR 0046). The rider's questions, each with its answer key:
 * 1. "Is my ride safe if the phone dies?"  2. "I hop in and out to test: does that pollute anything?"
 * 3. "Does a 5-minute cool-down count?"  4. "What do I do on the finish screen?"  5. "How do I get rid of a test ride?"
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RideLog } from '../../src/ride-log.ts';
import { History, GONE_MS, shouldKeep } from '../../src/history.ts';
import { memoryRows as memoryBackend, idbRows } from '../../src/saved.ts';
import { fileLeftovers, countRide, discardPast, putBack, withTalk } from '../../src/ride-keep.ts';
import { ride as rides } from '../fixtures/quiz-ride.mts';
import { rowHtml } from '../../src/past-ui.ts';
import { TalkLog } from '../../src/talk-log.ts';
import { finishModel, finishHtml, noteHtml, justNow, GRACE_MS } from '../../src/finish.ts';
import { loadBests, loadSteady } from '../../src/summary.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const store = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: (k) => void m.delete(k), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
};
const T0 = Date.UTC(2026, 11, 23, 15, 0);
/** A made-up ride's log: `sec` seconds at `watts`, last saved as its last second was written. */
function logOf(sec, { at = T0, watts = 160, hr = 140, stopped = false, open = true }: { at?: any; watts?: number; hr?: number; stopped?: boolean; open?: boolean } = {}) {
  const samples = Array.from({ length: sec }, (_, i) => ({ t: at + i * 1000, watts, hr, rpm: 85, mph: 18 }));
  const events: { t: number; type: string; text?: string }[] = [{ t: at, type: 'ride-start' }, ...(stopped ? [{ t: at + sec * 1000, type: 'ride-stop' }] : [])];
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
  const tx: { objectStore: () => object; error: Error; onabort?: () => void } = { objectStore: () => ({ put: () => ({}) }), error: new Error('QuotaExceededError') };
  const db = { transaction: () => { setTimeout(() => tx.onabort?.()); return tx; } };
  const idb = { open: () => { const req: { result: object; onsuccess?: () => void } = { result: db }; setTimeout(() => req.onsuccess()); return req; } };
  const late = new Promise((ok) => setTimeout(ok, 200, 'silence'));
  assert.match(String(await Promise.race([idbRows({ db: 'x', store: 'x' }, madeUp(idb)).put({ id: 1 }).catch((e) => e), late])), /Quota/);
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
  assert.deepEqual(m.facts, [['140 bpm', 'avg heart rate'], ['148 W', 'avg power'], ['57', 'load']]);
  assert.equal(m.bars.length, 60);
  assert.deepEqual(acts({}), ['DONE', 'resume', 'discard', 'story']);
  assert.deepEqual(acts({ talked: true }), ['DONE', 'resume', 'discard', 'story', 'copy']);
  assert.match(finishHtml(m), />Save ride<.*>Discard</s);
});

test('4. A ride left open leads with Resume and says when it was', () => {
  const m = finishModel({ ...base, waited: true, timeZone: 'America/Chicago' });
  assert.equal(m.status, 'Left open');
  assert.equal(m.title, 'Wed, Dec 23, 9:00 AM');
  assert.deepEqual(acts({ waited: true }), ['RESUME', 'done', 'discard', 'story']);
});

test('4. With no reading there is nothing to keep, so the report leads; a short ride draws no gaps', () => {
  const none = { samples: [{ t: T0 }], sum: { moving: '0:00' }, talked: true };
  assert.deepEqual(acts(none), ['COPY', 'done', 'resume']);
  assert.deepEqual(acts({ ...none, copied: true }), ['DONE', 'resume', 'copy']);
  assert.match(finishHtml(finishModel({ ...base, ...none })), />Done</, 'nothing is saved, so it does not say Save');
  const short = finishModel({ ...base, samples: logOf(41).samples });
  assert.ok(short.bars.length > 0 && short.bars.every((b) => b > 0));
});

test('4. The start screen then says what became of the ride, with the one tap that may be wanted', () => {
  assert.match(noteHtml('saved', '45:01'), /45:01 ride saved\..*See it/);
  assert.match(noteHtml('discarded', '0:41'), /0:41 ride discarded\..*Undo/);
  assert.match(noteHtml('failed', '45:01'), /not saved yet.*Save the file/);
});

/** Made-up kept rides, a day apart: what each set, as rideSummary writes it. */
const DAY = 86400000;
const kept = async (h, s, n, bests, steady?) => {
  const sum = { moving: `${n}:00`, bests, steady };
  await h.save({ startedAt: T0 + n * DAY, sum, samples: [{ t: T0 + n * DAY }, { t: T0 + n * DAY + 60000 }] });
  countRide(s, sum, new Date(T0 + n * DAY).toISOString().slice(0, 10));
};
const best = (w, was = null, sec = 60) => ({ sec, w, was, best: !was || w > was });
const ids = async (h) => { const b = await h.both(); return [b.kept.map((r) => (r.id - T0) / DAY), b.gone.map((r) => (r.id - T0) / DAY)]; };

test('5. "Get rid of that test ride": out of the list, the averages, the bests and the steady rides; put back, it all returns', async () => {
  const [h, s] = [new History(memoryBackend()), store()];
  await kept(h, s, 1, [best(210)], { zone: 2, drift: 3, minutes: 25 });
  await kept(h, s, 2, [best(300, 210), best(500, null, 10)], { zone: 2, drift: 9, minutes: 21 });
  await kept(h, s, 3, [best(190, 300)]);
  const id = T0 + 2 * DAY;
  await discardPast({ history: h, storage: s, id, now: T0 });
  assert.deepEqual(await ids(h), [[3, 1], [2]]);
  assert.deepEqual((await h.list()).map((r) => r.id), [T0 + 3 * DAY, T0 + DAY], 'nothing that reads the list counts it');
  assert.deepEqual(loadBests(s), { 60: 210 }, 'the minute goes back to the next best; ten seconds had no other');
  assert.deepEqual(loadSteady(s).map((r) => r.drift), [3]);
  await putBack({ history: h, storage: s, id });
  assert.deepEqual(await ids(h), [[3, 2, 1], []]);
  assert.deepEqual(loadBests(s), { 10: 500, 60: 300 });
  assert.deepEqual(loadSteady(s).map((r) => r.drift), [3, 9]);
  assert.equal('discarded' in (await h.get(id)), false);
});

test('5. A best from before rides were kept survives a discard; one that a discarded ride set does not come back', async () => {
  const [h, s] = [new History(memoryBackend()), store()];
  s.setItem('domestique:bests', JSON.stringify({ 60: 250 })); // older than any kept ride
  await kept(h, s, 1, [best(300, 250)]);
  await kept(h, s, 2, [best(400, 300)]);
  await discardPast({ history: h, storage: s, id: T0 + DAY, now: T0 });
  assert.deepEqual(loadBests(s), { 60: 400 }, 'not the ride that holds the best: it stands');
  await discardPast({ history: h, storage: s, id: T0 + 2 * DAY, now: T0 });
  assert.deepEqual(loadBests(s), { 60: 250 });
});

test('5. A discarded ride can be put back for a week, then it leaves the phone; a kept one never does', async () => {
  const [h, s] = [new History(memoryBackend()), store()];
  await kept(h, s, 1, []);
  await kept(h, s, 2, []);
  await discardPast({ history: h, storage: s, id: T0 + DAY, now: T0 });
  await h.purge(T0 + GONE_MS);
  assert.deepEqual(await ids(h), [[2], [1]]);
  await h.purge(T0 + GONE_MS + 1);
  assert.deepEqual(await ids(h), [[2], []]);
  assert.equal(await h.get(T0 + DAY), null);
});

test('5. One delete, not two: the ride takes its part of the coach\'s report along, and brings it back', async () => {
  const [h, s] = [new History(memoryBackend()), store()];
  let t = T0;
  const log = new TalkLog({ storage: s, now: () => t });
  const say = (kind, at, text) => { t = at; log.begin(kind, {}); log.add('heard', { text }); log.end({}); };
  say('ride', T0 + DAY + 50, 'mine');
  say('check', T0 + DAY + 1000, 'a listening check');
  say('ride', T0 + 2 * DAY + 50, 'the other ride');
  await kept(h, s, 1, []);
  await kept(h, s, 2, []);
  const heard = () => new TalkLog({ storage: s }).sessions.map((x) => x.lines[0][2].text);
  const o = { history: h, storage: s, id: T0 + DAY, now: T0, report: log };
  await discardPast(o);
  assert.deepEqual(heard(), ['a listening check', 'the other ride']);
  await putBack(o);
  assert.deepEqual(heard(), ['mine', 'a listening check', 'the other ride']);
});

test('5. "Which ride was that?": every saved ride keeps its own report, long after the report itself has let it go, until it is discarded', async () => {
  const [h, s] = [new History(memoryBackend()), store()];
  let t = T0;
  const log = new TalkLog({ storage: s, now: () => t });
  const talk = async (id) => ((await h.get(id))?.talk ?? []).flatMap((x) => x.lines.filter(([, type]) => type === 'heard').map(([, , d]) => d.text));
  const day = (n) => T0 + n * DAY;
  for (let n = 1; n <= 6; n++) {
    t = day(n); log.begin('ride', {}); log.add('heard', { text: `ride ${n}` }); log.end({});
    if (n === 2) { t += 30000; log.begin('ride', {}); log.add('heard', { text: 'and on again' }); log.end({}); } // Stop, then Resume
    const ride = { startedAt: day(n), sum: { moving: `${n}:00` }, samples: [{ t: day(n) }, { t: day(n) + 60000 }], extra: { events: [] } };
    await h.save(withTalk(ride, log));
    t += 90000; log.begin('check', {}); log.add('heard', { text: 'a check, not a ride' }); log.end({});
  }
  assert.equal(log.of(day(1), day(1) + 60000).length, 0, 'the report has let it go');
  assert.deepEqual([await talk(day(1)), await talk(day(2)), await talk(day(6))], [['ride 1'], ['ride 2', 'and on again'], ['ride 6']]);
  const o = { history: h, storage: s, id: day(1), now: day(7), report: log };
  await discardPast(o); await putBack(o);
  assert.deepEqual(await talk(day(1)), ['ride 1'], 'put back, it still has it');
  await discardPast(o); await h.purge(day(7) + GONE_MS + 1);
  assert.equal(await h.get(day(1)), null, 'and it leaves the phone with the ride');
});

test('5. A ride where nobody said a word has a report too: what the coach asked, with no answer', async () => {
  const r = await rides({ reply: () => null }).go(3);
  const [its] = withTalk({ startedAt: r.log.sessions[0].at, samples: [], extra: {} }, r.log).extra.talk;
  assert.equal(its, undefined, 'not while it is still open');
  r.log.end({});
  const [done] = withTalk({ startedAt: r.log.sessions[0].at, samples: [], extra: {} }, r.log).extra.talk;
  assert.ok(done.lines.some(([, type]) => type === 'opened'));
});

test('5. A ride filed later, because its save failed, has its report too', async () => {
  const [h, s] = [new History(memoryBackend()), store()];
  const at = T0 + DAY; const log = new TalkLog({ storage: s, now: () => at });
  log.begin('ride', {}); log.add('heard', { text: 'mine' }); log.end({});
  s.setItem(RideLog.KEY, JSON.stringify({ startedAt: new Date(at).toISOString(), open: false, samples: Array.from({ length: 300 }, (_, i) => ({ t: at + i * 1000, watts: 150, hr: 130 })), events: [] }));
  await fileLeftovers({ storage: s, history: h, rider: { ftp: 200, maxHr: 185 }, report: log });
  assert.equal((await h.get(at)).talk[0].lines[0][2].text, 'mine');
});

test('5. The list: Discard beside each ride, then Undo in its place, then Put back under Discarded', () => {
  const r = { id: T0, sum: { moving: '0:41', title: '<b>' } };
  const tz = { timeZone: 'America/Chicago' };
  assert.match(rowHtml(r, tz), /data-past="open">Wed, Dec 23.*&lt;b&gt;.*data-past="discard" aria-label="Discard: Wed, Dec 23, 0:41"[^>]*>Discard</);
  assert.match(rowHtml({ ...r, discarded: 1 }, { ...tz, here: true }), /0:41 discarded<.*data-past="back"[^>]*>Undo</);
  assert.match(rowHtml({ ...r, discarded: 1 }, tz), /0:41<\/p>.*data-past="back"[^>]*>Put back</);
  assert.match(rowHtml(r, { ...tz, missing: true }), /Not on Garmin yet/);
});

test('5. Discarding a row of tests leaves no best behind, and a tie with an older best leaves that one alone', async () => {
  for (const [older, first, left] of [[null, best(300), {}], [300, best(300, 300), { 60: 300 }]]) {
    const [h, s] = [new History(memoryBackend()), store()];
    if (older) s.setItem('domestique:bests', JSON.stringify({ 60: older }));
    await kept(h, s, 1, [first]);
    await kept(h, s, 2, [best(400, 300)]);
    for (const n of [1, 2]) await discardPast({ history: h, storage: s, id: T0 + n * DAY, now: T0 });
    assert.deepEqual(loadBests(s), left);
  }
});

test('a phone that sets its clock back does not leave every button on the page dead', () => {
  const at = 5e6;
  assert.deepEqual([at, at + GRACE_MS - 1, at + GRACE_MS, at - 3600000].map((now) => justNow(at, now)), [true, true, false, false]);
  assert.doesNotMatch(readFileSync(new URL('../../src/finish.ts', import.meta.url), 'utf8'), /Date\.now\(\) - (leftAt|openedAt)/);
});

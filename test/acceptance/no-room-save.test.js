/**
 * Save on a phone with no room left (chaos rides, Dec 24, ADR 0085). The rider's question: "did Save save it?" Found by
 * made-up rides on a full phone: Save did nothing and said nothing, though Past rides had room.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { RideLog } from '../../src/ride-log.js';
import { keepRide, rideFromLog } from '../../src/ride-keep.js';
import { History, memoryBackend } from '../../src/history.js';
import { noteHtml } from '../../src/finish.js';

/** A store with so many characters of room, and no more. */
function store(room = Infinity) {
  const m = new Map();
  const size = () => [...m].reduce((a, [k, v]) => a + k.length + v.length, 0);
  return {
    m, get length() { return m.size; }, key: (i) => [...m.keys()][i] ?? null,
    set room(n) { room = n; }, get used() { return size(); },
    getItem: (k) => m.get(k) ?? null, removeItem: (k) => void m.delete(k),
    setItem: (k, v) => { if (size() - (m.get(k)?.length ?? -k.length) + v.length > room) throw new DOMException('full', 'QuotaExceededError'); m.set(k, String(v)); },
  };
}
const RIDER = { ftp: 200, maxHr: 190, lthr: 173 };
const T0 = Date.UTC(2030, 0, 5, 15);
const secs = (n) => Array.from({ length: n }, (_, i) => ({ t: T0 + i * 1000, watts: 150, hr: 140, rpm: 88 }));
/** A ride of `n` seconds, written down until second `until`, stopped. */
function ridden(s, n, until = n) {
  const log = new RideLog(s);
  log.start(T0, 'x');
  log.data.samples = secs(until);
  log.save();
  log.data.samples = secs(n);
  return { log, ride: rideFromLog(log.data, RIDER) };
}
const keep = (s, history, ride) => keepRide({ storage: s, history, ride, today: '2030-01-05' });

test('no room for the small values: the ride is still saved, whole, and not offered again as unfinished', async () => {
  const s = store(); const { ride } = ridden(s, 300, 100); s.room = s.used;
  const history = new History(memoryBackend());
  assert.equal(await keep(s, history, ride), 'saved');
  assert.equal((await history.get(T0)).samples.length, 300);
  assert.equal(RideLog.waiting(s), null, 'nothing left to resume');
  assert.deepEqual(RideLog.leftovers(s), []);
});

test('no room anywhere: Save says so, and whether what is on the phone is all of it', async () => {
  const none = { save: async () => { throw new DOMException('full', 'QuotaExceededError'); }, get: async () => null };
  const a = store(); assert.equal(await keep(a, none, ridden(a, 300).ride), 'failed'); // all of it is in the log: tried again next time
  assert.equal(RideLog.leftovers(a)[0].data.samples.length, 300);
  const b = store(); const { ride } = ridden(b, 300, 100); b.room = b.used;
  assert.equal(await keep(b, none, ride), 'unkept');
  assert.match(noteHtml('unkept', '5:00'), /5:00 ride is not saved.*out of room.*Save the file/s);
  assert.doesNotMatch(noteHtml('unkept', '5:00'), /still on this phone/);
});

test('a ride is never replaced by a shorter copy of itself', async () => {
  const history = new History(memoryBackend()); const s = store();
  await keep(s, history, ridden(s, 300).ride);
  await keep(s, history, ridden(s, 120).ride); // an old page, still showing the ride as it was then
  assert.equal((await history.get(T0)).samples.length, 300);
  await history.discard(T0, T0); await keep(s, history, ridden(s, 120).ride);
  assert.equal((await history.get(T0)).samples.length, 120, 'one thrown away does not stand in the way');
});

test('a kept ride not yet in Past rides is moved out of the next one\'s way on a phone with no room for two', () => {
  const s = store(); ridden(s, 300); RideLog.mark(s, { open: false }); s.room = s.used + 60;
  const next = new RideLog(s); next.start(T0 + 9e6, 'x'); next.save();
  assert.ok(!next.data.events.some((e) => e.type === 'set-aside-failed'));
  assert.deepEqual(RideLog.leftovers(s).map(({ data }) => data.samples.length), [300]);
});

test('a mark that can\'t be written never throws, and one that can\'t be moved is left where it was', () => {
  const s = store(); ridden(s, 300); s.room = s.used - 10;
  assert.equal(RideLog.mark(s, { dropped: true, note: 'x'.repeat(50) }), false);
  assert.equal(RideLog.loadSaved(s).samples.length, 300);
  RideLog.mark(s, { open: false }); s.room = s.used; // its own name fits, the longer one doesn't
  assert.equal(RideLog.setAside(s), false); assert.equal(RideLog.loadSaved(s).samples.length, 300);
});

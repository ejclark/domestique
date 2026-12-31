/**
 * Save on a phone with no room left (chaos rides, Dec 24, ADR 0098). The rider's question: "did Save save it?" Found by
 * made-up rides on a full phone: Save did nothing and said nothing, though Past rides had room.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { RideLog } from '../../src/ride-log.js';
import { ahead, keepRide, rideFromLog, takeBack, throwAway } from '../../src/ride-keep.js';
import { History } from '../../src/history.js';
import { memoryRows as memoryBackend } from '../../src/saved.js';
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

// ---- two pages open, and a phone with no room: what a second reader found (Dec 24) ----

const from = (s, at, n) => { const log = new RideLog(s); log.start(at, 'x'); log.data.samples = Array.from({ length: n }, (_, i) => ({ t: at + i * 1000, watts: 150, hr: 140, rpm: 88 })); log.save(); return log; };

test('Save in a page left open never touches a newer ride, nor more of the same one, that another page wrote since', async () => {
  const s = store(); const history = new History(memoryBackend());
  const old = ridden(s, 300); const Y = T0 + 9e6; from(s, Y, 3600); // the second page moved the first ride aside, rode on, and died
  assert.equal(ahead(s, old.log.data), false);
  assert.equal(await keep(s, history, old.ride), 'saved');
  assert.equal(RideLog.waiting(s).samples.length, 3600, 'the newer ride still waits for him');
  const z = store(); const a = ridden(z, 300); z.setItem(RideLog.KEY, JSON.stringify({ ...a.log.data, samples: Array(3600).fill(a.log.data.samples[0]) }));
  assert.equal(ahead(z, a.log.data), false); assert.equal(ahead(z, { ...a.log.data, samples: Array(3600) }), true); assert.equal(ahead(store(), a.log.data), true);
});

test('Discard and Undo in a page left open never lose the longer ride another page kept', async () => {
  const s = store(); const history = new History(memoryBackend()); const { ride } = ridden(s, 300);
  await history.save({ ...ride, samples: Array(3600).fill(ride.samples[0]) });
  await throwAway({ storage: s, history, ride, talk: [] }); await takeBack({ storage: s, history, ride });
  const kept = await history.get(T0); assert.equal(kept.samples.length, 3600); assert.ok(!kept.discarded);
});

test('Discard and Undo on a full phone: not offered again, and the ride is always somewhere', async () => {
  const s = store(); const history = new History(memoryBackend()); const { ride } = ridden(s, 300); s.room = s.used;
  await throwAway({ storage: s, history, ride, talk: [] });
  assert.equal(RideLog.waiting(s), null, 'thrown away is thrown away'); assert.ok((await history.get(T0)).discarded);
  await takeBack({ storage: s, history, ride }); assert.equal((await history.get(T0)).samples.length, 300, 'the page is the only other place that has it');
  assert.equal(await keep(s, history, ride), 'saved'); assert.ok(!(await history.get(T0)).discarded);
  const roomy = store(); const b = ridden(roomy, 300); const h = new History(memoryBackend());
  await throwAway({ storage: roomy, history: h, ride: b.ride, talk: [] }); await takeBack({ storage: roomy, history: h, ride: b.ride });
  assert.equal(await h.get(T0), null); assert.equal(RideLog.waiting(roomy).samples.length, 300, 'open again, as it was');
});

test('a ride there is no room to move aside is not written over: the next one waits, and says so', () => {
  const s = store(); ridden(s, 300); RideLog.mark(s, { open: false }); s.room = s.used;
  const next = new RideLog(s); next.start(T0 + 9e6, 'x'); next.data.samples = secs(20);
  assert.equal(next.save(), false); assert.equal(RideLog.loadSaved(s).samples.length, 300);
  s.room = Infinity; assert.equal(next.save(), true, 'once there is room both are kept');
  assert.deepEqual([RideLog.leftovers(s).map(({ data }) => data.samples.length), RideLog.loadSaved(s).samples.length], [[300], 20]);
});

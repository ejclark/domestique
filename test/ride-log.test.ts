/** Tests for finding and resuming a ride a reload cut off. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RideLog } from '../src/ride-log.ts';

/** Minimal in-memory stand-in for localStorage. */
function memStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
}

test('an unstopped, recent ride can be resumed', () => {
  const storage = memStorage();
  const log = new RideLog(storage);
  log.start(1000, 'test');
  log.sample(2000, { hr: 120 });
  log.save();
  const saved = RideLog.waiting(storage);
  assert.ok(saved);
  const next = new RideLog(storage);
  next.resume(saved, 5000);
  assert.equal(next.data.samples.length, 1);
  assert.equal(next.data.events.at(-1).type, 'ride-resumed');
});

test('a stopped ride waits until it is kept, thrown away or filed', () => {
  const storage = memStorage();
  const log = new RideLog(storage);
  log.start(1000, 'test');
  log.sample(2000, { hr: 120 });
  log.event(3000, 'ride-stop');
  log.save();
  assert.ok(RideLog.waiting(storage));
  RideLog.mark(storage, { dropped: true });
  assert.equal(RideLog.waiting(storage), null);
  RideLog.mark(storage, { dropped: false });
  assert.ok(RideLog.waiting(storage), 'Undo');
  RideLog.mark(storage, { open: false });
  assert.equal(RideLog.waiting(storage), null);
});

test('a log from before rides were open or not waits only if it was never stopped', () => {
  const storage = memStorage();
  const old = { startedAt: new Date(1000).toISOString(), samples: [{ t: 2000, hr: 120 }], events: [{ t: 1000, type: 'ride-start' }] };
  storage.setItem(RideLog.KEY, JSON.stringify(old));
  assert.ok(RideLog.waiting(storage), 'however long ago');
  storage.setItem(RideLog.KEY, JSON.stringify({ ...old, events: [...old.events, { t: 3000, type: 'ride-stop' }] }));
  assert.equal(RideLog.waiting(storage), null);
});

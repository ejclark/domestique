/** Tests for finding and resuming a ride a reload cut off. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RideLog } from '../src/ride-log.js';

/** Minimal in-memory stand-in for localStorage. */
function memStorage() {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
}

test('an unstopped, recent ride can be resumed', () => {
  const storage = memStorage();
  const log = new RideLog(storage);
  log.start(1000, 'test');
  log.sample(2000, { hr: 120 });
  log.save();
  const saved = RideLog.unfinished(storage, log.data.savedAt + 60_000);
  assert.ok(saved);
  const next = new RideLog(storage);
  next.resume(saved, 5000);
  assert.equal(next.data.samples.length, 1);
  assert.equal(next.data.events.at(-1).type, 'ride-resumed');
});

test('a stopped ride is not offered for resume', () => {
  const storage = memStorage();
  const log = new RideLog(storage);
  log.start(1000, 'test');
  log.event(2000, 'ride-stop');
  log.save();
  assert.equal(RideLog.unfinished(storage, log.data.savedAt), null);
});

test('a ride left too long is not offered for resume', () => {
  const storage = memStorage();
  const log = new RideLog(storage);
  log.start(1000, 'test');
  log.save();
  assert.equal(RideLog.unfinished(storage, log.data.savedAt + 31 * 60_000), null);
});

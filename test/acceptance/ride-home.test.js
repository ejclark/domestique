/** "Did my ride get to Garmin?" One line on the start screen while one hasn't, saying what the app really knows (Eric, Dec 22). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { homeLine, whereIs, markHome, loadHome, LOOK_BACK, SYNC_WAIT, HOME_KEY } from '../../src/ride-home.js';
import { rideSpans } from '../../src/icu.js';
import { memoryStorage } from '../../tools/replay/fake-dom.mjs';

const HOUR = 3600000;
const T = Date.parse('2026-12-21T15:00:00Z');
const ride = { id: T, sum: { moving: '47:00' } };
const say = (o) => homeLine([ride], { home: [], read: null, now: T + 30 * HOUR, timeZone: 'America/Chicago', ...o })?.text ?? null;

test('with nothing to go by, it asks rather than claims', () => {
  assert.equal(say({}), 'Mon, Dec 21, 47:00: saved to Garmin? I can’t tell');
});

test('intervals.icu lists it: no line; it was read well after and does not: not on Garmin yet; too soon: no line', () => {
  const read = (at, spans) => ({ at, rideSpans: spans });
  assert.equal(say({ read: read(T + 24 * HOUR, [[T + 2 * 60000, T + 50 * 60000]]) }), null, 'the watch started 2 minutes later');
  assert.equal(say({ read: read(T + 24 * HOUR, [[T - 48 * HOUR, T - 47 * HOUR]]) }), 'Mon, Dec 21, 47:00: not on Garmin yet');
  assert.equal(whereIs(T, { home: [], read: read(T + SYNC_WAIT - 1, []) }), 'waiting');
  assert.equal(whereIs(T, { home: [], read: read(T + SYNC_WAIT, []) }), 'missing');
  assert.equal(whereIs(T, { home: [], read: read(T + 24 * HOUR, [[T + 21 * 60000, T + 60 * 60000]]) }), 'missing', 'a ride 21 minutes later is another ride');
  assert.equal(whereIs(T, { home: [], read: { at: T + 24 * HOUR } }), 'unknown', 'a read from before the app looked for rides');
});

test('its file was made here, or the rider said the watch has it: no line, for good', () => {
  const s = memoryStorage();
  markHome(s, T);
  markHome(s, T);
  assert.deepEqual(loadHome(s), [T]);
  assert.equal(say({ home: loadHome(s) }), null);
  s.setItem(HOME_KEY, 'not json');
  assert.deepEqual(loadHome(s), []);
});

test('several rides are one line, old ones none', () => {
  const two = homeLine([{ id: T + HOUR, sum: {} }, ride], { home: [], read: null, now: T + 30 * HOUR });
  assert.equal(two.text, '2 rides: saved to Garmin? I can’t tell');
  assert.deepEqual(two.ids, [T + HOUR, T]);
  assert.equal(say({ now: T + LOOK_BACK }), null);
  assert.ok(say({ now: T + LOOK_BACK - 1 }));
});

test('the spans come from rides only, by the world’s clock', () => {
  const acts = [{ type: 'VirtualRide', start_date: '2026-12-21T15:02:00Z', elapsed_time: 2880 }, { type: 'Run', start_date: '2026-12-21T09:00:00Z', elapsed_time: 60 }, { type: 'Ride', start_date: '2026-01-01T09:00:00Z', elapsed_time: 60 }];
  assert.deepEqual(rideSpans(acts, T + HOUR), [[T + 120000, T + 120000 + 2880000]]);
  assert.deepEqual(rideSpans(null, T), []);
  assert.equal(rideSpans([{ type: 'Ride' }], T), null, 'one it cannot place: it claims nothing');
  const [[from]] = rideSpans([{ source: 'STRAVA', start_date_local: '2026-12-21T15:02:00' }], T + HOUR);
  assert.equal(from, new Date(2026, 11, 21, 15, 2).getTime(), 'through Strava, with no type: by the phone’s clock');
  assert.equal(whereIs(T - 40 * 24 * HOUR, { home: [], read: { at: T, rideSpans: [] } }), 'unknown', 'older than what was read');
});

/** The kit's clock (src/kit/time, ADR 0148): one format and one writer, a clock that goes on right after a sleeping phone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gone, left, length, lengthSaid, ran, rideLength, secondsLeft } from '../../src/kit/time/clock.ts';

test('one format: seconds always in two figures, hours only from an hour on, never below nought', () => {
  assert.deepEqual([0, 42000, 60000, 725000, 3599000, 3600000, 5370000].map(gone), ['0:00', '0:42', '1:00', '12:05', '59:59', '1:00:00', '1:29:30']);
  assert.deepEqual([gone(-4000), left(-4000), rideLength(-4000), secondsLeft(-4000)], ['0:00', '0:00', '0:00', 0]);
  assert.equal(rideLength(5400000), '90:00');
});

test('a second gone counts once it is over; time left goes by the nearest second, as the ticks do, so a look a little early or late neither skips one nor holds one', () => {
  assert.deepEqual([999, 1000, 1999].map(gone), ['0:00', '0:01', '0:01']);
  const looks = [3004, 1998, 1003].map((ms) => [left(ms), secondsLeft(ms)]);
  assert.deepEqual(looks, [['0:03', 3], ['0:02', 2], ['0:01', 1]]);
});

test('a length is never read as a clock that runs, and is said the same way', () => {
  assert.deepEqual([30000, 59700, 60000, 90000, 119000, 120000, 150000, 180000].map(length), ['30 s', '1 min', '1 min', '90 s', '119 s', '2 min', '2:30', '3 min']);
  assert.deepEqual([0, 1000, 30000, 60000, 90000, 120000, 180000].map(lengthSaid), ['0 seconds', '1 second', '30 seconds', '1 minute', '90 seconds', '2 minutes', '3 minutes']);
});

test('the phone\'s own clock: late looks lose nothing, a sleep gives five seconds, a clock that went back takes nothing away', () => {
  assert.deepEqual([ran(1000, null), ran(1000, undefined), ran(2400, 1000), ran(6000, 1000), ran(600000, 1000), ran(1000, 90000)], [0, 0, 1400, 5000, 5000, 0]);
});

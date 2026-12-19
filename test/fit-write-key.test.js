/**
 * Answer key for the FIT writer: a three-second ride with one Lap tap,
 * decoded field by field with a plain decoder written here, against values
 * worked out by hand from Garmin's FIT profile (message and field numbers,
 * base types, scales, invalid markers). The same file decoded with Garmin's
 * own SDK (@garmin/fitsdk 21.223) read: activity file, indoor cycling, two
 * laps (manual, then session end), integrity check passed.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rideToFit } from '../src/fit-write.js';

/** Every message in order: [global number, [[field, base type, value], ...]]. Little-endian, no compressed headers. */
function decode(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = v.getUint8(0) + v.getUint32(4, true);
  const defs = new Map();
  const out = [];
  for (let at = v.getUint8(0); at < end;) {
    const head = v.getUint8(at++);
    if (head & 0x40) {
      const n = v.getUint8(at + 4);
      const fields = [];
      for (let i = 0; i < n; i++) fields.push([v.getUint8(at + 5 + i * 3), v.getUint8(at + 6 + i * 3), v.getUint8(at + 7 + i * 3)]);
      defs.set(head & 0x0f, { global: v.getUint16(at + 2, true), arch: v.getUint8(at + 1), reserved: v.getUint8(at), fields });
      at += 5 + n * 3;
    } else {
      const d = defs.get(head & 0x0f);
      assert.equal(d.arch, 0); // little-endian
      assert.equal(d.reserved, 0);
      const vals = d.fields.map(([num, size, base]) => {
        const x = size === 1 ? v.getUint8(at) : size === 2 ? v.getUint16(at, true) : v.getUint32(at, true);
        at += size;
        return [num, base, x];
      });
      out.push([d.global, vals]);
    }
  }
  return out;
}

const E = 0, U8 = 2, U16 = 132, U32 = 134; // FIT base types: enum, uint8, uint16, uint32
const T = 1e9; // seconds since the FIT epoch (1989-12-31) at the ride's start
const START = 631065600000 + T * 1000; // the same instant in Unix ms

test('fit key: every message, field, type and value of a three-second ride with one lap tap', () => {
  const samples = [
    { t: START, watts: 100, hr: 120, rpm: 80, mph: 10 },
    { t: START + 1000, watts: 200, hr: 130, rpm: 90, mph: 10 },
    { t: START + 2000, watts: null, hr: null, rpm: null, mph: null },
  ];
  const events = [{ t: START + 1000, type: 'lap', ms: 1000 }];
  // 10 mph = 4.4704 m/s: speed 4470 (mm/s), distance 447 then 894 (cm)
  assert.deepEqual(decode(rideToFit({ samples, events, movingMs: 3000 })), [
    [0, [[0, E, 4], [1, U16, 255], [2, U16, 0], [4, U32, T]]], // file id: activity, development, created at start
    [21, [[253, U32, T], [0, E, 0], [1, E, 0]]], // timer start
    [20, [[253, U32, T], [3, U8, 120], [4, U8, 80], [5, U32, 447], [6, U16, 4470], [7, U16, 100]]],
    [20, [[253, U32, T + 1], [3, U8, 130], [4, U8, 90], [5, U32, 894], [6, U16, 4470], [7, U16, 200]]],
    [20, [[253, U32, T + 2], [3, U8, 0xff], [4, U8, 0xff], [5, U32, 894], [6, U16, 0xffff], [7, U16, 0xffff]]], // a dropout second
    [19, [[253, U32, T], [254, U16, 0], [0, E, 9], [1, E, 1], [2, U32, T], [7, U32, 1000], [8, U32, 1000], [9, U32, 447],
      [15, U8, 120], [16, U8, 120], [17, U8, 80], [19, U16, 100], [20, U16, 100], [24, E, 0], [25, E, 2]]], // lap 1: manual
    [19, [[253, U32, T + 2], [254, U16, 1], [0, E, 9], [1, E, 1], [2, U32, T + 1], [7, U32, 2000], [8, U32, 2000], [9, U32, 447],
      [15, U8, 130], [16, U8, 130], [17, U8, 90], [19, U16, 200], [20, U16, 200], [24, E, 7], [25, E, 2]]], // lap 2: session end
    [21, [[253, U32, T + 2], [0, E, 0], [1, E, 4]]], // timer stop all
    [18, [[253, U32, T + 2], [254, U16, 0], [0, E, 8], [1, E, 1], [2, U32, T], [5, E, 2], [6, E, 6], [7, U32, 3000], [8, U32, 3000], [9, U32, 894],
      [16, U8, 125], [17, U8, 130], [18, U8, 85], [20, U16, 150], [21, U16, 200], [25, U16, 0], [26, U16, 2], [28, E, 0]]], // session: cycling, indoor
    [34, [[253, U32, T + 2], [0, U32, 3000], [1, U16, 1], [2, E, 0], [3, E, 26], [4, E, 1]]], // activity: manual, one session
  ]);
});

test('fit key: the header is protocol 1.0 and profile 21.32', () => {
  const f = rideToFit({ samples: [{ t: START, watts: 100 }] });
  assert.equal(f[1], 0x10);
  assert.equal(f[2] | (f[3] << 8), 2132);
});

test('fit key: a moving time shorter than the ride goes to the session, and the last lap gets what the taps left', () => {
  const samples = Array.from({ length: 10 }, (_, i) => ({ t: START + i * 1000, watts: 150 }));
  const msgs = decode(rideToFit({ samples, events: [{ t: START + 4000, type: 'lap', ms: 3000 }], movingMs: 8000 }));
  const field = (g, n) => msgs.filter(([gg]) => gg === g).map(([, f]) => f.find(([k]) => k === n)[2]);
  assert.deepEqual(field(19, 8), [3000, 5000]); // lap timers: the tap's moving time, then the rest
  assert.deepEqual(field(19, 7), [4000, 6000]); // lap elapsed
  assert.deepEqual(field(18, 8), [8000]);
  assert.deepEqual(field(18, 7), [10000]);
  assert.deepEqual(field(34, 0), [8000]);
  const none = decode(rideToFit({ samples, events: [{ t: START + 4000, type: 'lap' }] }));
  assert.deepEqual(none.filter(([g]) => g === 19).map(([, f]) => f.find(([k]) => k === 8)[2]), [4000, 6000]); // no moving time: elapsed stands in
});

test('fit key: power under 0 or from 2500 W is a gap; heart rate and cadence need a positive reading to count', () => {
  const samples = [
    { t: START, watts: 0, hr: 0, rpm: 0 },
    { t: START + 1000, watts: 2499, hr: 140, rpm: 95 },
    { t: START + 2000, watts: 2500, hr: 1, rpm: 1 },
  ];
  const msgs = decode(rideToFit({ samples }));
  const power = msgs.filter(([g]) => g === 20).map(([, f]) => f.find(([k]) => k === 7)[2]);
  assert.deepEqual(power, [0, 2499, 0xffff]);
  const lap = Object.fromEntries(msgs.find(([g]) => g === 19)[1].map(([k, , x]) => [k, x]));
  assert.equal(lap[19], 1250); // 0 W counts (coasting); 2500 is a glitch
  assert.equal(lap[20], 2499);
  assert.equal(lap[15], 71); // (140 + 1) / 2, rounded; 0 bpm is no reading
  assert.equal(lap[16], 140);
  assert.equal(lap[17], 48); // (95 + 1) / 2
});

test('fit key: a long ride grows the buffer without losing a byte', () => {
  const samples = Array.from({ length: 3 * 3600 }, (_, i) => ({ t: START + i * 1000, watts: 200, hr: 150, rpm: 90, mph: 20 }));
  const f = rideToFit({ samples });
  const msgs = decode(f);
  assert.equal(msgs.filter(([g]) => g === 20).length, 10800);
  assert.equal(msgs.at(-1)[0], 34);
});

test('fit key: a tap on the last second makes a one-second last lap; a tap at the very start is ignored', () => {
  const samples = Array.from({ length: 5 }, (_, i) => ({ t: START + i * 1000, watts: 150 }));
  const laps = (events) => decode(rideToFit({ samples, events })).filter(([g]) => g === 19).map(([, f]) => f.find(([k]) => k === 7)[2]);
  assert.deepEqual(laps([{ t: START + 4000, type: 'lap' }]), [4000, 1000]);
  assert.deepEqual(laps([{ t: START, type: 'lap' }]), [5000]);
});

test('fit key: when the taps claim more moving time than the ride had, the last lap gets zero, never less', () => {
  const samples = Array.from({ length: 5 }, (_, i) => ({ t: START + i * 1000, watts: 150 }));
  const msgs = decode(rideToFit({ samples, events: [{ t: START + 2000, type: 'lap', ms: 3000 }], movingMs: 2000 }));
  assert.deepEqual(msgs.filter(([g]) => g === 19).map(([, f]) => f.find(([k]) => k === 8)[2]), [3000, 0]);
});

test('fit key: a pause and resume become timer stop-all and start events, in order with the records', () => {
  const samples = Array.from({ length: 6 }, (_, i) => ({ t: START + i * 1000, watts: 150 }));
  const events = [{ t: START + 2000, type: 'pause' }, { t: START + 4000, type: 'resume' }, { t: START - 1000, type: 'pause' }, { t: START + 99000, type: 'resume' }];
  const order = decode(rideToFit({ samples, events, movingMs: 4000 }))
    .filter(([g]) => g === 20 || g === 21)
    .map(([g, f]) => (g === 20 ? 'r' : f.find(([k]) => k === 1)[2] === 0 ? 'start' : 'stop'));
  assert.deepEqual(order, ['start', 'r', 'r', 'stop', 'r', 'r', 'start', 'r', 'r', 'stop']);
});

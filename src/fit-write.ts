/**
 * Write a ride as a Garmin FIT activity file, the format Garmin Connect and
 * Strava both import (research backlog T4). Every second becomes a record
 * (power, heart rate, cadence, speed and distance), each Lap tap closes a
 * lap, and one session and one activity message close the file, as the FIT
 * SDK's activity file guide lays out (sources.ts 'fit-activity').
 *
 * The file is built on the phone and saved with the browser's download;
 * nothing is uploaded. The rider imports it on Garmin Connect or Strava.
 *
 * Layout: a 14-byte header, then definition and data messages, then a
 * 2-byte CRC over everything before it. Little-endian throughout.
 */

import { fitCrc } from './fit.ts';
import { localDay } from './day.ts';

const FIT_EPOCH_MS = 631065600000; // 1989-12-31T00:00:00Z
const PROFILE_VERSION = 2132;
const MPH_TO_MS = 0.44704;

// FIT base types: [type byte, size, invalid value]
const T = {
  enum: [0x00, 1, 0xff],
  uint8: [0x02, 1, 0xff],
  uint16: [0x84, 2, 0xffff],
  uint32: [0x86, 4, 0xffffffff],
};

// global message numbers and the fields we write: [field number, base type]
const MESG = {
  fileId: { num: 0, fields: { type: [0, 'enum'], manufacturer: [1, 'uint16'], product: [2, 'uint16'], timeCreated: [4, 'uint32'] } },
  event: { num: 21, fields: { timestamp: [253, 'uint32'], event: [0, 'enum'], eventType: [1, 'enum'] } },
  record: { num: 20, fields: { timestamp: [253, 'uint32'], hr: [3, 'uint8'], cadence: [4, 'uint8'], distance: [5, 'uint32'], speed: [6, 'uint16'], power: [7, 'uint16'] } },
  lap: {
    num: 19,
    fields: {
      timestamp: [253, 'uint32'], index: [254, 'uint16'], event: [0, 'enum'], eventType: [1, 'enum'], startTime: [2, 'uint32'],
      elapsed: [7, 'uint32'], timer: [8, 'uint32'], distance: [9, 'uint32'], avgHr: [15, 'uint8'], maxHr: [16, 'uint8'],
      avgCadence: [17, 'uint8'], avgPower: [19, 'uint16'], maxPower: [20, 'uint16'], trigger: [24, 'enum'], sport: [25, 'enum'],
    },
  },
  session: {
    num: 18,
    fields: {
      timestamp: [253, 'uint32'], index: [254, 'uint16'], event: [0, 'enum'], eventType: [1, 'enum'], startTime: [2, 'uint32'],
      sport: [5, 'enum'], subSport: [6, 'enum'], elapsed: [7, 'uint32'], timer: [8, 'uint32'], distance: [9, 'uint32'],
      avgHr: [16, 'uint8'], maxHr: [17, 'uint8'], avgCadence: [18, 'uint8'], avgPower: [20, 'uint16'], maxPower: [21, 'uint16'],
      firstLap: [25, 'uint16'], numLaps: [26, 'uint16'], trigger: [28, 'enum'],
    },
  },
  activity: { num: 34, fields: { timestamp: [253, 'uint32'], timer: [0, 'uint32'], numSessions: [1, 'uint16'], type: [2, 'enum'], event: [3, 'enum'], eventType: [4, 'enum'] } },
};

// FIT profile values
const FILE_ACTIVITY = 4;
const MANUFACTURER_DEVELOPMENT = 255;
const SPORT_CYCLING = 2;
const SUB_SPORT_INDOOR = 6;
const EVENT = { timer: 0, session: 8, lap: 9, activity: 26 };
const EVENT_TYPE = { start: 0, stop: 1, stopAll: 4 };
const LAP_TRIGGER = { manual: 0, time: 1, distance: 2, sessionEnd: 7 };
/** Why a lap event closed: by the rider, or by the auto lap rule's minutes or miles (laps.ts). */
const lapTrigger = (e) => (!e.auto ? LAP_TRIGGER.manual : e.auto === 'min' ? LAP_TRIGGER.time : LAP_TRIGGER.distance);

/** Seconds since the FIT epoch. @param ms Unix ms */
const fitTime = (ms: number) => Math.round((ms - FIT_EPOCH_MS) / 1000);

/** A value that fits its type, or the type's "invalid" marker. */
function clean(v, type) {
  const [, size, invalid] = T[type];
  if (v === null || v === undefined || !Number.isFinite(v)) return invalid;
  const max = size === 1 ? 0xfe : size === 2 ? 0xfffe : 0xfffffffe;
  return Math.max(0, Math.min(max, Math.round(v)));
}

/** Byte writer that grows as needed. */
class Bytes {
  declare buf: any; declare len: number;
  constructor() {
    this.buf = new Uint8Array(4096);
    this.len = 0;
  }

  room(n) {
    if (this.len + n <= this.buf.length) return;
    const next = new Uint8Array(Math.max(this.buf.length * 2, this.len + n));
    next.set(this.buf.subarray(0, this.len));
    this.buf = next;
  }

  u8(n) {
    this.room(1);
    this.buf[this.len++] = n & 0xff;
  }

  int(n, size) {
    for (let i = 0; i < size; i++) this.u8(Math.floor(n / 2 ** (8 * i)) & 0xff);
  }

  bytes() {
    return this.buf.slice(0, this.len);
  }
}

/** Writes definition messages once per kind (each kind gets its own local number) and data messages after. */
class FitWriter {
  declare out: any; declare local: Map<any, any>;
  constructor() {
    this.out = new Bytes();
    this.local = new Map();
  }

  write(kind, values) {
    const mesg = MESG[kind];
    const names = Object.keys(mesg.fields);
    if (!this.local.has(kind)) {
      const n = this.local.size;
      this.local.set(kind, n);
      this.out.u8(0x40 | n); // definition header
      this.out.u8(0); // reserved
      this.out.u8(0); // little-endian
      this.out.int(mesg.num, 2);
      this.out.u8(names.length);
      for (const name of names) {
        const [num, type] = mesg.fields[name];
        this.out.u8(num);
        this.out.u8(T[type][1]);
        this.out.u8(T[type][0]);
      }
    }
    this.out.u8(this.local.get(kind)); // data header
    for (const name of names) {
      const [, type] = mesg.fields[name];
      this.out.int(clean(values[name], type), T[type][1]);
    }
  }

  /** The whole file: header with its own CRC, the messages, and the file CRC. */
  file() {
    const data = this.out.bytes();
    const head = new Uint8Array(14);
    const v = new DataView(head.buffer);
    v.setUint8(0, 14);
    v.setUint8(1, 0x10); // protocol 1.0
    v.setUint16(2, PROFILE_VERSION, true);
    v.setUint32(4, data.length, true);
    head.set([0x2e, 0x46, 0x49, 0x54], 8); // ".FIT"
    v.setUint16(12, fitCrc(head.subarray(0, 12)), true);
    const file = new Uint8Array(14 + data.length + 2);
    file.set(head, 0);
    file.set(data, 14);
    const crc = fitCrc(file.subarray(0, 14 + data.length));
    file[file.length - 2] = crc & 0xff;
    file[file.length - 1] = crc >> 8;
    return file;
  }
}

/** A power reading worth keeping: the same glitch filter as the summary (under 0 or 2500 W and up is a dropout). */
const goodWatts = (x) => Number.isFinite(x) && x >= 0 && x < 2500;

/** Averages and peaks of a stretch of samples. */
function stats(samples) {
  const w = samples.map((s) => s.watts).filter(goodWatts);
  const h = samples.map((s) => s.hr).filter((x) => Number.isFinite(x) && x > 0);
  const c = samples.map((s) => s.rpm).filter((x) => Number.isFinite(x) && x > 0);
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
  return { avgPower: avg(w), maxPower: w.length ? Math.max(...w) : null, avgHr: avg(h), maxHr: h.length ? Math.max(...h) : null, avgCadence: avg(c) };
}

/**
 * The ride as a FIT activity file.
 * @param ride
 *   samples once a second; 'lap' events close a lap (their ms is the lap's moving time); movingMs is the ride's
 * */
export function rideToFit({ samples, events = [], movingMs = null }: {samples: {t: number, watts?: number|null, hr?: number|null, rpm?: number|null, mph?: number|null}[],   events?: {t: number, type: string, ms?: number}[], movingMs?: number|null}): Uint8Array<ArrayBuffer> {
  if (!samples.length) throw new Error('No samples to export');
  const w = new FitWriter();
  const start = samples[0].t;
  const end = samples[samples.length - 1].t;
  const elapsedMs = end - start + 1000;

  w.write('fileId', { type: FILE_ACTIVITY, manufacturer: MANUFACTURER_DEVELOPMENT, product: 0, timeCreated: fitTime(start) });
  w.write('event', { timestamp: fitTime(start), event: EVENT.timer, eventType: EVENT_TYPE.start });

  // records, with distance from speed (mph); the meters each record carries
  let meters = 0;
  const metersAt = [];
  // the rider's pauses become timer stop and start events, in time order with the records
  const holds = events.filter((e) => (e.type === 'pause' || e.type === 'resume') && e.t >= start && e.t <= end).sort((a, b) => a.t - b.t);
  let h = 0;
  for (const s of samples) {
    for (; h < holds.length && holds[h].t <= s.t; h++) {
      w.write('event', { timestamp: fitTime(holds[h].t), event: EVENT.timer, eventType: holds[h].type === 'pause' ? EVENT_TYPE.stopAll : EVENT_TYPE.start });
    }
    const ms = Number.isFinite(s.mph) ? s.mph * MPH_TO_MS : null;
    if (ms !== null) meters += ms;
    metersAt.push(meters);
    w.write('record', { timestamp: fitTime(s.t), hr: s.hr, cadence: s.rpm, power: goodWatts(s.watts) ? s.watts : null, speed: ms === null ? null : ms * 1000, distance: meters * 100 });
  }

  // laps: each lap event closes one; the ride's end closes the last
  const marks = events.filter((e) => e.type === 'lap' && e.t > start && e.t <= end).sort((a, b) => a.t - b.t);
  const bounds = [start, ...marks.map((e) => e.t), end + 1000];
  let movingLeft = movingMs ?? elapsedMs;
  let lapCount = 0;
  for (let i = 0; i < bounds.length - 1; i++) {
    const [a, b] = [bounds[i], bounds[i + 1]];
    const inLap = samples.filter((s) => s.t >= a && s.t < b);
    if (!inLap.length) continue;
    const last = i === bounds.length - 2;
    const timerMs = last ? Math.max(0, movingLeft) : marks[i].ms ?? b - a;
    movingLeft -= timerMs;
    const first = samples.indexOf(inLap[0]);
    const lapMeters = metersAt[first + inLap.length - 1] - (first ? metersAt[first - 1] : 0);
    w.write('lap', {
      timestamp: fitTime(b - 1000), index: lapCount, event: EVENT.lap, eventType: EVENT_TYPE.stop, startTime: fitTime(a),
      elapsed: (b - a), timer: timerMs, distance: lapMeters * 100, ...stats(inLap),
      trigger: last ? LAP_TRIGGER.sessionEnd : lapTrigger(marks[i]), sport: SPORT_CYCLING,
    });
    lapCount += 1;
  }

  const timer = movingMs ?? elapsedMs;
  w.write('event', { timestamp: fitTime(end), event: EVENT.timer, eventType: EVENT_TYPE.stopAll });
  w.write('session', {
    timestamp: fitTime(end), index: 0, event: EVENT.session, eventType: EVENT_TYPE.stop, startTime: fitTime(start),
    sport: SPORT_CYCLING, subSport: SUB_SPORT_INDOOR, elapsed: elapsedMs, timer, distance: meters * 100, ...stats(samples),
    firstLap: 0, numLaps: lapCount, trigger: 0,
  });
  w.write('activity', { timestamp: fitTime(end), timer, numSessions: 1, type: 0, event: EVENT.activity, eventType: EVENT_TYPE.stop });
  return w.file();
}

/** A file name like domestique-2026-12-19-0100.fit, in the rider's local time. */
export function fitName(startMs: number) {
  const d = new Date(startMs);
  const p = (n) => String(n).padStart(2, '0');
  return `domestique-${localDay(startMs)}-${p(d.getHours())}${p(d.getMinutes())}.fit`;
}

/** Tests for the FIT reader, the zip reader and the FTP / max heart rate estimates. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { parseFit, fitsFromZip } from '../src/fit.js';
import { perSecond, bestAverage, baselines, baselineText } from '../src/baselines.js';

/**
 * Build a small FIT file: a zones message (FTP, max HR), then records.
 * Every 5th record uses a compressed timestamp header to cover that path.
 * @param {{t: number, hr: number|null, watts: number|null}[]} recs
 * @param {{ftp?: number, maxHr?: number}} zones
 */
function makeFit(recs, zones = {}) {
  const bytes = [];
  const u8 = (n) => bytes.push(n & 0xff);
  const u16 = (n) => (u8(n), u8(n >> 8));
  const u32 = (n) => (u16(n & 0xffff), u16(n >>> 16));
  // zones_target (global 7) as local 1: max_heart_rate (1, uint8), ftp (3, uint16)
  u8(0x41), u8(0), u8(0), u16(7), u8(2), u8(1), u8(1), u8(2), u8(3), u8(2), u8(0x84);
  u8(0x01), u8(zones.maxHr ?? 0xff), u16(zones.ftp ?? 0xffff);
  // record (global 20) as local 0: timestamp, heart_rate, power
  u8(0x40), u8(0), u8(0), u16(20), u8(3), u8(253), u8(4), u8(0x86), u8(3), u8(1), u8(2), u8(7), u8(2), u8(0x84);
  // record without timestamp as local 2: heart_rate, power (for compressed headers)
  u8(0x42), u8(0), u8(0), u16(20), u8(2), u8(3), u8(1), u8(2), u8(7), u8(2), u8(0x84);
  recs.forEach((r, i) => {
    if (i % 5 === 4) {
      u8(0x80 | (2 << 5) | (r.t & 0x1f));
    } else {
      u8(0x00);
      u32(r.t);
    }
    u8(r.hr ?? 0xff);
    u16(r.watts ?? 0xffff);
  });
  const header = [14, 0x20, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0];
  const view = new Uint8Array(header.length + bytes.length + 2);
  view.set(header, 0);
  const dv = new DataView(view.buffer);
  dv.setUint32(4, bytes.length, true);
  view.set(bytes, header.length);
  return view.buffer;
}

/** A ride: `mins` minutes, with a hard 20 minutes at `hard` watts in the middle. */
function ride(mins, hard, easy = 150, t0 = 1000000000) {
  const recs = [];
  for (let s = 0; s < mins * 60; s++) {
    const inHard = s >= 300 && s < 300 + 1200;
    recs.push({ t: t0 + s, hr: inHard ? 165 + (s % 7) : 130, watts: inHard ? hard : easy });
  }
  return recs;
}

/** Wrap files in a zip with deflate. @param {[string, ArrayBuffer][]} files */
function makeZip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, buf] of files) {
    const data = deflateRawSync(Buffer.from(buf));
    const nameB = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(buf.byteLength, 22);
    local.writeUInt16LE(nameB.length, 26);
    parts.push(local, nameB, data);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(8, 10);
    c.writeUInt32LE(data.length, 20);
    c.writeUInt32LE(buf.byteLength, 24);
    c.writeUInt16LE(nameB.length, 28);
    c.writeUInt32LE(offset, 42);
    central.push(c, nameB);
    offset += 30 + nameB.length + data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  const all = Buffer.concat([...parts, cd, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}

test('fit: reads records, compressed timestamps and the head unit settings', () => {
  const recs = [
    { t: 1000, hr: 120, watts: 200 },
    { t: 1001, hr: 121, watts: null },
    { t: 1002, hr: null, watts: 210 },
    { t: 1003, hr: 123, watts: 220 },
    { t: 1004, hr: 124, watts: 230 },
    { t: 1005, hr: 125, watts: 240 },
  ];
  const fit = parseFit(makeFit(recs, { ftp: 225, maxHr: 186 }));
  assert.deepEqual(fit.settings, { ftp: 225, maxHr: 186 });
  assert.deepEqual(fit.records.map((r) => r.t), [1000, 1001, 1002, 1003, 1004, 1005]);
  assert.equal(fit.records[1].watts, null);
  assert.equal(fit.records[2].hr, null);
  assert.equal(fit.records[4].watts, 230); // the compressed-timestamp one
  assert.throws(() => parseFit(new ArrayBuffer(20)), /Not a FIT/);
});

test('baselines: 95% of best 20 minutes, highest 10 s heart rate, gaps count as zero', () => {
  const s = perSecond([{ t: 0, watts: 100 }, { t: 2, watts: 200 }, { t: 20, watts: 300 }], 'watts');
  assert.deepEqual(s.slice(0, 8), [100, 100, 200, 200, 200, 200, 200, null]);
  assert.equal(bestAverage([1, 2, 3, 4], 2), 3.5);
  assert.equal(bestAverage([1, 2], 3), null);

  const a = parseFit(makeFit(ride(40, 250), { ftp: 230, maxHr: 185 }));
  const b = parseFit(makeFit(ride(30, 260, 150, 1000100000)));
  const res = baselines([a, b]);
  assert.equal(res.best20, 260);
  assert.equal(res.ftp, 247);
  assert.ok(res.maxHrSeen >= 167 && res.maxHrSeen <= 169);
  assert.deepEqual(res.set, { ftp: 230, maxHr: 185 });
  assert.deepEqual(res.suggest, { ftp: 247, maxHr: 185 });
  assert.match(baselineText(res), /Best 20 minutes in 2 rides: 260 W, so FTP about 247 W\. .*Your Garmin is set to FTP 230 W and max heart rate 185\./);

  const short = baselines([parseFit(makeFit(ride(10, 300)))]);
  assert.equal(short.ftp, null);
  assert.match(baselineText(short), /No 20-minute stretch of power in 1 ride\./);
});

test('fit: reads .fit files out of a Garmin export zip', async () => {
  const fit = makeFit([{ t: 5, hr: 140, watts: 180 }], { ftp: 200 });
  const zip = makeZip([['readme.txt', new TextEncoder().encode('hi').buffer], ['123_ACTIVITY.fit', fit]]);
  const out = await fitsFromZip(zip);
  assert.equal(out.length, 1);
  assert.equal(parseFit(out[0]).settings.ftp, 200);
});

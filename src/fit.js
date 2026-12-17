/**
 * A small reader for Garmin FIT activity files: just enough to pull the
 * per-second records (time, heart rate, power) and the rider settings the
 * head unit stores (FTP and max heart rate in its zones message).
 *
 * FIT is a stream of definition messages (which fields a local message
 * type carries, and their sizes) and data messages that follow them. We
 * keep every definition, decode only the few messages we need, and skip
 * the rest by size. CRCs are not checked.
 *
 * Also reads the .zip that Garmin Connect's "Export Original" gives you,
 * using the browser's own deflate.
 */

const MSG = { record: 20, session: 18, zones: 7 };
// field numbers inside those messages
const F = {
  record: { time: 253, hr: 3, power: 7 },
  session: { maxHr: 17, ftp: 45 },
  zones: { maxHr: 1, ftp: 3 },
};
const FIT_EPOCH = 631065600; // 1989-12-31 in Unix seconds

/**
 * Read one unsigned field value, or null when it holds FIT's "invalid".
 * @param {DataView} v
 * @param {number} at
 * @param {number} size
 * @param {boolean} little
 */
function uint(v, at, size, little) {
  if (size === 1) return v.getUint8(at) === 0xff ? null : v.getUint8(at);
  if (size === 2) return v.getUint16(at, little) === 0xffff ? null : v.getUint16(at, little);
  if (size === 4) return v.getUint32(at, little) === 0xffffffff ? null : v.getUint32(at, little);
  return null;
}

/**
 * Parse a FIT file.
 * @param {ArrayBuffer} buf
 * @returns {{records: {t: number, hr: number|null, watts: number|null}[], settings: {ftp: number|null, maxHr: number|null}, start: number|null}}
 */
export function parseFit(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 12) throw new Error('Not a FIT file');
  const headerSize = v.getUint8(0);
  const tag = String.fromCharCode(v.getUint8(8), v.getUint8(9), v.getUint8(10), v.getUint8(11));
  if (tag !== '.FIT') throw new Error('Not a FIT file');
  const end = Math.min(v.byteLength, headerSize + v.getUint32(4, true));
  const defs = new Map();
  const records = [];
  const settings = { ftp: null, maxHr: null };
  let lastTime = null;
  let at = headerSize;

  while (at < end) {
    const head = v.getUint8(at++);
    let local;
    let offsetTime = null;
    if (head & 0x80) {
      // compressed timestamp data message
      local = (head >> 5) & 0x03;
      offsetTime = head & 0x1f;
    } else if (head & 0x40) {
      // definition message
      local = head & 0x0f;
      const little = v.getUint8(at + 1) === 0;
      const global = v.getUint16(at + 2, little);
      const n = v.getUint8(at + 4);
      at += 5;
      const fields = [];
      for (let i = 0; i < n; i++, at += 3) fields.push({ num: v.getUint8(at), size: v.getUint8(at + 1) });
      let devBytes = 0;
      if (head & 0x20) {
        const nd = v.getUint8(at++);
        for (let i = 0; i < nd; i++, at += 3) devBytes += v.getUint8(at + 1);
      }
      defs.set(local, { global, little, fields, devBytes });
      continue;
    } else {
      local = head & 0x0f;
    }

    const def = defs.get(local);
    if (!def) throw new Error('FIT data before its definition');
    const vals = {};
    for (const f of def.fields) {
      vals[f.num] = at + f.size <= end ? uint(v, at, f.size, def.little) : null;
      at += f.size;
    }
    at += def.devBytes;

    if (def.global === MSG.record) {
      let t = vals[F.record.time] ?? null;
      if (t === null && offsetTime !== null && lastTime !== null) {
        t = (lastTime & ~0x1f) + offsetTime;
        if (t < lastTime) t += 0x20;
      }
      if (t === null) continue;
      lastTime = t;
      records.push({ t, hr: vals[F.record.hr] ?? null, watts: vals[F.record.power] ?? null });
    } else if (def.global === MSG.zones) {
      settings.ftp = vals[F.zones.ftp] ?? settings.ftp;
      settings.maxHr = vals[F.zones.maxHr] ?? settings.maxHr;
    } else if (def.global === MSG.session) {
      settings.ftp = settings.ftp ?? vals[F.session.ftp] ?? null;
    }
  }
  return { records, settings, start: records.length ? (records[0].t + FIT_EPOCH) * 1000 : null };
}

/**
 * The .fit files inside a zip, decompressed. Reads the central directory,
 * so it works whether or not the zip used data descriptors.
 * @param {ArrayBuffer} buf
 * @returns {Promise<ArrayBuffer[]>}
 */
export async function fitsFromZip(buf) {
  const v = new DataView(buf);
  let eocd = -1;
  for (let i = v.byteLength - 22; i >= Math.max(0, v.byteLength - 65557); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Not a zip file');
  const count = v.getUint16(eocd + 10, true);
  let at = v.getUint32(eocd + 16, true);
  const out = [];
  for (let i = 0; i < count; i++) {
    if (v.getUint32(at, true) !== 0x02014b50) break;
    const method = v.getUint16(at + 10, true);
    const size = v.getUint32(at + 20, true);
    const nameLen = v.getUint16(at + 28, true);
    const extraLen = v.getUint16(at + 30, true);
    const commentLen = v.getUint16(at + 32, true);
    const local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, at + 46, nameLen));
    at += 46 + nameLen + extraLen + commentLen;
    if (!/\.fit$/i.test(name)) continue;
    const dataAt = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const raw = buf.slice(dataAt, dataAt + size);
    if (method === 0) out.push(raw);
    else if (method === 8) out.push(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  return out;
}

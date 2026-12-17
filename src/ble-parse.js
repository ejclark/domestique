/**
 * Parsers for the Bluetooth GATT notifications the ride sensors send.
 *
 * Pure functions over DataView so they run the same in the browser and in
 * Node tests. Covers Heart Rate Measurement (0x2A37), Cycling Power
 * Measurement (0x2A63) and CSC Measurement (0x2A5B), per the Bluetooth SIG
 * service specs.
 */

/**
 * Parse a Heart Rate Measurement notification.
 * @param {DataView} dv
 * @returns {{bpm: number, rrMs: number[]}} beats per minute and any RR intervals in ms
 */
export function parseHeartRate(dv) {
  const flags = dv.getUint8(0);
  let o = 1;
  let bpm;
  if (flags & 0x01) {
    bpm = dv.getUint16(o, true);
    o += 2;
  } else {
    bpm = dv.getUint8(o);
    o += 1;
  }
  if (flags & 0x08) o += 2; // energy expended
  const rrMs = [];
  if (flags & 0x10) {
    while (o + 1 < dv.byteLength) {
      rrMs.push(Math.round((dv.getUint16(o, true) / 1024) * 1000));
      o += 2;
    }
  }
  return { bpm, rrMs };
}

/**
 * Parse a Cycling Power Measurement notification.
 * Crank data, when present, carries cumulative crank revolutions and the
 * last crank event time in 1/1024 s, which is where cadence comes from.
 * @param {DataView} dv
 * Balance, when present, is the share of power from the reference pedal;
 * the spec marks the reference as left when flag bit 1 is set, so leftPct
 * is filled only when the side is known.
 * Some meters also send stroke angles (where force peaks and dips, and
 * the top and bottom dead spots); those land in stroke, in crank degrees.
 * @returns {{watts: number, balance: number|null, leftPct: number|null,
 *   crank: {revs: number, time: number}|null, fields: string[],
 *   stroke: {maxAngle?: number, minAngle?: number, topDead?: number, bottomDead?: number}|null}}
 *   fields names every optional field the notification carried
 */
export function parseCyclingPower(dv) {
  const flags = dv.getUint16(0, true);
  const watts = dv.getInt16(2, true);
  const fields = CP_FIELDS.filter(([bit]) => flags & bit).map(([, name]) => name);
  let o = 4;
  let balance = null;
  let leftPct = null;
  if (flags & 0x0001) {
    balance = dv.getUint8(o) / 2; // percent, 1/2 % resolution
    if (flags & 0x0002) leftPct = balance;
    o += 1;
  }
  if (flags & 0x0004) o += 2; // accumulated torque
  if (flags & 0x0010) o += 6; // wheel revolution data
  let crank = null;
  if (flags & 0x0020) {
    crank = { revs: dv.getUint16(o, true), time: dv.getUint16(o + 2, true) };
    o += 4;
  }
  if (flags & 0x0040) o += 4; // extreme force magnitudes
  if (flags & 0x0080) o += 4; // extreme torque magnitudes
  const stroke = {};
  if (flags & 0x0100 && o + 3 <= dv.byteLength) {
    const b0 = dv.getUint8(o), b1 = dv.getUint8(o + 1), b2 = dv.getUint8(o + 2);
    stroke.maxAngle = b0 | ((b1 & 0x0f) << 8); // two packed 12-bit angles
    stroke.minAngle = (b1 >> 4) | (b2 << 4);
    o += 3;
  }
  if (flags & 0x0200 && o + 2 <= dv.byteLength) { stroke.topDead = dv.getUint16(o, true); o += 2; }
  if (flags & 0x0400 && o + 2 <= dv.byteLength) { stroke.bottomDead = dv.getUint16(o, true); o += 2; }
  return { watts, balance, leftPct, crank, fields, stroke: Object.keys(stroke).length ? stroke : null };
}

/** Cycling Power Measurement flag bits and the field each one adds. */
const CP_FIELDS = [
  [0x0001, 'pedal-balance'],
  [0x0002, 'balance-ref-left'],
  [0x0004, 'accumulated-torque'],
  [0x0010, 'wheel-revs'],
  [0x0020, 'crank-revs'],
  [0x0040, 'extreme-force'],
  [0x0080, 'extreme-torque'],
  [0x0100, 'extreme-angles'],
  [0x0200, 'top-dead-spot'],
  [0x0400, 'bottom-dead-spot'],
  [0x0800, 'accumulated-energy'],
];

/**
 * Parse a CSC Measurement notification (speed and/or cadence sensor).
 * Wheel event time and crank event time are both in 1/1024 s.
 * @param {DataView} dv
 * @returns {{wheel: {revs: number, time: number}|null, crank: {revs: number, time: number}|null}}
 */
export function parseCsc(dv) {
  const flags = dv.getUint8(0);
  let o = 1;
  let wheel = null;
  let crank = null;
  if (flags & 0x01) {
    wheel = { revs: dv.getUint32(o, true), time: dv.getUint16(o + 4, true) };
    o += 6;
  }
  if (flags & 0x02) {
    crank = { revs: dv.getUint16(o, true), time: dv.getUint16(o + 2, true) };
    o += 4;
  }
  return { wheel, crank };
}

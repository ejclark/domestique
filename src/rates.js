/**
 * Turns cumulative revolution counters into rates (cadence, speed).
 *
 * Sensors report a running revolution count and the time of the last
 * revolution event. Both counters wrap, so deltas are taken modulo their
 * bit width. When no new event arrives for a while the rate drops to 0,
 * which is what happens when you stop pedaling or stop rolling.
 */

/** Tracks one revolution counter and reports revolutions per minute. */
export class RevRate {
  /**
   * @param {{revBits?: number, timeBits?: number, ticksPerSec?: number, staleMs?: number}} [opts]
   *   revBits/timeBits: counter widths; ticksPerSec: event-time resolution;
   *   staleMs: how long without a new event before the rate reads 0.
   */
  constructor({ revBits = 16, timeBits = 16, ticksPerSec = 1024, staleMs = 3000 } = {}) {
    this.revMod = 2 ** revBits;
    this.timeMod = 2 ** timeBits;
    this.ticksPerSec = ticksPerSec;
    this.staleMs = staleMs;
    this.prev = null;
    this.lastEventAt = null;
    this.rpm = 0;
  }

  /**
   * Feed a new reading.
   * @param {number} revs cumulative revolutions
   * @param {number} time last event time in ticks
   * @param {number} nowMs wall clock in ms
   * @returns {number} current revolutions per minute
   */
  update(revs, time, nowMs) {
    if (this.prev) {
      const dRevs = (revs - this.prev.revs + this.revMod) % this.revMod;
      const dTicks = (time - this.prev.time + this.timeMod) % this.timeMod;
      if (dRevs > 0 && dTicks > 0) {
        this.rpm = (dRevs / (dTicks / this.ticksPerSec)) * 60;
        this.lastEventAt = nowMs;
      }
    } else {
      this.lastEventAt = nowMs;
    }
    this.prev = { revs, time };
    return this.current(nowMs);
  }

  /**
   * Rate as of now, dropping to 0 once events go stale.
   * @param {number} nowMs
   * @returns {number}
   */
  current(nowMs) {
    if (this.lastEventAt === null || nowMs - this.lastEventAt > this.staleMs) return 0;
    return this.rpm;
  }
}

/**
 * Convert wheel revolutions per minute to km/h.
 * @param {number} rpm wheel revolutions per minute
 * @param {number} circumferenceMm wheel circumference in millimetres
 * @returns {number}
 */
export function wheelRpmToKph(rpm, circumferenceMm) {
  return (rpm * circumferenceMm * 60) / 1e6;
}

/** Rolling average over the last N seconds, e.g. 3 s power. */
export class RollingAvg {
  /** @param {number} windowMs */
  constructor(windowMs) {
    this.windowMs = windowMs;
    this.samples = [];
  }

  /**
   * @param {number} value
   * @param {number} nowMs
   */
  push(value, nowMs) {
    this.samples.push({ value, at: nowMs });
    this.trim(nowMs);
  }

  /** @param {number} nowMs */
  trim(nowMs) {
    while (this.samples.length && nowMs - this.samples[0].at > this.windowMs) this.samples.shift();
  }

  /**
   * @param {number} nowMs
   * @returns {number|null} average, or null with no samples in the window
   */
  value(nowMs) {
    this.trim(nowMs);
    if (!this.samples.length) return null;
    return this.samples.reduce((s, x) => s + x.value, 0) / this.samples.length;
  }
}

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
   * @param opts
   *   revBits/timeBits: counter widths; ticksPerSec: event-time resolution;
   *   staleMs: how long without a new event before the rate reads 0.
   */
  constructor({ revBits = 16, timeBits = 16, ticksPerSec = 1024, staleMs = 3000 }                                                                                = {}) {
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
   * @param revs cumulative revolutions
   * @param time last event time in ticks
   * @param nowMs wall clock in ms
   * @returns current revolutions per minute
   */
  update(revs        , time        , nowMs        )         {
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
   * */
  current(nowMs        )         {
    if (this.lastEventAt === null || nowMs - this.lastEventAt > this.staleMs) return 0;
    return this.rpm;
  }
}

/**
 * Convert wheel revolutions per minute to km/h.
 * @param rpm wheel revolutions per minute
 * @param circumferenceMm wheel circumference in millimetres
 * */
export function wheelRpmToKph(rpm        , circumferenceMm        )         {
  return (rpm * circumferenceMm * 60) / 1e6;
}

/** Rolling average over the last N seconds, e.g. 3 s power. */
export class RollingAvg {
                                                   
  constructor(windowMs        ) {
    this.windowMs = windowMs;
    this.samples = [];
  }

  push(value        , nowMs        ) {
    this.samples.push({ value, at: nowMs });
    this.trim(nowMs);
  }

  trim(nowMs        ) {
    while (this.samples.length && nowMs - this.samples[0].at > this.windowMs) this.samples.shift();
  }

  /**
   * @returns average, or null with no samples in the window
   */
  value(nowMs        )              {
    this.trim(nowMs);
    if (!this.samples.length) return null;
    return this.samples.reduce((s, x) => s + x.value, 0) / this.samples.length;
  }
}

/**
 * Estimated road speed from power, for indoor rides with no wheel sensor.
 * Peloton doesn't publish its speed formula, so this uses the shape of the
 * physics on flat ground, where air drag dominates and speed grows with the
 * cube root of power: mph = factor * watts^(1/3). The default factor
 * (about 21 mph at 200 W) can be calibrated against the Peloton's own
 * speed reading with calibrateSpeedFactor().
 * */
export function virtualMph(watts             , factor         = DEFAULT_SPEED_FACTOR)              {
  if (watts === null || watts === undefined) return null;
  if (watts <= 0) return 0;
  return factor * Math.cbrt(watts);
}

/** Default mph per cube-root watt. */
export const DEFAULT_SPEED_FACTOR = 3.6;

/**
 * Factor that makes virtualMph match one Peloton reading.
 * @param mph speed the Peloton showed
 * @param watts output the Peloton showed at the same moment
 * @returns factor, or null if the reading isn't usable
 */
export function calibrateSpeedFactor(mph        , watts        )              {
  if (!(mph > 0) || !(watts > 0)) return null;
  return mph / Math.cbrt(watts);
}

/**
 * Lab: call out a new best while it happens. Garmin and Strava show records
 * after the ride; Eric wanted the power curve to gamify riding, so this tries
 * a word in the moment. Only efforts of a minute or longer: short all-out
 * bursts are where heart rate climbs highest, and a cue shouldn't push there.
 * A record here is the same measure as the after-ride power curve: best
 * average power over the length (TrainingPeaks power levels, mean-max).
 */

/** Lengths called out live, in seconds. */
export const LIVE_WINDOWS = [60, 180, 600, 1200, 3600];
const GAP_MS = 30000; // at most one record line every 30 s
const MAX_SANE_W = 2500;

const label = (sec) => (sec < 3600 ? `${sec / 60}-minute` : '1-hour');

/** The line the coach says. @param {{sec: number, w: number, was: number}} r */
export const recordLine = ({ sec, w, was }) => `New ${label(sec)} best: ${w} watts, up from ${was}.`;

export class RecordWatch {
  /** @param {Record<number, number>} saved all-time bests by length in seconds */
  constructor(saved = {}) {
    this.saved = saved;
    this.w = [];
    this.said = new Set();
    this.lastSay = -Infinity;
  }

  /** One second of power. @param {number|null} watts */
  push(watts) {
    this.w.push(Number.isFinite(watts) && watts > 0 && watts < MAX_SANE_W ? watts : 0);
  }

  /**
   * A record set just now, or null: the last N seconds beat the saved best
   * for N. Each length once a ride, so the voice doesn't count up every second.
   * @param {number} now ms
   */
  check(now) {
    if (now - this.lastSay < GAP_MS) return null;
    for (const sec of LIVE_WINDOWS) {
      const was = this.saved[sec];
      if (!was || this.said.has(sec) || this.w.length < sec) continue;
      let sum = 0;
      for (let i = this.w.length - sec; i < this.w.length; i++) sum += this.w[i];
      const avg = sum / sec;
      if (avg > was) {
        this.said.add(sec);
        this.lastSay = now;
        return { sec, w: Math.round(avg), was };
      }
    }
    return null;
  }
}

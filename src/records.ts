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
/** Pretend bests Simulate races against (its free ride beats each once), as Headwind cost pretends a wind. */
export const SIM_BESTS = { 60: 250, 180: 185, 600: 160, 1200: 158 };
const GAP_MS = 30000; // at most one record line every 30 s
const MAX_SANE_W = 2500;

const label = (sec) => (sec < 3600 ? `${sec / 60}-minute` : '1-hour');

/** The line the coach says. */
export const recordLine = ({ sec, w, was }: {sec: number, w: number, was: number}) => `New ${label(sec)} best: ${w} watts, up from ${was}.`;

export class RecordWatch {
  declare saved: Record<number, number>; declare w: any[]; declare said: Set<any>; declare lastSay: number;
  /** @param saved all-time bests by length in seconds */
  constructor(saved: Record<number, number> = {}) {
    this.saved = saved;
    this.w = [];
    this.said = new Set();
    this.lastSay = -Infinity;
  }

  /** One second of power. */
  push(watts: number|null) {
    this.w.push(Number.isFinite(watts) && watts > 0 && watts < MAX_SANE_W ? watts : 0);
  }

  /**
   * A record set just now, or null: the last N seconds beat the saved best
   * for N. It stays a candidate until commit(), so a line the voice had no
   * room for is offered again next second instead of lost.
   * @param now ms
   */
  check(now: number) {
    if (now - this.lastSay < GAP_MS) return null;
    for (const sec of LIVE_WINDOWS) {
      const was = this.saved[sec];
      if (!was || this.said.has(sec) || this.w.length < sec) continue;
      let sum = 0;
      for (let i = this.w.length - sec; i < this.w.length; i++) sum += this.w[i];
      const avg = sum / sec;
      if (avg > was) return { sec, w: Math.round(avg), was };
    }
    return null;
  }

  /** The record was said: each length once a ride, then a gap. */
  commit(r: {sec: number}, now: number) {
    this.said.add(r.sec);
    this.lastSay = now;
  }
}

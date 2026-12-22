/**
 * Is the strap's number believable? Eric, Dec 21: his strap said about 60 while his watch said 85, mid-ride. The app
 * took any reading above zero as real, so it kept saying "Pick it up", and a heart rate near max would have read as
 * low. A reading far too low for the work being done is treated like a lost signal: the coach goes by power or feel
 * (spotlight.js lossLine) until the strap reads sense again. The reading itself stays in the ride log.
 *
 * Wrong means both at once: power at endurance or over (56% of FTP, sources.js power-levels) for as long as heart
 * rate needs to answer an effort, and heart rate still under 50% of max, below where Garmin's zone 1 starts
 * (sources.js hr-zones). That is a wide gap on purpose, so a fit rider's low heart rate is left alone. It needs power,
 * so a strap-only ride is never doubted. Pure: no DOM.
 */
export const EASY_POWER = 0.56;
export const LOW_HR = 0.5;
/** Heart rate takes 90 to 120 s to answer an effort (TrainerRoad, workout.js LAG_WINDOW). */
export const WORK_MS = 90000;
/** Every reading this lately is too low, so one dropout is not doubted. */
export const LOW_MS = 30000;
/** Believable for this long: trust it again. */
export const TRUST_MS = 5000;

export class StrapCheck {
  constructor() { this.start(); }

  /** A new ride. */
  start() { Object.assign(this, { log: [], doubted: false, reads: null, okSince: null }); }

  /**
   * One second of the ride.
   * @param {{now: number, watts: number|null, hr: number|null, ftp: number, maxHr: number}} s hr: null when nothing came in
   * @returns {boolean} doubt the strap now; `reads` is then what it says
   */
  push({ now, watts, hr, ftp, maxHr }) {
    const reading = hr > 0;
    this.log.push({ t: now, w: Number.isFinite(watts) ? watts : null, hr: reading ? hr : null });
    while (this.log[0].t <= now - WORK_MS) this.log.shift();
    if (!reading || !(ftp > 0) || !(maxHr > 0)) return this.doubted;
    const low = LOW_HR * maxHr;
    if (hr >= low) {
      this.okSince ??= now;
      if (now - this.okSince >= TRUST_MS) Object.assign(this, { doubted: false, reads: null });
      return this.doubted;
    }
    this.okSince = null;
    if (!this.doubted) {
      const work = this.log.filter((s) => s.w !== null);
      const lately = this.log.filter((s) => s.hr !== null && s.t > now - LOW_MS);
      const enough = now - this.log[0].t >= WORK_MS * 0.95 && work.length >= (WORK_MS / 1000) * 0.75 && lately.length >= (LOW_MS / 1000) * 0.75;
      const avg = work.reduce((a, s) => a + s.w, 0) / work.length;
      this.doubted = enough && avg / ftp >= EASY_POWER && lately.every((s) => s.hr < low);
    }
    if (this.doubted) this.reads = Math.round(hr);
    return this.doubted;
  }
}

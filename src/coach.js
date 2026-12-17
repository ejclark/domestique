/**
 * Adaptive coach, first version: simple rules, no AI service.
 *
 * The rider picks a band (heart rate or power). Once a second the coach
 * looks at the live numbers and decides whether to say anything:
 * - out of the band for a while -> one nudge back toward it, then quiet
 * - back in the band after a nudge -> a short "back in" line
 * - power near zero for a few seconds -> stopped (a light, a crowd): the
 *   workout holds, nothing is corrected, the clock for "time in band" stops
 * - rolling again -> a short ease-back-in period before corrections resume
 * Easier and Harder taps shift the band by one step.
 *
 * It returns words; the page decides when to speak them.
 */

/** How far one Easier/Harder tap moves the band. */
export const STEP = { hr: 5, power: 10 };

/** Starting bands per mode, until the rider sets their own. */
export const DEFAULT_BAND = { hr: [145, 160], power: [140, 170] };

const DEFAULTS = {
  stopWatts: 15, // below this counts as not pedaling
  stopAfterMs: 5000, // this long below stopWatts = stopped
  rollWatts: 40, // above this after a stop = rolling again
  coastMph: 4, // wheel speed above this = coasting, not stopped
  rampMs: 30000, // ease-back-in time after a stop
  outAfterMs: { hr: 30000, power: 15000 }, // HR lags, so wait longer
  cueGapMs: 45000, // at least this long between corrections
  backInGapMs: 15000,
};

export class Coach {
  /**
   * @param {{mode?: 'hr'|'power', low?: number, high?: number, opts?: object}} [settings]
   */
  constructor({ mode = 'hr', low, high, opts = {} } = {}) {
    this.opts = { ...DEFAULTS, ...opts };
    this.setBand(mode, low ?? DEFAULT_BAND[mode][0], high ?? DEFAULT_BAND[mode][1]);
    this.reset();
  }

  /** Clear ride state (phase, timers, totals); the band stays. */
  reset() {
    this.phase = 'rolling';
    this.zone = null;
    this.lastNow = null;
    this.lowSince = null;
    this.outSince = null;
    this.rampUntil = 0;
    this.lastCueAt = -Infinity;
    this.corrected = false;
    this.totals = { activeMs: 0, stoppedMs: 0, inBandMs: 0, belowMs: 0, aboveMs: 0, stops: 0 };
  }

  /**
   * @param {'hr'|'power'} mode
   * @param {number} low
   * @param {number} high
   */
  setBand(mode, low, high) {
    this.mode = mode;
    this.low = Math.min(low, high);
    this.high = Math.max(low, high);
  }

  /** @returns {string} the band in spoken form, e.g. "150 to 160" or "160 to 180 watts" */
  bandText() {
    return `${this.low} to ${this.high}${this.mode === 'power' ? ' watts' : ''}`;
  }

  /**
   * Shift the band one step.
   * @param {1|-1} dir 1 = harder, -1 = easier
   * @param {number} now ms
   * @returns {string} what to say
   */
  nudge(dir, now) {
    const step = STEP[this.mode] * dir;
    this.retarget(this.low + step, this.high + step, now);
    const label = this.mode === 'hr' ? 'heart rate band' : 'band';
    return `${dir > 0 ? 'Harder' : 'Easier'}. New ${label} ${this.bandText()}.`;
  }

  /**
   * Move the band (the effort dial does this) and give the rider time to
   * adjust before any correction.
   * @param {number} low
   * @param {number} high
   * @param {number} now ms
   */
  retarget(low, high, now) {
    this.setBand(this.mode, low, high);
    this.outSince = this.zone && this.zone !== 'in' ? now : null;
    this.corrected = false;
    this.lastCueAt = now;
  }

  /**
   * Where a value sits against the band.
   * @param {number|null} v
   * @returns {'below'|'in'|'above'|null}
   */
  zoneOf(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return null;
    if (v < this.low) return 'below';
    if (v > this.high) return 'above';
    return 'in';
  }

  /**
   * Advance one tick.
   * @param {number} now ms
   * @param {{hr: number|null, watts: number|null, mph?: number|null, speedSource?: string|null}} live
   * @returns {{phase: string, zone: string|null, cue: string|null}}
   */
  update(now, live) {
    const dt = this.lastNow === null ? 0 : Math.min(now - this.lastNow, 5000);
    this.lastNow = now;
    const cue = this.stepPhase(now, live) ?? null;
    const v = this.mode === 'hr' ? live.hr : live.watts;
    const zone = this.phase === 'stopped' ? null : this.zoneOf(v);

    if (this.phase === 'stopped') this.totals.stoppedMs += dt;
    else {
      this.totals.activeMs += dt;
      if (zone === 'in') this.totals.inBandMs += dt;
      else if (zone === 'below') this.totals.belowMs += dt;
      else if (zone === 'above') this.totals.aboveMs += dt;
    }

    const said = cue ?? this.correction(now, zone, v);
    this.zone = zone;
    if (said) this.lastCueAt = now;
    return { phase: this.phase, zone, cue: said };
  }

  /** Stop/roll state machine. @returns {string|undefined} a cue on a change */
  stepPhase(now, { watts, mph, speedSource }) {
    const o = this.opts;
    const coasting = speedSource === 'wheel' && mph > o.coastMph;
    if (this.phase === 'stopped') {
      if (watts !== null && watts >= o.rollWatts) {
        this.phase = 'ramping';
        this.rampUntil = now + o.rampMs;
        this.lowSince = null;
        this.outSince = null;
        return 'Rolling again. Ease back in over the next half minute.';
      }
      return undefined;
    }
    if (watts !== null && watts < o.stopWatts && !coasting) {
      this.lowSince ??= now;
      if (now - this.lowSince >= o.stopAfterMs) {
        this.phase = 'stopped';
        this.totals.stops += 1;
        this.corrected = false;
        return "Stopped. The workout's on hold until you roll.";
      }
    } else this.lowSince = null;
    if (this.phase === 'ramping' && now >= this.rampUntil) this.phase = 'rolling';
    return undefined;
  }

  /** A nudge back toward the band, or a "back in" line. @returns {string|null} */
  correction(now, zone, v) {
    if (this.phase !== 'rolling' || zone === null) {
      this.outSince = null;
      return null;
    }
    if (zone === 'in') {
      this.outSince = null;
      if (this.corrected && now - this.lastCueAt >= this.opts.backInGapMs) {
        this.corrected = false;
        return 'Back in your band.';
      }
      return null;
    }
    this.outSince ??= now;
    const waited = now - this.outSince >= this.opts.outAfterMs[this.mode];
    if (!waited || now - this.lastCueAt < this.opts.cueGapMs) return null;
    this.corrected = true;
    this.outSince = now;
    return correctionText(this.mode, zone, Math.round(v), this.bandText());
  }

  /** @returns {string} short line for the periodic status cue */
  statusLine() {
    if (this.phase === 'stopped') return 'On hold.';
    const mins = Math.round(this.totals.inBandMs / 60000);
    const where = { in: 'In your band', below: 'Under your band', above: 'Over your band' }[this.zone] ?? '';
    const time = mins >= 1 ? `${mins} minute${mins === 1 ? '' : 's'} in band so far.` : '';
    return [where && `${where}.`, time].filter(Boolean).join(' ');
  }
}

/**
 * Words for a correction.
 * @param {'hr'|'power'} mode
 * @param {'below'|'above'} zone
 * @param {number} v the reading
 * @param {string} band spoken band
 * @returns {string}
 */
export function correctionText(mode, zone, v, band) {
  if (mode === 'hr') {
    return zone === 'above'
      ? `Heart rate ${v}, above your ${band} band. Ease off a little.`
      : `Heart rate ${v}, under your ${band} band. Push a bit harder.`;
  }
  return zone === 'above'
    ? `${v} watts, above your ${band}. Back off a touch.`
    : `${v} watts. Lift it toward ${band}.`;
}

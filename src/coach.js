/**
 * Adaptive coach, first version: simple rules, no AI service.
 *
 * The rider picks a band (heart rate or power). Once a second the coach
 * looks at the live numbers and decides whether to say anything:
 * - out of the band for a while -> one short nudge, then quiet; a repeat
 *   only if the gap isn't closing, and nothing at all for a near miss.
 *   Power answers at once, so its nudge says the gap ("Ease 15 watts").
 *   Heart rate trails effort by a minute or more, so a gap in beats goes
 *   stale while the screen keeps counting; its nudge names the band edge
 *   the screen shows instead ("Heart rate over 160. Ease off.")
 * - back in the band after a nudge -> a short "back in" line
 * - power near zero for a few seconds -> stopped (a light, a crowd): the
 *   workout holds, nothing is corrected, the clock for "time in band" stops
 * - rolling again -> a short ease-back-in period before corrections resume
 * Easier and Harder taps shift the band by one step.
 *
 * For power, a nudge also says which way to change: spin faster or add
 * resistance (fix.js), so the words carry what the output map used to show.
 *
 * It returns words; the page decides when to speak them.
 */

import { spokenFix } from './fix.js';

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
  minGap: { hr: 3, power: 8 }, // a miss smaller than this isn't worth a word
  closing: 0.75, // gap down to this share of the last nudge's = they're on it
  backInGapMs: 15000,
  settleMs: 90000, // heart rate can take this long to follow a new band
};

export class Coach {
  /**
   * @param {{mode?: 'hr'|'power', low?: number, high?: number, opts?: object}} [settings]
   */
  constructor({ mode = 'hr', low, high, opts = {} } = {}) {
    this.opts = { ...DEFAULTS, ...opts };
    this.ceilingOnly = false; // a rest step: under the band is fine, only over it gets a word
    this.setBand(mode, low ?? DEFAULT_BAND[mode][0], high ?? DEFAULT_BAND[mode][1]);
    this.reset();
  }

  /** Clear ride state (phase, timers, totals); the band stays. */
  reset() {
    this.phase = 'rolling';
    this.paused = false; // the rider tapped Pause: held until they tap Resume, whatever the pedals do
    this.zone = null;
    this.lastNow = null;
    this.lowSince = null;
    this.outSince = null;
    this.rampUntil = 0;
    this.lastCueAt = -Infinity;
    this.corrected = false;
    this.gapAtCue = null; // gap and side when the last nudge was said
    this.cueZone = null;
    this.dir = null;
    this.bandAt = null; // when the band last moved: heart rate needs time to follow
    this.settling = false;
    this.trail = []; // the coached value over the last few seconds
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
    this.gapAtCue = null;
    this.lastCueAt = now;
    this.bandAt = now;
  }

  /**
   * Heart rate lags effort by a minute or more. Right after the band moves
   * (a new step or the dial), a heart rate outside the band that's
   * already heading toward it is "settling": the rider has done their part,
   * so no screen goes red and no nudge is said. One judgment, read by every
   * output.
   * @param {number} now ms
   * @param {string|null} zone
   * @param {number|null} v
   */
  isSettling(now, zone, v) {
    if (this.mode !== 'hr' || (zone !== 'below' && zone !== 'above') || v === null) return false;
    if (this.bandAt === null || now - this.bandAt > this.opts.settleMs) return false;
    const was = this.trail[0];
    if (was === undefined) return true; // no reading yet (ride start): give it time
    return zone === 'above' ? v < was : v > was;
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
   * @returns {{phase: string, zone: string|null, cue: string|null, dir: 'up'|'down'|null}}
   *   dir is set when the cue is a nudge: up = push harder, down = ease off
   */
  update(now, live) {
    this.dir = null;
    const dt = this.lastNow === null ? 0 : Math.min(now - this.lastNow, 5000);
    this.lastNow = now;
    this.rpm = live.rpm ?? null;
    const cue = this.stepPhase(now, live) ?? null;
    const v = this.mode === 'hr' ? live.hr : live.watts;
    const zone = this.phase === 'stopped' ? null : this.zoneOf(v);
    if (v !== null && v !== undefined) this.trail = [...this.trail, v].slice(-6); // this reading and ~5 s back
    // judged on the same readings the screen draws from (app.js asks again after the step), so a
    // nudge never plays over a screen that says "coming down"
    this.settling = this.isSettling(now, zone, v);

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
    return { phase: this.phase, zone, cue: said, dir: said ? this.dir : null };
  }

  /**
   * The rider's own pause: everything holds until resume(), even if a foot
   * knocks the pedals round (only a stop that the power shows can roll again
   * by itself).
   * @param {number} now ms
   * @returns {string|null} what to say, or null if already paused
   */
  pause(now) {
    if (this.paused) return null;
    this.paused = true;
    this.phase = 'stopped';
    this.lowSince = null;
    this.outSince = null;
    this.corrected = false;
    this.lastCueAt = now;
    return 'Paused. Tap Resume when you\u2019re back.';
  }

  /**
   * Back from a pause: ease in, as after a stop.
   * @param {number} now ms
   * @returns {string|null} what to say, or null if not paused
   */
  resume(now) {
    if (!this.paused) return null;
    this.paused = false;
    this.phase = 'ramping';
    this.rampUntil = now + this.opts.rampMs;
    this.lowSince = null;
    this.outSince = null;
    this.lastCueAt = now;
    return 'Resuming. Ease back in over the next half minute.';
  }

  /** Stop/roll state machine. @returns {string|undefined} a cue on a change */
  stepPhase(now, { watts, mph, speedSource }) {
    const o = this.opts;
    if (this.paused) {
      this.phase = 'stopped';
      return undefined;
    }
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

  /**
   * How far a value sits outside the band, in whole units.
   * @param {'below'|'above'} zone
   * @param {number} v
   */
  gapOf(zone, v) {
    return Math.round(zone === 'below' ? this.low - v : v - this.high);
  }

  /** A nudge back toward the band, or a "back in" line. @returns {string|null} */
  correction(now, zone, v) {
    if (zone === 'below' && this.ceilingOnly) zone = 'in'; // never "push" during a rest
    if (this.phase !== 'rolling' || zone === null || this.settling) {
      this.outSince = null;
      return null;
    }
    if (zone === 'in') {
      this.outSince = null;
      this.gapAtCue = null;
      if (this.corrected && now - this.lastCueAt >= this.opts.backInGapMs) {
        this.corrected = false;
        return 'Back in your band.';
      }
      return null;
    }
    const by = this.gapOf(zone, v);
    if (by < this.opts.minGap[this.mode]) return null; // a near miss: not worth a word
    this.outSince ??= now;
    const waited = now - this.outSince >= this.opts.outAfterMs[this.mode];
    if (!waited || now - this.lastCueAt < this.opts.cueGapMs) return null;
    this.outSince = now;
    // already told, and the gap is closing: they heard it, stay quiet
    if (this.corrected && zone === this.cueZone && this.gapAtCue !== null && by <= this.gapAtCue * this.opts.closing) {
      this.gapAtCue = by;
      return null;
    }
    this.corrected = true;
    this.gapAtCue = by;
    this.cueZone = zone;
    this.dir = zone === 'below' ? 'up' : 'down';
    const how = this.mode === 'power' ? spokenFix(v, this.rpm, this.low, this.high) : '';
    return `${correctionText(this.mode, zone, by, zone === 'below' ? this.low : this.high)}${how ? ` ${how}` : ''}`;
  }

  /** @returns {string} short line for the periodic status cue */
  statusLine() {
    if (this.phase === 'stopped') return 'On hold.';
    const mins = Math.round(this.totals.inBandMs / 60000);
    // a nudge said in the last minute already covers where you are: don't say it twice
    const nudged = this.corrected && this.lastNow - this.lastCueAt < 60000 && this.zone !== 'in';
    const where = nudged ? '' : ({ in: 'In your band', below: 'Under your band', above: 'Over your band' }[this.zone] ?? '');
    const time = mins >= 1 ? `${mins} minute${mins === 1 ? '' : 's'} in band so far.` : '';
    return [where && `${where}.`, time].filter(Boolean).join(' ');
  }
}

/**
 * Words for a correction, said the way you'd say it. Power: the gap, in
 * watts rounded to the nearest 5, since power jumps stroke to stroke.
 * Heart rate: the band edge it crossed, the same number the screen shows,
 * since the gap keeps changing for a minute after the rider acts
 * (task live-08: "Ease 3 beats" against a screen reading "2 bpm less").
 * @param {'hr'|'power'} mode
 * @param {'below'|'above'} zone
 * @param {number} by how far outside the band
 * @param {number} [edge] the band edge crossed (low when below, high when above)
 * @returns {string} e.g. "Ease 15 watts." or "Heart rate over 160. Ease off."
 */
export function correctionText(mode, zone, by, edge) {
  if (mode === 'hr') return zone === 'below' ? `Heart rate under ${edge}. Pick it up.` : `Heart rate over ${edge}. Ease off.`;
  return `${zone === 'below' ? 'Push' : 'Ease'} ${Math.max(5, Math.round(by / 5) * 5)} watts.`;
}

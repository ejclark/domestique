/**
 * Adaptive coach, first version: simple rules, no AI service.
 *
 * The rider picks a band (heart rate or power). Once a second the coach
 * looks at the live numbers and decides whether to say anything:
 * - out of the band for a while -> one short nudge, then quiet; a repeat
 *   only if the gap isn't closing, and nothing at all for a near miss.
 *   Every nudge names where to be, not how much to change: a gap goes
 *   stale the moment the rider acts while the screen keeps counting
 *   (task live-07: "Ease 15 watts" heard over "▼ 5 W less"). Power names
 *   the band edge ("Ease under 110 watts."), heart rate too ("Heart rate
 *   over 160. Ease off."), the same numbers the screen's target shows.
 * - back in the band after a nudge -> a short "back in" line
 * - power near zero for a few seconds -> stopped (a light, a crowd): the
 *   workout holds, nothing is corrected, the clock for "time in band" stops
 * - rolling again -> a short ease-back-in period before corrections resume
 * Easier and Harder taps shift the band by one step.
 *
 * Heart rate lags the effort: "It takes 90-120 seconds for your Heart Rate
 * to respond to a given effort" (TrainerRoad, Power vs Heart Rate), and in an
 * interval it may not reach its range at all early on (Coggan's levels 4 and
 * 5, TrainingPeaks power-training-levels). So by heart rate the coach steers
 * an interval by feel and time (the screen says how hard it should feel,
 * instructions.ts) and uses heart rate as a lag-aware guide with a ceiling:
 * - heart rate still heading for the band is the rider doing their part:
 *   no nudge, however long it takes (settling): climbing to an interval's
 *   band, or falling through a rest when there's no power to judge it by
 * - in a rest, a rider already at recovery power (under 55% of FTP, Coggan
 *   level 1) is resting right: heart rate over the ceiling is still coming
 *   down, and isn't theirs to fix
 * - a repeated nudge says what to do ("Drop a gear."), not the same words
 *
 * For power, a nudge also says how: a cadence to spin at, or the resistance
 * (fix.ts's rule, said as a target cadence rather than rpm faster or slower).
 *
 * It returns words; the page decides when to speak them.
 */

import { fixHint } from './fix.ts';
import { hotHeart, freeEffort, STEADY_FROM_SEC } from './heart-guard.ts';
import { DRIFT_ACT } from './zone-style.ts';
import { REBUILD } from './state-words.ts';
import { ran } from './kit/time/clock.ts';
import type { Effort } from './heart-guard.ts';
import type { Anchors, Step } from './plan.ts';
import type { Live } from './kit/read/reading.ts';

/** How far one Easier/Harder tap moves the band. */
export const STEP = { hr: 5, power: 10 };

/** Starting bands per mode, until the rider sets their own. */
// Steady's starting band. Heart rate: Garmin's zone 3, 70 to 80% of the starting max-HR guess (190), in whole bpm
// inside the zone (133-151): the old 145-160 straddled the zone 4 floor (152), so a new rider holding the band
// logged threshold-zone time on an as-long-as-you-like ride (F-24). Power: the same zone, Coggan's level 3 (Tempo,
// 76 to 90% of FTP) at the starting FTP guess (200), rounded inside it (155-180): the old 140-170 crossed the
// zone 2/3 edge (152), so one band showed two zones and a rider on both sensors read different zones (P-349).
export const DEFAULT_BAND: Record<'hr'|'power', [number, number]> = { hr: [133, 151], power: [155, 180] };

/** Watts from here up after a stop are pedaling again. */
export const ROLL_WATTS = 40;

const DEFAULTS = {
  stopWatts: 15, // below this counts as not pedaling
  stopAfterMs: 5000, // this long below stopWatts = stopped
  rollWatts: ROLL_WATTS, // above this after a stop = rolling again
  coastMph: 4, // wheel speed above this = coasting, not stopped
  rampMs: 30000, // ease-back-in time after a stop
  outAfterMs: { hr: 30000, power: 15000 }, // HR lags, so wait longer
  cueGapMs: 45000, // at least this long between corrections
  minGap: { hr: 3, power: 8 }, // a miss smaller than this isn't worth a word
  closing: 0.75, // gap down to this share of the last nudge's = they're on it
  backInGapMs: 15000,
  settleMs: 90000, // heart rate can take this long to follow a new band: 90-120 s to answer an effort (TrainerRoad, Power vs Heart Rate)
  closingBpm: 2, // heart rate this much nearer the band than 15 s ago is still on its way (settling)
  restShare: 0.55, // recovery power: under 55% of FTP, Coggan level 1 (TrainingPeaks power-training-levels)
};

export class Coach {
  declare opts: any; declare ceilingOnly: boolean; declare effort: Effort; declare effortNow: Effort; declare step: Step|null;
  declare hr: number; declare hot: any; declare drift: any; declare phase: string; declare paused: boolean;
  declare zone: any; declare lastNow: number; declare lowSince: any; declare outSince: any; declare pushHeld: string;
  declare powerLog: any[]; declare surgeAt: number; declare rampUntil: any; declare lastCueAt: number; declare corrected: boolean;
  declare gapAtCue: number; declare cueZone: any; declare dir: 'up'|'down'|null; declare bandAt: number; declare settling: boolean;
  declare trail: any; declare longTrail: any; declare watts: number; declare totals: any; declare mode: any;
  declare low: number; declare high: number; declare rpm: number|null;
  /** Set from outside: coach-ui.ts loadCoach, and the settings (and when each was set). */
  declare anchors: Anchors; declare bands?: Partial<Record<'hr'|'power', [number, number]>>; /** the numbers as this page read them (coach-ui.ts) */ declare read?: {anchors: Anchors, at: Coach['anchorsAt']}; declare anchorsAt?: {[K in keyof Anchors]?: number|null};
  constructor({ mode = 'hr', low, high, opts = {} }: {mode?: 'hr'|'power', low?: number, high?: number, opts?: Loose} = {}) {
    this.opts = { ...DEFAULTS, ...opts };
    this.ceilingOnly = false; // a rest step: under the band is fine, only over it gets a word
    // what kind of effort this is, for a heart rate near max (heart-guard.ts effortKind; workout.ts sets it per step)
    this.effort = 'steady';
    // the effort near max is judged by this second: this.effort, or on a free ride (no step) the rider's own
    // surge (heart-guard.ts freeEffort, P-209); every surface reads this one (spotlight.ts watchItems effort)
    this.effortNow = 'steady';
    this.step = null; // the workout step on screen (workout.ts), so near max reads its band (heart-guard.ts)
    this.hr = null;
    this.hot = null; // heart rate near max this second (heart-guard.ts hotHeart), whatever is coached
    // heart-rate drift the screen shows this second (percent, second half against first), set by the page
    // before update (app.ts: the ride state's drift), so a nudge names the cause the screen names (F-38)
    this.drift = null;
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
    this.pushHeld = null; // a band near max ran at: no push back up to it (update, P-192)
    this.effortNow = this.effort;
    this.powerLog = []; // pedaling readings {t, w}, last STEADY_FROM_SEC, for a free ride's surge (freeEffort)
    this.surgeAt = null; // the last second a free ride read as a surge
    this.rampUntil = 0;
    this.lastCueAt = -Infinity;
    this.corrected = false;
    this.gapAtCue = null; // gap and side when the last nudge was said
    this.cueZone = null;
    this.dir = null;
    this.bandAt = null; // when the band last moved: heart rate needs time to follow
    this.settling = false;
    this.trail = []; // the coached value over the last few seconds
    this.longTrail = []; // and over the last 15 s, for heart rate still on its way to the band
    this.watts = null;
    this.totals = { activeMs: 0, stoppedMs: 0, inBandMs: 0, belowMs: 0, aboveMs: 0, stops: 0 };
  }

  setBand(mode: 'hr'|'power', low: number, high: number) {
    this.mode = mode;
    this.low = Math.min(low, high);
    this.high = Math.max(low, high);
  }

  /** @returns the band in spoken form, e.g. "150 to 160" or "160 to 180 watts" */
  bandText(): string {
    return `${this.low} to ${this.high}${this.mode === 'power' ? ' watts' : ''}`;
  }

  /**
   * Shift the band one step.
   * @param dir 1 = harder, -1 = easier
   * @param now ms
   * @returns what to say
   */
  nudge(dir: 1|-1, now: number): string {
    const step = STEP[this.mode] * dir;
    this.retarget(this.low + step, this.high + step, now);
    const label = this.mode === 'hr' ? 'heart rate band' : 'band';
    return `${dir > 0 ? 'Harder' : 'Easier'}. New ${label} ${this.bandText()}.`;
  }

  /**
   * Move the band (the effort dial does this) and give the rider time to
   * adjust before any correction.
   * @param now ms
   */
  retarget(low: number, high: number, now: number) {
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
   * @param now ms
   * */
  isSettling(now: number, zone: string|null, v: number|null) {
    if (this.mode !== 'hr' || (zone !== 'below' && zone !== 'above') || v === null) return false;
    const was = this.trail[0];
    const toward = was !== undefined && (zone === 'above' ? v < was : v > was); // over the last 5 s
    const long = this.longTrail[0];
    // closing on the band over 5 s and by 2+ bpm over 15 s (a trend, not one drop) is on its way, however
    // long since the band moved: heart rate still climbing to an interval's band (a "pick it up" now makes
    // the rider overcook it), or falling through a rest with no power to judge it by (resting() does, with)
    const onItsWay = zone === 'below' || (this.ceilingOnly && !Number.isFinite(this.watts));
    if (onItsWay && toward && this.longTrail.length >= 16 && (zone === 'above' ? long - v : v - long) >= this.opts.closingBpm) return true;
    if (this.bandAt === null || now - this.bandAt > this.opts.settleMs) return false;
    if (was === undefined) return true; // no reading yet (ride start): give it time
    return toward;
  }

  /**
   * Where a value sits against the band.
   * */
  zoneOf(v: number|null): 'below'|'in'|'above'|null {
    if (v === null || v === undefined || Number.isNaN(v)) return null;
    if (v < this.low) return 'below';
    if (v > this.high) return 'above';
    return 'in';
  }

  /** The top of the heart-rate band the rider set for a ride with no plan step, for heart-guard.ts; else null. */
  get asked() {
    return this.mode === 'hr' && !this.step ? this.high : null;
  }

  /**
   * Advance one tick.
   * @param now ms
   * @returns
   *   dir is set when the cue is a nudge: up = push harder, down = ease off
   */
  update(now: number, live: Live): {phase: string, zone: string|null, cue: string|null, dir: 'up'|'down'|null} {
    this.dir = null;
    const dt = ran(now, this.lastNow);
    this.lastNow = now;
    this.rpm = live.rpm ?? null;
    this.watts = live.watts ?? null;
    this.hr = live.hr ?? null;
    const wasEase = this.hot?.kind === 'ease';
    if (Number.isFinite(this.watts) && this.watts >= this.opts.stopWatts) this.powerLog.push({ t: now, w: this.watts });
    while (this.powerLog.length && this.powerLog[0].t <= now - STEADY_FROM_SEC * 1000) this.powerLog.shift();
    if (this.step || this.effort !== 'steady') this.effortNow = this.effort;
    else {
      this.effortNow = freeEffort(this.powerLog, { now, ftp: this.anchors?.power, was: this.effortNow, surgeAt: this.surgeAt });
      if (this.effortNow === 'hard') this.surgeAt = now;
    }
    this.hot = hotHeart({ hr: this.hr, anchors: this.anchors, effort: this.effortNow, watts: this.watts, step: this.step, was: this.hot, free: !this.step, asked: this.asked }); // held until clearly down (P-192)
    // near max on a steady effort has let go: no "push" back up to this band until the band changes (the
    // next step, or the rider moves it). Heart rate that reached near max at this band will again, and a
    // push 30 s later put it back near max within the minute, so the coach alternated "ease to 150" and
    // "push above 190" (P-192). Garmin's zone 5 is "unsustainable for long period of time" (sources.ts
    // hr-zones). The screen still shows the band, so a rider who feels good can go back up by it.
    const band = `${this.mode}:${this.low}-${this.high}`;
    if (wasEase && !this.hot) this.pushHeld = band;
    else if (this.pushHeld && this.pushHeld !== band) this.pushHeld = null;
    const cue = this.stepPhase(now, live) ?? null;
    const v = this.mode === 'hr' ? live.hr : live.watts;
    const zone = this.phase === 'stopped' ? null : this.zoneOf(v);
    if (v !== null && v !== undefined) {
      this.trail = [...this.trail, v].slice(-6); // this reading and ~5 s back
      this.longTrail = [...this.longTrail, v].slice(-16); // and 15 s back
    }
    // judged on the same readings the screen draws from (app.ts asks again after the step), so a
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
   * knocks the pedals round. The page calls resume() for a tap, or for ten
   * seconds of clear pedaling (auto-resume.ts).
   * @param now ms
   * @returns what to say, or null if already paused
   */
  pause(now: number): string|null {
    if (this.paused) return null;
    this.paused = true;
    this.phase = 'stopped';
    this.lowSince = null;
    this.outSince = null;
    this.corrected = false;
    this.lastCueAt = now;
    return 'Paused.';
  }

  /**
   * Back from a pause: ease in, as after a stop.
   * @param now ms
   * @param since the pause ended by itself: when the pedaling began (auto-resume.ts)
   * @returns what to say, or null if not paused
   */
  resume(now: number, since: number|null = null): string|null {
    if (!this.paused) return null;
    this.paused = false;
    this.phase = 'ramping';
    this.rampUntil = (since ?? now) + this.opts.rampMs;
    this.lowSince = null;
    this.outSince = null;
    this.lastCueAt = now;
    return since === null ? this.backOn() : 'You\u2019re pedaling. The ride is back on.';
  }

  /**
   * Back after a pause or a stop: where to go, the number the screen asks for. "Ease back in" over a screen saying "Push
   * +195 W" was two orders at once, and "ease" elsewhere means less power (critics, ADR 0094).
   * A heart near its limit, or a band it ran at that limit in, is never one to build back up to: the pause changes nothing about that.
   * @param watts ridden now: already there, there is nothing to build
   */
  backOn(watts: number|null = this.watts) {
    if (this.ceilingOnly || this.hot?.kind === 'ease' || this.pushHeld) return 'Back on. Keep it easy.';
    if (this.mode === 'power' && this.low > 0 && watts >= this.low) return 'Back on.';
    return this.mode === 'power' && this.low > 0 && Number.isFinite(watts) ? `Back on. Build to ${this.low} watts.` : 'Back on. Build up again.';
  }

  /** A held second that turns out to have been ridden (auto-resume.ts). */
  giveBack(s: {hr?: number|null, watts?: number|null}, dt: number) {
    const t = this.totals;
    t.stoppedMs = Math.max(0, t.stoppedMs - dt);
    t.activeMs += dt;
    const key = { in: 'inBandMs', below: 'belowMs', above: 'aboveMs' }[this.zoneOf(this.mode === 'hr' ? s.hr : s.watts)];
    if (key) t[key] += dt;
  }

  /** Stop/roll state machine. @returns a cue on a change */
  stepPhase(now: number, { watts, mph, speedSource }: Live): string|undefined {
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
        return this.backOn(watts);
      }
      return undefined;
    }
    if (watts !== null && watts < o.stopWatts && !coasting) {
      this.lowSince ??= now;
      if (now - this.lowSince >= o.stopAfterMs) {
        this.phase = 'stopped';
        this.totals.stops += 1;
        this.corrected = false;
        return 'Stopped. On hold until you pedal.';
      }
    } else this.lowSince = null;
    if (this.phase === 'ramping' && now >= this.rampUntil) this.phase = 'rolling';
    return undefined;
  }

  /**
   * How far a value sits outside the band, in whole units.
   * */
  gapOf(zone: 'below'|'above', v: number) {
    return Math.round(zone === 'below' ? this.low - v : v - this.high);
  }

  /**
   * Where the trail (this reading and ~5 s back) sits on average, with a
   * rest's ceiling rule: under a rest's band counts as in.
   * */
  trailZone(): 'below'|'in'|'above'|null {
    if (!this.trail.length) return null;
    const z = this.zoneOf(this.trail.reduce((a, b) => a + b, 0) / this.trail.length);
    return z === 'below' && this.ceilingOnly ? 'in' : z;
  }

  /** A nudge back toward the band, or a "back in" line. */
  correction(now, zone, v): string|null {
    if (zone === 'below' && this.ceilingOnly) zone = 'in'; // never "push" during a rest
    // never "push" (nor "back in your band") with heart rate near max on a steady effort: the spotlight's
    // ease-off line (spotlight.ts) and the status line say what to do (F-21, held-out ho-11)
    if (this.mode === 'power' && this.hot?.kind === 'ease' && zone !== 'above') {
      this.outSince = null;
      return null;
    }
    // ...nor once near max has let go, while the band is the one it ran near max at (update, P-192)
    if (zone === 'below' && this.pushHeld) {
      this.outSince = null;
      return null;
    }
    // resting right: heart rate over the ceiling is still coming down, nothing to fix, so the out-of-band
    // clock starts over (as for settling) and a blip of power later waits its own 30 s
    const resting = zone === 'above' && this.ceilingOnly && this.resting();
    if (this.phase !== 'rolling' || zone === null || this.settling || resting) {
      this.outSince = null;
      return null;
    }
    if (zone === 'in') {
      // in a rest, one second under the ceiling inside a run over it is noise, not a return: it
      // neither restarts the out-of-band clock nor says "back in" until the coach's own ~6 s trail
      // (the readings it keeps for settling) averages in band too (task live-07: a rest ridden
      // 7 W over with ordinary power noise dipped to 110 W every few seconds and was never told)
      if (this.ceilingOnly && this.trailZone() !== 'in') return null;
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
    const again = this.corrected && zone === this.cueZone; // told once, and the gap isn't closing
    this.corrected = true;
    this.gapAtCue = by;
    this.cueZone = zone;
    this.dir = zone === 'below' ? 'up' : 'down';
    const how = this.mode === 'power' ? cadenceTarget(v, this.rpm, this.low, this.high) : '';
    return `${correctionText(this.mode, zone, by, zone === 'below' ? this.low : this.high, again, this.drift)}${how ? ` ${how}` : ''}`;
  }

  /**
   * By heart rate in a rest: is the rider already at recovery power (under
   * 55% of FTP, Coggan level 1, as zones.ts POWER_ZONES)? Then a heart rate over the ceiling is the
   * last effort wearing off, not theirs to fix. False with no power reading
   * or no FTP.
   */
  resting() {
    const ftp = this.anchors?.power;
    // a share, as zones.ts reads levels (level 1 is under 0.55 of FTP), so 110 W on 200 W is level 2
    return this.mode === 'hr' && Number.isFinite(this.watts) && ftp > 0 && this.watts / ftp < this.opts.restShare;
  }

  /**
   * What the periodic status cue leads with when the rider is out of the band
   * (P-351: 4 of 4 held-out riders asked for it before the other numbers):
   * the correction's own words, "Ease under 180 watts.", once they have been
   * well out for a few seconds; just the side, "Power over your band.", for a
   * near miss or a single stroke. '' in the band, resting, near max or told in
   * the last minute already; the line then keeps its usual order.
   * */
  outLine(): string {
    if (this.phase !== 'rolling' || this.settling || this.hot?.kind === 'ease' || this.ceilingOnly) return '';
    if (this.zone !== 'above' && (this.zone !== 'below' || this.pushHeld)) return ''; // pushHeld only bars a push back up
    if (this.corrected && this.lastNow - this.lastCueAt < 60000) return '';
    const by = this.heldGap();
    if (by === null) return `${this.mode === 'hr' ? 'Heart rate' : 'Power'} ${this.zone === 'below' ? 'under' : 'over'} your band.`;
    return correctionText(this.mode, this.zone, by, this.zone === 'below' ? this.low : this.high, false, this.drift);
  }

  /**
   * How far out of the band the last ~6 s sit together, or null when that is a
   * near miss or too short to say. Not one reading: uneven pedaling jumps 25 W
   * stroke to stroke, and a fix for one stroke sent the replay's noisy rider
   * out of the band (52% in band fell to 46%; LESSONS 96).
   */
  heldGap() {
    if (this.trail.length < 5) return null;
    const by = this.gapOf(this.zone, this.trail.reduce((a, b) => a + b, 0) / this.trail.length);
    return by < this.opts.minGap[this.mode] ? null : by;
  }

  /**
   * The status cue played and led with a fix: count it as the correction it
   * was, so the coach doesn't say the same words again seconds later.
   * @param text the line that played
   */
  told(text: string) {
    const fix = this.outLine();
    const by = this.heldGap();
    if (!fix || by === null || !text.startsWith(fix)) return;
    this.corrected = true;
    this.gapAtCue = by;
    this.cueZone = this.zone;
    this.lastCueAt = this.lastNow;
  }

  /**
   * Short line for the periodic status cue. With the coached sensor lost it
   * says what to ride by (spotlight.ts fallbackTarget), and with heart rate
   * near max on a steady effort it says ease off, never "in your band"
   * (held-out ho-08, ho-11).
   * @param lost the fallback while the coached sensor is lost
   * @param o where: say which side of the band (false when outLine already led with it)
   * */
  statusLine(lost: {say: string}|null = null, { where: sayWhere = true }: {where?: boolean} = {}): string {
    if (this.phase === 'stopped') return 'On hold.';
    const what = this.mode === 'hr' ? 'Heart rate' : 'Power';
    if (lost?.say) return `No ${what.toLowerCase()} signal. ${lost.say}.`;
    if (this.hot?.kind === 'ease') {
      const to = this.hot.to?.say ?? 'ease off';
      return `Heart rate ${this.hot.hr}, still ${this.hot.over ? 'over' : 'near'} your max. ${to[0].toUpperCase()}${to.slice(1)}.`;
    }
    const mins = Math.round(this.totals.inBandMs / 60000);
    // under the band near max ran at: no push, the words the coached row shows (state-words.ts REBUILD, P-210)
    if (this.zone === 'below' && this.pushHeld) return [REBUILD.say, mins >= 1 ? `${mins} minute${mins === 1 ? '' : 's'} in band so far.` : ''].filter(Boolean).join(' ');
    // a nudge said in the last minute already covers where you are: don't say it twice
    const nudged = this.corrected && this.lastNow - this.lastCueAt < 60000 && this.zone !== 'in';
    // names what it judges: on a power ride "In your band" over a heart rate of 186 read as the heart rate (ho-11)
    const where = nudged || !sayWhere ? '' : ({ in: `${what} in your band`, below: `${what} under your band`, above: `${what} over your band` }[this.zone] ?? '');
    const time = mins >= 1 ? `${mins} minute${mins === 1 ? '' : 's'} in band so far.` : '';
    return [where && `${where}.`, time].filter(Boolean).join(' ');
  }
}

/**
 * How to close a push, in one act: the cadence to spin at, or the resistance to add (fix.ts). A cadence, not a change: "10 rpm
 * faster" goes stale like a watts gap does. Asked to ease, nothing: easing says how, and "Ease under 240 watts. Spin about 77
 * rpm, or ease resistance" was three numbers and a choice, with a "spin" that sounds like more (critics, ADR 0094).
 * @returns "Spin about 88 rpm." or "Add resistance."; '' when easing, on target or with no cadence reading
 */
export function cadenceTarget(watts: number|null, rpm: number|null, low: number, high: number): string {
  if (watts > high) return '';
  const h = fixHint(watts, rpm && Math.round(rpm), low, high); // whole rpm, so the change and the target are whole
  const m = /^(\d+) rpm faster/.exec(h);
  return m ? `Spin about ${Math.round(rpm) + Number(m[1])} rpm.` : h && `${h}.`;
}

/**
 * Words for a correction, said the way you'd say it: the band edge it
 * crossed, the same number the screen's target shows, which doesn't move
 * while the rider closes the gap (task live-08: "Ease 3 beats" against a
 * screen reading "2 bpm less"; task live-07: "Ease 15 watts" against
 * "▼ 5 W less").
 * @param by how far outside the band (kept for callers; the words don't say it)
 * @param edge the band edge crossed (low when below, high when above)
 * @param again a repeat on the same side: heart rate says what to do, a gear, not the same words
 * @param drift heart-rate drift the screen shows (percent); over the band with drift of 5% or
 *   more, the voice names the screen's cause and fix (drink, and ease a little), never "drop two gears" over
 *   a screen saying drink (F-38; zone-style.ts driftLine, DRIFT_ACT)
 * @returns e.g. "Ease under 110 watts." or "Heart rate over 160. Ease off."
 */
export function correctionText(mode: 'hr'|'power', zone: 'below'|'above', by: number, edge: number, again: boolean = false, drift: number|null = null): string {
  if (mode === 'hr') {
    if (zone === 'below') return `Heart rate under ${edge}. ${again ? 'Add a gear.' : 'Pick it up.'}`;
    if (Number.isFinite(drift) && drift >= DRIFT_ACT) return `Heart rate over ${edge}, up ${Math.round(drift)} percent at the same power. Drink, and ease off a little.`;
    return `Heart rate over ${edge}. ${again ? 'Drop a gear.' : 'Ease off.'}`;
  }
  return zone === 'below' ? `Push above ${edge} watts.` : `Ease under ${edge} watts.`;
}

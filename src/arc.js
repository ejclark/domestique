/**
 * The arc of a structured workout, as the voice tells it: which interval is
 * the last, how high heart rate got in an interval coached by beats, how fast
 * it came down in each rest, and one thing learned at the end. Pure helpers,
 * plus a small per-rest recovery watch; src/workout.js wires them in.
 *
 * Why (Dec 20 arc evals, tools/evals/arc.mjs): coached by heart rate, a
 * 5 x 3 min VO2 replay graded every interval in watts the rider wasn't shown,
 * promised "heart rate drops under N within 2 minutes" in every rest and
 * never said whether it did, and never said which interval was the last.
 * Recovery is compared only with the rider's own earlier rests in the same
 * workout, so no outside norm is claimed (CLAUDE.md: sourced facts).
 */
import { stepName } from './plan.js';

/**
 * The step's name for the heads-up: the final interval is called the last.
 * @param {{kind: string, rep?: number}} step @param {number} reps
 */
export function headsUpName(step, reps) {
  if (step.kind === 'work' && reps > 1 && step.rep === reps) return `Last interval, ${reps} of ${reps},`;
  return stepName(step, reps);
}

/**
 * An interval coached by heart rate, graded in beats: its peak against the
 * ceiling the screen showed, and whether there was room to build.
 * @param {number|null} peak highest heart rate in the interval @param {number} hi the ceiling said
 * @param {boolean} more another interval follows
 * @param {boolean} [again] the last interval also had room: say it short
 * @returns {string} a sentence with a leading space, or ''
 */
export function peakSaid(peak, hi, more, again = false) {
  if (!Number.isFinite(peak) || peak <= 0) return '';
  const room = hi - peak;
  // said once in full; after that a short form, so the same advice isn't heard word for word each rest
  if (room >= 6 && again) return ` Peaked at ${Math.round(peak)}, still under ${hi}.`;
  if (room >= 6) return ` That one peaked at ${Math.round(peak)} beats, ${Math.round(room)} under your ${hi} ceiling${more ? ': room to build in the next one' : ''}.`;
  return ` That one peaked at ${Math.round(peak)} beats, at the top of your band.`;
}

/** How long a rest has before the coach says heart rate is still up: the promised window. */
export const RECOVERY_WINDOW_MS = 120000;
/** A rest under this long is too short to judge heart rate coming down. */
export const MIN_REST_MS = 30000;
/** Differences under this between rests are noise, not faster or slower. */
export const SAME_SEC = 10;

/**
 * The line when heart rate first drops under the rest's ceiling, compared
 * with the first rest of this workout.
 * @param {number} sec seconds into the rest @param {number} hi ceiling
 * @param {{sec: number, after: number}|null} first the first rest's recovery
 */
export function downSaid(sec, hi, first) {
  let cmp = '';
  if (first) {
    const d = first.sec - sec;
    cmp = Math.abs(d) < SAME_SEC ? `, about as fast as after interval ${first.after}` : `, ${Math.abs(d)} seconds ${d > 0 ? 'faster' : 'slower'} than after interval ${first.after}`;
  }
  return `Heart rate down under ${hi} in ${sec} seconds${cmp}.`;
}

/** The line when the promised window passes with heart rate still over the ceiling. */
export const stillUpSaid = (hr, hi) => `Heart rate still ${Math.round(hr)} at 2 minutes, over ${hi}. Keep it easy.`;

/**
 * Watches heart rate come down in each rest (coached by heart rate) and
 * keeps each rest's recovery time for the closing line.
 */
export class RecoveryWatch {
  constructor() {
    /** @type {{sec: number, after: number}[]} recoveries, in order */
    this.done = [];
    this.rest = null;
  }

  /** A rest begins after interval `after`, with ceiling `hi`, lasting `ms`. */
  start(after, hi, ms) {
    this.rest = ms >= MIN_REST_MS ? { after, hi, ms: 0, said: false } : null;
  }

  /** Any other step begins. */
  stop() {
    this.rest = null;
  }

  /**
   * One second in the rest.
   * @param {number} dt ms since the last tick @param {number|null|undefined} hr
   * @returns {string|null} a line to say, once per rest
   */
  tick(dt, hr) {
    const r = this.rest;
    if (!r || r.said) return null;
    r.ms += dt;
    if (!Number.isFinite(hr)) return null;
    if (hr < r.hi) {
      r.said = true;
      if (r.ms < 10000) return null; // already easy as it began: nothing to report
      const sec = Math.round(r.ms / 1000);
      const line = downSaid(sec, r.hi, this.done[0] ?? null);
      this.done.push({ sec, after: r.after });
      return line;
    }
    if (r.ms >= RECOVERY_WINDOW_MS) {
      r.said = true;
      return stillUpSaid(hr, r.hi);
    }
    return null;
  }

  /** The fastest recovery, for the closing line, or null. */
  fastest() {
    return this.done.length ? this.done.reduce((a, b) => (b.sec < a.sec ? b : a)) : null;
  }
}

/**
 * One thing learned, for the workout's closing line: by power the average of
 * the intervals' averages; by heart rate the fastest recovery, else the peak.
 * @param {{mode: 'hr'|'power', checks: {watts: number}[], fastest?: {sec: number, after: number}|null, peak?: number|null}} s
 * @returns {string} a sentence with a leading space, or ''
 */
export function learnedSaid({ mode, checks, fastest = null, peak = null }) {
  if (mode === 'power' && checks.length) {
    const avg = Math.round(checks.reduce((a, c) => a + c.watts, 0) / checks.length);
    return ` Intervals averaged ${avg} watts.`;
  }
  if (mode === 'hr' && fastest) return ` Fastest recovery: ${fastest.sec} seconds, after interval ${fastest.after}.`;
  if (mode === 'hr' && Number.isFinite(peak) && peak > 0) return ` Heart rate peaked at ${Math.round(peak)} beats.`;
  return '';
}

/** An interval this long or longer gets a halfway line; a shorter one is over before a line would help. */
export const MID_MIN_MS = 120000;

/**
 * Halfway through a long interval: time left, and by heart rate where the
 * beats are against the last interval's peak, since heart rate lags and a
 * rider riding by feel wants to know it is still climbing (round 2 listeners).
 * @param {{mode: 'hr'|'power', leftMs: number, hr?: number|null, lastPeak?: number|null}} s
 */
export function halfwaySaid({ mode, leftMs, hr = null, lastPeak = null }) {
  const sec = Math.round(leftMs / 1000);
  const left = `Halfway, ${sec >= 120 ? `${Math.round(sec / 60)} minutes` : `${sec} seconds`} left.`;
  if (mode !== 'hr' || !Number.isFinite(hr) || hr <= 0) return left;
  const vs = Number.isFinite(lastPeak) && lastPeak > 0 ? `; the last one peaked at ${Math.round(lastPeak)}` : '';
  return `${left} Heart rate ${Math.round(hr)}${vs}.`;
}

/** The final minute of the final interval. */
export const LAST_MINUTE_SAID = 'Last minute of the last one.';

/**
 * Which in-interval line is due this second, if any: the last interval's
 * final minute wins over a halfway that falls at the same time.
 * @param {{ms: number, leftMs: number, last: boolean, saidHalf: boolean, saidLast: boolean}} s
 * @returns {'half'|'last'|null}
 */
export function midDue({ ms, leftMs, last, saidHalf, saidLast }) {
  if (ms < MID_MIN_MS) return null;
  if (last && !saidLast && leftMs <= 60000 && leftMs > 50000) return 'last';
  if (!saidHalf && leftMs <= ms / 2 && leftMs > ms / 2 - 10000 && !(last && leftMs <= 70000)) return 'half';
  return null;
}

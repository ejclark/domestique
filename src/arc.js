/**
 * The arc of a structured workout, as the voice tells it: which interval is
 * the last, whether an interval coached by beats is fading or had room, a heart
 * rate that stays up in a rest, and one thing learned at the end. Pure helpers,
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

/** An interval coached by heart rate that never came near its ceiling: this many beats under it is room for a harder one. */
export const ROOM_BPM = 6;

/**
 * Was there room to build? Said as the next interval starts ("A bit harder than the last one."), where it can be used, and not
 * in the rest before it (critics, ADR 0094). @param {number|null} peak highest heart rate in the interval @param {number} hi its ceiling
 */
export const roomLeft = (peak, hi) => Number.isFinite(peak) && peak > 0 && hi - peak >= ROOM_BPM;

/** How long a rest has before the coach says heart rate is still up: the promised window. */
export const RECOVERY_WINDOW_MS = 120000;
/** A rest under this long is too short to judge heart rate coming down. */
export const MIN_REST_MS = 30000;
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
      r.said = true; // coming down as it should: nothing to say, kept for the closing line
      if (r.ms >= 10000) this.done.push({ sec: Math.round(r.ms / 1000), after: r.after });
      return null;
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

/** Power this far under the interval's own start is a fade. */
export const FADE = 0.93;
/** Said once an interval, while there is still this much of it to save. */
export const FADE_LEFT_MS = 20000;
export const FADING_SAID = "You're fading. Push a little.";

/**
 * Coached by heart rate, is the rider fading? Heart rate answers too late to show it, and the coach said nothing to a rider who
 * lost 15 watts in the second half of every interval (critics, ADR 0094). Compared only with this interval's own first part.
 * @param {number[]} watts one a second since the interval began
 */
export function fading(watts) {
  if (watts.length < 60) return false;
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const own = avg(watts.slice(15, 45));
  const late = watts.slice(-20);
  return Math.min(...late) > own / 2 && avg(late) < FADE * own; // legs that stop are a stop, not a fade
}

/**
 * Halfway through a long interval: the time left, and nothing else.
 * @param {{leftMs: number}} s
 */
export function halfwaySaid({ leftMs }) {
  const sec = Math.round(leftMs / 1000);
  return `Halfway, ${sec >= 120 ? `${Math.round(sec / 60)} minutes` : `${sec} seconds`} left.`;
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

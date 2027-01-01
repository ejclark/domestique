/**
 * Ride difficulty that follows the rider. Each answer and each finished
 * interval nudges a single level (1.00 = the plan as written), and the
 * level lifts or lowers every interval still to come, not just the one
 * on screen. The level a plan ends at is kept for the next time it runs
 * (carried only in Lab, and said on screen when it is).
 *
 * Nudges, as shares of the targets:
 *   harder choice (add a minute, start now, push on)  +2%
 *   easier choice (rest now, rest longer)             -3%
 *   strong interval (average at the top of the range) +1%
 *   weak interval (average well under the range)      -2%
 * Easing is a bigger step than lifting: a plan that's too hard costs more
 * than one that's a little easy.
 *
 * Raises are small, earned and capped (heuristic review H4: one overcooked
 * first interval, the usual mistake, used to raise the plan with no ceiling):
 * - "Strong" is an average at the top of the range, 98% to 103% of its top
 *   (103% is where story.js stops calling an interval "just over" and calls
 *   it "over"); over that is over, and raises nothing.
 * - A raise is kept for the next ride only after repeated success: two or
 *   more strong intervals in the ride. One strong interval lifts the rest of
 *   this ride and no more. The ACSM position stand on progression (Med Sci
 *   Sports Exerc 2009;41(3):687-708) raises a load once the current one is
 *   beaten on two tries (the "2-for-2" rule), by 2% to 10%.
 * - At most +2% a ride (RIDE_RAISE_CAP): the low end of ACSM's 2-10% step,
 *   since one ride is a single progression, not several.
 * - At most +5% over the plan as written (TOTAL_CAP), carried or not: at
 *   +5% a band's top already leaves the Coggan level the plan was written
 *   for (VO2's 120% of FTP becomes 126%, past level 5; threshold's 105%
 *   becomes 110%, past level 4). Past that the honest change is FTP, not
 *   the plan.
 * Easing is never capped above the floor: a rider who needs less gets it.
 */

import { K } from './saved-keys.js';

export const NUDGE = { harder: 0.02, easier: -0.03, strong: 0.01, weak: -0.02 };
/** Most the level may rise within one ride (ACSM 2009: 2-10% steps, low end). */
export const RIDE_RAISE_CAP = 0.02;
/** Highest level over the plan as written: past it a band leaves its Coggan level. */
export const TOTAL_CAP = 1.05;
export const RANGE = [0.85, TOTAL_CAP];
/** "Strong" window, as shares of the band top: at the top, not over it (story.js: over 103% is "over"). */
export const STRONG = [0.98, 1.03];
const KEY = K.level;

export class Difficulty {
  /** @param {number} [level] */
  constructor(level = 1) {
    this.level = clamp(level);
    this.start = this.level;
    this.strong = 0; // strong intervals this ride: two earn a kept raise
  }

  /**
   * @param {'harder'|'easier'|'strong'|'weak'|null|undefined} kind
   * @returns {number} the change applied (0 at the edges, at a cap, or for null)
   */
  nudge(kind) {
    const before = this.level;
    if (kind && NUDGE[kind]) {
      let next = this.level + NUDGE[kind];
      // a raise stops at this ride's cap; easing is never held back by it
      if (NUDGE[kind] > 0) next = Math.min(next, Math.max(this.level, this.start + RIDE_RAISE_CAP));
      this.level = clamp(next);
    }
    return round(this.level - before);
  }

  /**
   * A finished interval's verdict (repVerdict): strong lifts, weak eases,
   * within the caps; strong ones are counted for what the next ride keeps.
   * @param {'strong'|'weak'|null|undefined} kind
   * @returns {number} the change applied
   */
  interval(kind) {
    if (kind === 'strong') this.strong += 1;
    return kind === 'strong' || kind === 'weak' ? this.nudge(kind) : 0;
  }

  /**
   * The level the next ride of this plan starts from: easing is always kept;
   * a raise only after two or more strong intervals (2-for-2), else the
   * level this ride started at.
   */
  kept() {
    return this.level <= this.start || this.strong >= 2 ? this.level : this.start;
  }

  /** "104%" */
  label() {
    return `${Math.round(this.level * 100)}%`;
  }

  /** Level kept for a plan, 1 when none. @param {Storage} storage @param {string} plan */
  static load(storage, plan) {
    const v = Number(storage.getItem(KEY + plan));
    return Number.isFinite(v) && v > 0 ? clamp(v) : 1;
  }

  /** @param {Storage} storage @param {string} plan */
  save(storage, plan) {
    try {
      storage.setItem(KEY + plan, String(this.kept()));
    } catch { /* storage full: ending the ride matters more */ }
  }
}

/**
 * How an interval went, from its average watts against its range.
 * @param {number|null} avg
 * @param {[number, number]} band watts
 * @returns {'strong'|'weak'|null}
 */
export function repVerdict(avg, [lo, hi]) {
  if (avg === null || !Number.isFinite(avg)) return null;
  // at the top, not over it: an interval over its band was over, and raises nothing (H4)
  if (avg >= hi * STRONG[0] && avg <= hi * STRONG[1]) return 'strong';
  if (avg < lo * 0.93) return 'weak';
  return null;
}

/**
 * Why an interval moved the plan, in its own numbers, so the rider can see
 * what made it strong or missed (task live-14). Screen: "averaged 249 W,
 * 9 W over its 212–240 W band". Voice: "it averaged 249 watts, 9 over the band".
 * @param {'strong'|'weak'|null} kind repVerdict's answer
 * @param {number} avg the interval's average watts
 * @param {[number, number]} band its watts band
 * @param {'screen'|'voice'} [say]
 * @returns {string} '' when the interval didn't move the plan
 */
export function reasonText(kind, avg, [lo, hi], say = 'screen') {
  if ((kind !== 'strong' && kind !== 'weak') || !Number.isFinite(avg)) return '';
  const a = Math.round(avg);
  const voice = say === 'voice';
  let where;
  if (kind === 'weak') where = voice ? `${lo - a} under the band` : `${lo - a} W under its ${lo}–${hi} W band`;
  else if (a > hi) where = voice ? `${a - hi} over the band` : `${a - hi} W over its ${lo}–${hi} W band`;
  else where = voice ? 'at the top of the band' : `at the top of its ${lo}–${hi} W band`;
  return voice ? `it averaged ${a} watts, ${where}` : `averaged ${a} W, ${where}`;
}

/** What the coach says when the level moved: "Bumping the rest of the ride up 3 percent." */
export function shiftText(delta) {
  const pct = Math.round(Math.abs(delta) * 100);
  if (!pct) return '';
  return delta > 0 ? `Bumping the rest of the ride up ${pct} percent. ` : `Easing the rest of the ride down ${pct} percent. `;
}

function clamp(v) {
  return round(Math.min(RANGE[1], Math.max(RANGE[0], v)));
}

function round(v) {
  return Math.round(v * 1000) / 1000;
}

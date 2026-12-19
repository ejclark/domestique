/**
 * Ride difficulty that follows the rider. Each answer and each finished
 * interval nudges a single level (1.00 = the plan as written), and the
 * level lifts or lowers every interval still to come, not just the one
 * on screen. The level a plan ends at is kept for the next time it runs.
 *
 * Nudges, as shares of the targets:
 *   harder choice (add a minute, start now, push on)  +2%
 *   easier choice (rest now, rest longer)             -3%
 *   strong interval (average at the top of the range) +1%
 *   weak interval (average well under the range)      -2%
 * Easing is a bigger step than lifting: a plan that's too hard costs more
 * than one that's a little easy.
 */

export const NUDGE = { harder: 0.02, easier: -0.03, strong: 0.01, weak: -0.02 };
export const RANGE = [0.85, 1.15];
const KEY = 'ride-coach:level:';

export class Difficulty {
  /** @param {number} [level] */
  constructor(level = 1) {
    this.level = clamp(level);
    this.start = this.level;
  }

  /**
   * @param {'harder'|'easier'|'strong'|'weak'|null|undefined} kind
   * @returns {number} the change applied (0 at the edges or for null)
   */
  nudge(kind) {
    const before = this.level;
    if (kind && NUDGE[kind]) this.level = clamp(this.level + NUDGE[kind]);
    return round(this.level - before);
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
    storage.setItem(KEY + plan, String(this.level));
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
  if (avg >= hi * 0.98) return 'strong';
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

/**
 * The voice director: every spoken line and chime goes through here, so the
 * coach talks like good car navigation. Events speak, chatter doesn't:
 *
 * - Each line has a kind with a priority and a quiet gap it needs:
 *     choice, step  (3)  always speak, may cut in on anything lower
 *     warn, nudge   (2)  need 8 s / 15 s since the last line
 *     info          (1)  status and band lines, need 40 s of quiet
 *   A lower line never cuts off a higher one still playing; it's dropped.
 * - The same line twice within 30 s is dropped.
 * - Small good news ("back in your band") is a chime, not words.
 *
 * Speech length is estimated from word count, so the director can tell
 * whether a line is still playing without waiting on browser events.
 */

export const KINDS = {
  choice: { p: 3, quiet: 0 },
  step: { p: 3, quiet: 0 },
  warn: { p: 2, quiet: 8000 },
  nudge: { p: 2, quiet: 15000 },
  info: { p: 1, quiet: 40000 },
  // a fact a step promised, like heart rate coming down in a rest (arc.js): after a short quiet, never over a
  // line, and it starts no quiet gap of its own, so a nudge or warning right after it still plays
  report: { p: 2, quiet: 8000 },
};

/** Lines the coach says that read better as a chime. */
export const AS_CHIME = [[/^Back in your band\.?$/, 'good']];

/** Rough playing time of a line at the voice's rate. @param {string} text */
export function speechMs(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return 600 + words * 360;
}

export class Director {
  /**
   * @param {{speak: (text: string) => void, chime: (kind: string) => void, now?: () => number}} out
   */
  constructor({ speak, chime, now = () => Date.now() }) {
    this.out = { speak, chime };
    this.now = now;
    this.until = 0; // estimated end of the line playing
    this.playing = 0; // its priority
    this.lastAt = -Infinity;
    this.recent = new Map();
  }

  /**
   * Speak a line if it earns the airtime.
   * @param {string} text
   * @param {keyof KINDS} [kind]
   * @returns {boolean} whether it was spoken (or chimed)
   */
  say(text, kind = 'info') {
    if (!text) return false;
    const now = this.now();
    for (const [re, tone] of AS_CHIME) if (re.test(text.trim())) return this.tone(tone);
    const rule = KINDS[kind] ?? KINDS.info;
    const busy = now < this.until;
    if (busy && rule.p <= this.playing && rule.p < 3) return false;
    if (!busy && now - this.lastAt < rule.quiet) return false;
    if (now - (this.recent.get(text) ?? -Infinity) < 30000) return false;
    this.recent.set(text, now);
    if (this.recent.size > 40) this.recent.delete(this.recent.keys().next().value);
    this.until = now + speechMs(text);
    this.playing = rule.p;
    // a report (halfway, heart rate coming down) yields: it never starts a quiet gap that holds back a correction
    if (kind !== 'report') this.lastAt = now;
    this.out.speak(text);
    return true;
  }

  /**
   * An answer to something the rider asked (talk-session.js): it plays only when nothing else is, at the lowest
   * priority, so any cue can cut in on it. It starts no quiet gap, so a correction right after it still comes, and
   * the same answer twice is fine because the rider asked twice.
   * @param {string} text @returns {boolean} false while another line plays; the caller tries again
   */
  answer(text) {
    const now = this.now();
    if (!text || now < this.until) return false;
    this.until = now + speechMs(text);
    this.playing = KINDS.info.p;
    this.out.speak(text);
    return true;
  }

  /** A chime: good, tick, go, warn, heads. @param {string} kind */
  tone(kind) {
    this.out.chime(kind);
    return true;
  }

  /** Has anything been said within ms? @param {number} ms */
  spokeWithin(ms) {
    return this.now() - this.lastAt < ms;
  }
}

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
 * - While the rider is talking nothing plays: a step waits for them to finish, the rest is dropped.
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
  // a fact a step promised, like heart rate coming down in a rest (arc.ts): after a short quiet, never over a
  // line, and it starts no quiet gap of its own, so a nudge or warning right after it still plays
  report: { p: 2, quiet: 8000 },
};
export type Kind = keyof typeof KINDS;

/** Lines the coach says that read better as a chime. */
export const AS_CHIME: [RegExp, string][] = [[/^Back in your band\.?$/, 'good']];

/** Rough playing time of a line at the voice's rate. */
export function speechMs(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return 600 + words * 360;
}

export class Director {
  declare out: any; declare yielding: any; declare muted: any; declare hushed: boolean; declare held: any; declare now: any;
  declare until: number; declare playing: number; declare lastAt: number; declare recent: Map<any, any>;
  declare line: any;
  /**
   * @param out
   *   hush: stop the line playing
   */
  constructor({ speak, chime, hush = () => {}, now = () => Date.now() }: {speak: (text: string) => void, chime: (kind: string) => void, hush?: () => void, now?: () => number}) {
    this.out = { speak, chime, hush };
    this.yielding = () => false; // is the rider talking? Set by talk-ui.ts; never true near max heart rate
    this.muted = () => false; // is this line kept off the speaker? (text|null, { urgent }) Set by talk-ui.ts (hush.ts)
    this.hushed = false; // the rider wants no voice (talk-ui.ts setHush, hush.ts)
    this.held = null; // a step or choice that came while they were: { text, kind, at }
    this.now = now;
    this.until = 0; // estimated end of the line playing
    this.playing = 0; // its priority
    this.lastAt = -Infinity;
    this.recent = new Map();
  }

  /**
   * Speak a line if it earns the airtime.
   * @param o urgent: now, even over the rider
   * @returns whether it was spoken (or chimed), or a step is kept until the rider has finished
   */
  say(text: string, kind: Kind = 'info', { urgent = false }: {urgent?: boolean} = {}): boolean {
    if (!text) return false;
    const now = this.now();
    for (const [re, tone] of AS_CHIME) if (re.test(text.trim())) return this.tone(tone);
    const rule = KINDS[kind] ?? KINDS.info;
    if (!urgent && this.yielding()) {
      if (rule.p < 3) return false; // a correction is worked out again a moment later
      this.held = { text, kind, at: now };
      return true;
    }
    const busy = now < this.until;
    if (busy && rule.p <= this.playing && rule.p < 3) return false;
    if (!busy && now - this.lastAt < rule.quiet) return false;
    if (now - (this.recent.get(text) ?? -Infinity) < 30000) return false;
    this.recent.set(text, now);
    if (busy) this.line.cut = true;
    if (this.recent.size > 40) this.recent.delete(this.recent.keys().next().value);
    this.until = now + speechMs(text);
    this.playing = rule.p;
    this.line = { text, kind };
    if (rule.p === 3) this.held = null; // a newer step replaces one still waiting
    // a report (halfway, heart rate coming down) yields: it never starts a quiet gap that holds back a correction
    if (kind !== 'report') this.lastAt = now;
    this.give(text, { urgent });
    return true;
  }

  /** Aloud, unless the rider has hushed the coach. Its turn and its gaps are the same either way, so nothing piles up. */
  give(text, o?) {
    if (!this.muted(text, o)) this.out.speak(text);
  }

  /**
   * An answer to something the rider asked (talk-session.ts): it plays only when nothing else is, at the lowest
   * priority, so any cue can cut in on it. It starts no quiet gap, so a correction right after it still comes, and
   * the same answer twice is fine because the rider asked twice.
   * @returns false while another line plays; the caller tries again
   */
  answer(text: string): boolean {
    const now = this.now();
    if (!text || now < this.until) return false;
    this.until = now + speechMs(text);
    this.playing = KINDS.info.p;
    this.line = { text, kind: 'info' };
    this.give(text);
    return true;
  }

  /**
   * The rider started talking: stop at once. A step or choice cut short is kept for when they finish.
   * @param playing is a line really playing? By estimate when not told
   * @returns the line that was cut, if one was playing
   */
  hush(playing: boolean = this.now() < this.until): string|null {
    if (!playing) return null;
    const now = this.now();
    if (this.playing === 3) this.held ??= { ...this.line, at: now };
    this.until = now;
    if (this.line) this.line.cut = true; // never heard to its end
    this.out.hush();
    return this.line?.text ?? null;
  }

  /**
   * The phone's voice gave up on a line that never started. Nothing is playing, so nobody waits for its end, and the rider's
   * words aren't taken for the coach's for as long as it would have lasted. */
  unheard(text: string) {
    if (!this.line || this.line.text !== text) return;
    this.line.cut = true;
    this.until = Math.min(this.until, this.now());
  }

  /** The phone's voice has finished this line: its turn is over now, not when the estimate says (it runs a second or two long). */
  ended(text: string) {
    if (this.line?.text === text) this.until = Math.min(this.until, this.now());
  }

  /** Hushed, or back again: whatever is playing or waiting ends here. */
  drop() {
    this.hush();
    this.out.hush(); // the voice can run past the estimate
    this.held = null;
  }

  /**
   * Say the line that waited, once the rider has finished. Called every moment or so.
   * @param fresh the line as it should be said by now
   */
  release(fresh: (held: {text: string, kind: string, ageMs: number}) => string|null = (h) => h.text) {
    const now = this.now();
    if (!this.held || this.yielding() || now < this.until) return;
    const h = this.held;
    this.held = null;
    const text = fresh({ ...h, ageMs: now - h.at });
    if (!text) return;
    this.recent.delete(text);
    this.say(text, h.kind);
  }

  /** A chime: good, tick, go, warn, heads. */
  tone(kind: string) {
    if (!this.muted(null)) this.out.chime(kind);
    return true;
  }

  /** Has anything been said within ms? */
  spokeWithin(ms: number) {
    return this.now() - this.lastAt < ms;
  }
}

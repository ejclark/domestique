/**
 * Open mic: keeps the browser's speech recogniser listening through a ride (ADR 0036). Browsers end a session after a
 * silence, so this starts it again: quickly after a normal end, ever more slowly when sessions keep dying, because
 * each start may beep in the headset. Android can also send one sentence several times as it grows, so a line is
 * passed on only once it has settled. A line that began or grew while the coach was speaking is marked, so the coach
 * never answers itself. Counts starts, so a ride log can show whether it kept dropping.
 * Everything it touches is handed in, so tests drive it by hand.
 */

/** A line is passed on when nothing longer has replaced it for this long. */
export const SETTLE_MS = 600;
/** Wait before listening again after a normal end, and the most it backs off to. */
const AGAIN_MS = 300;
const MAX_WAIT_MS = 30000;
/** A session shorter than this, with nothing heard, counts as failing. */
const SHORT_MS = 2000;
/** Backed off this far (three failures in a row), sessions that end with no reason count as no microphone. */
const DYING_MS = 2400;
/** The same words again within this long are Android's duplicate, not a second question. */
const REPEAT_MS = 2500;

/** What each recogniser error means here; others are ordinary ends ("no-speech", "aborted"). */
const FATAL = { 'not-allowed': 'blocked', 'service-not-allowed': 'blocked', 'language-not-supported': 'unsupported' };
const TROUBLE = { 'audio-capture': 'no-mic', network: 'offline' };

export class Listener {
  /**
   * @param {{Recognition: Function|null, onHeard: (text: string, confidence: number, overCoach: boolean) => void,
   *   coachTalking?: () => boolean, onWords?: (text: string, overCoach: boolean) => void,
   *   onState: (s: 'listening'|'blocked'|'no-mic'|'offline'|'unsupported'|'off') => void,
   *   now?: () => number, setTimer?: Function, clearTimer?: Function, lang?: string}} o onWords: every scrap as it
   *   comes in, finished or not, so the coach can stop talking at the rider's first words
   */
  constructor({ Recognition, onHeard, onState, coachTalking = () => false, onWords = () => {}, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (h) => clearTimeout(h), lang = 'en-US' }) {
    Object.assign(this, { Recognition, onHeard, onState, coachTalking, onWords, now, setTimer, clearTimer, lang });
    this.on = false;
    this.starts = 0;
    this.wait = AGAIN_MS;
    this.held = null; // { text, confidence }: the line still settling
    this.partial = null; // words not finished yet: a session can end without finishing them
    this.over = false; // the coach was speaking during this line
    this.last = { text: '', at: -Infinity };
    this.wordsAt = -Infinity; // the last time any words came in, finished or not
  }

  start() {
    if (!this.Recognition) return this.onState('unsupported');
    if (this.on) return;
    this.on = true;
    this.wait = AGAIN_MS;
    this.begin();
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    this.clearTimer(this.retry);
    this.clearTimer(this.settle);
    this.held = this.partial = null;
    this.over = false;
    this.rec?.abort();
    this.onState('off');
  }

  /** One recogniser session. */
  begin() {
    if (!this.on) return;
    const rec = new this.Recognition();
    this.rec = rec;
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true; // partial words show when a line began, which tells the coach's voice from the rider's
    rec.maxAlternatives = 1;
    const at = this.now();
    let heard = false;
    let trouble = null;
    let ended = false;
    const mine = () => this.on && this.rec === rec && !ended;
    rec.onstart = () => mine() && this.onState('listening');
    rec.onresult = (e) => {
      if (!mine()) return;
      this.wordsAt = this.now();
      if (this.coachTalking()) this.over = true;
      const open = []; // still growing
      const all = [];
      for (let i = e.resultIndex ?? 0; i < e.results.length; i++) {
        const r = e.results[i];
        const words = r[0]?.transcript?.trim();
        if (!words) continue;
        all.push(words);
        if (!r.isFinal) {
          open.push(words);
          continue;
        }
        heard = true;
        this.hold(words, r[0].confidence);
      }
      this.partial = open.join(' ') || null;
      if (all.length) this.onWords(all.join(' '), this.over);
    };
    rec.onerror = (e) => {
      if (!mine()) return;
      const fatal = FATAL[e?.error];
      trouble = fatal ?? TROUBLE[e?.error] ?? null;
      if (trouble) this.onState(trouble);
      if (fatal) this.on = false;
    };
    rec.onend = () => {
      if (!mine()) return;
      ended = true; // some phones send the end twice
      this.unfinished();
      const failing = trouble || (!heard && this.now() - at < SHORT_MS);
      this.wait = failing ? Math.min(MAX_WAIT_MS, this.wait * 2) : AGAIN_MS;
      if (failing && !trouble && this.wait >= DYING_MS) this.onState('no-mic'); // cut off each time with no reason given
      this.retry = this.setTimer(() => this.begin(), this.wait);
    };
    this.starts += 1;
    try {
      rec.start();
    } catch {
      rec.onend(); // already started or refused outright: treat as a failed session
    }
  }

  /** Words the phone never marked as finished are still the rider's words. */
  unfinished() {
    const { partial } = this;
    this.partial = null;
    if (partial) this.hold(partial, 0);
  }

  /** Pass on whatever is still settling, now: before the microphone closes on a note. */
  flush() {
    this.unfinished();
    this.pass();
  }

  /** Hold a line until it stops growing, then pass it on once. */
  hold(text, confidence) {
    const h = this.held;
    if (h && !text.toLowerCase().startsWith(h.text.toLowerCase())) this.pass(); // a new line: the old one was whole
    this.held = { text, confidence };
    this.clearTimer(this.settle);
    this.settle = this.setTimer(() => this.pass(), SETTLE_MS);
  }

  pass() {
    this.clearTimer(this.settle);
    const h = this.held;
    this.held = null;
    if (!h) return;
    const over = this.over;
    this.over = false;
    const t = this.now();
    if (h.text === this.last.text && t - this.last.at < REPEAT_MS) return;
    this.last = { text: h.text, at: t };
    this.onHeard(h.text, h.confidence, over);
  }
}

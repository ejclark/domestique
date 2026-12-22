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
/**
 * A line the phone is sure of is whole, and it already waited for silence before it said so. Android marks the growing
 * copies of a sentence finished too, but gives them a confidence of 0; a phone seen to grow a sure line waits the full time.
 */
export const SURE_MS = 200;
/** A session that ends by itself is followed at once by the next, so few words fall in between; one that fails waits, at first twice this, and at most: */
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
   * @param {{Recognition: Function|null, onHeard: (text: string, confidence: number, overCoach: boolean, when: {grew: number, final: number|null, passed: number}) => void,
   *   coachTalking?: () => boolean, onWords?: (text: string, overCoach: boolean) => void,
   *   onState: (s: 'listening'|'blocked'|'no-mic'|'offline'|'unsupported'|'off') => void,
   *   now?: () => number, setTimer?: Function, clearTimer?: Function, lang?: string}} o onWords: every scrap as it
   *   comes in, finished or not, so the coach can stop talking at the rider's first words; when: the last new word, the
   *   phone's word that the line is finished (null: it never said), and now, for the report; onSame: a line came in again
   *   and was dropped, so nothing more is on its way
   */
  constructor({ Recognition, onHeard, onState, coachTalking = () => false, onWords = () => {}, onSame = () => {}, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (h) => clearTimeout(h), lang = 'en-US' }) {
    Object.assign(this, { Recognition, onHeard, onState, coachTalking, onWords, onSame, now, setTimer, clearTimer, lang });
    this.on = false;
    this.starts = 0;
    this.wait = 0;
    this.gaps = { n: 0, ms: 0 }; // between one session's end and the next one listening: what is said then is lost
    this.grows = false; // this phone made a longer copy of a line it was sure of
    this.grew = { text: '', at: -Infinity }; // the line so far, and its last new word
    this.held = null; // { text, confidence, final }: the line still settling
    this.partial = null; // words not finished yet: a session can end without finishing them
    this.over = false; // the coach was speaking during this line
    this.last = { text: '', at: -Infinity };
    this.wordsAt = -Infinity; // the last time any words came in, finished or not
  }

  start() {
    if (!this.Recognition) return this.onState('unsupported');
    if (this.on) return;
    this.on = true;
    this.wait = 0;
    this.endedAt = null;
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
    rec.onstart = () => {
      if (!mine()) return;
      if (this.endedAt !== null) this.gaps = { n: this.gaps.n + 1, ms: this.gaps.ms + this.now() - this.endedAt };
      this.endedAt = null;
      this.onState('listening');
    };
    rec.onresult = (e) => {
      if (!mine()) return;
      if (this.again(e)) return void this.onSame();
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
        this.grown(words);
        this.hold(words, r[0].confidence, this.now());
      }
      this.partial = open.join(' ') || null;
      if (this.partial) this.grown(this.partial);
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
      this.endedAt ??= this.now();
      this.unfinished();
      const failing = trouble || (!heard && this.now() - at < SHORT_MS);
      this.wait = failing ? Math.min(MAX_WAIT_MS, Math.max(this.wait, AGAIN_MS) * 2) : 0;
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

  /** Nothing in this but the line just passed on, once more: Android's duplicate, not the rider going on. */
  again(e) {
    const all = [...e.results].slice(e.resultIndex ?? 0);
    return !this.held && this.now() - this.last.at < REPEAT_MS && all.length > 0 && all.every((r) => r.isFinal && r[0]?.transcript?.trim() === this.last.text);
  }

  /** The line as it stands: when did it last get a new word? @param {string} text */
  grown(text) {
    if (text.toLowerCase() !== this.grew.text) this.grew = { text: text.toLowerCase(), at: this.now() };
  }

  /** Words the phone never marked as finished are still the rider's words. */
  unfinished() {
    const { partial } = this;
    this.partial = null;
    if (partial) this.hold(partial, 0, null);
  }

  /** Pass on whatever is still settling, now: before the microphone closes on a note. */
  flush() {
    this.unfinished();
    this.pass();
  }

  /** Hold a line until it stops growing, then pass it on once. */
  hold(text, confidence, final) {
    const h = this.held;
    const { last } = this;
    if (last.sure && text.length > last.text.length && this.now() - last.at < REPEAT_MS && text.toLowerCase().startsWith(`${last.text.toLowerCase()} `)) this.grows = true;
    if (h && !text.toLowerCase().startsWith(h.text.toLowerCase())) this.pass(); // a new line: the old one was whole
    const sure = confidence > 0 && !this.grows;
    this.held = { text, confidence, final, sure };
    this.clearTimer(this.settle);
    this.settle = this.setTimer(() => this.pass(), sure ? SURE_MS : SETTLE_MS);
  }

  pass() {
    this.clearTimer(this.settle);
    const h = this.held;
    this.held = null;
    if (!h) return;
    const over = this.over;
    this.over = false;
    const t = this.now();
    if (h.text === this.last.text && t - this.last.at < REPEAT_MS) return void this.onSame();
    this.last = { text: h.text, at: t, sure: h.sure };
    this.onHeard(h.text, h.confidence, over, { grew: Math.min(this.grew.at, h.final ?? t), final: h.final, passed: t });
  }
}

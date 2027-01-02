/**
 * Open mic: keeps the browser's speech recogniser listening through a ride (ADR 0036). Browsers end a session after a
 * silence, so this starts it again: quickly after a normal end, ever more slowly when sessions keep dying, because
 * each start may beep in the headset. Android can also send one sentence several times as it grows, so a line is
 * passed on only once it has settled. A line that began or grew while the coach was speaking is marked, so the coach
 * never answers itself. Counts starts, so a ride log can show whether it kept dropping.
 * Everything it touches is handed in, so tests drive it by hand.
 */
import { follows } from './two-voices.ts';

/** A line is passed on when nothing longer has replaced it for this long. */
export const SETTLE_MS = 600;
/**
 * A line the phone is sure of is whole, and it already waited for silence before it said so. Android marks the growing
 * copies of a sentence finished too, but gives them a confidence of 0; a phone seen to grow a sure line waits the full time.
 */
export const SURE_MS = 200;
/**
 * Words that have stopped growing are taken as said after this long, though the phone keeps the line open: with music or a
 * class on it can wait many seconds for a silence that doesn't come (ADR 0036). What it adds later is the rider going on.
 */
export const STILL_MS = 1200;
/** Going back over a line, the phone changes a word here and there ("how is", "how's"); less alike than this it is another line. */
const ALIKE = 0.5;
/** A word without its marks, as two versions of a line are compared. */
const plain = (w: string) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
/**
 * A line the browser keeps open falls behind: on a laptop, talking on, the words came one every two seconds, half a minute late, and at full speed again
 * with the next line (Dec 30, 31: two workouts, 133,000 pictures drawn on time, a tenth of a millisecond of our own work a word). Whose fault it is nobody
 * outside the browser can see, so no line gets that old: at the first breath after LONG_MS it is closed and the next one opened. Our own numbers.
 */
export const LONG_MS = 8000;
/** In a line that old, words that have stood still this long are a breath, ms. */
const BREATH_MS = 700;
/** Asked to close, the browser has this long to let go of the microphone; then it is cut off. */
const CLOSE_MS = 1200;
/**
 * The browser let go of the microphone and the session hasn't ended: on a good connection the end comes within a tenth of a second, on a slow one only when
 * all it still had is written, half a minute and more, and until then nobody listens (real Chrome, Dec 31). So the next one listens, and the old one writes on.
 */
const HANDOVER_MS = 500;
/** An old one that still hasn't ended by now is cut off, ms. */
const OLD_MS = 60000;
/**
 * One that wrote, is closed, and still hasn't ended after BEHIND_MS is behind: 841 sessions on good connections ended within 0.16 s, 113 on slow ones took 0.3 to 23 s
 * (real Chrome, Dec 31). It says so while words still come out of it, never on a guess: one that has written nothing for STUCK_MS may have nothing more to say.
 */
export const BEHIND_MS = 700;
const STUCK_MS = 6000;
/**
 * Words handed over one or two at a time, each after the last had stood still for STILL_MS, this close together: the browser is behind (in the workout of
 * Dec 31 eight words came at once the moment such a line was finished). The second such scrap closes the line, however young it is. Our own numbers.
 */
const SCRAP_WORDS = 2;
const SCRAP_MS = 3500;
/**
 * Listening, and not a sound, a word or an end from it for this long: Chrome itself closes a quiet session after fourteen seconds, so this one is dead without
 * saying so. It is replaced: that costs a third of a second of listening, and no sound.
 */
export const DEAD_MS = 25000;
/**
 * It says that somebody is speaking, and no word of it comes for this long: the browser's service took the call and never answers (real Chrome, Dec 31: once in 510
 * sessions, five lines lost). Of the others 99 in 100 wrote their first word within 0.9 s, the slowest in 4.7. The next one listens, and this one may still write.
 * Breath, grunts and music sound like speech too, and have no word to write: twice as long after each one in a row, up to MUTE_MOST_MS, until a word comes.
 * That is before DEAD_MS, whose way is to cut it off: a word said in that moment would be lost, and here the old one still writes it.
 */
export const MUTE_MS = 5000;
const MUTE_MOST_MS = 20000;
/**
 * It wrote, and no word more for this long: the next remark gets a connection of its own. In a quiet room Chrome sees to that itself after fourteen seconds. Breath,
 * grunts and iron keep the old one open, and of the first words after such a pause it lost 6 in 21, a fresh one none in 17 (real Chrome, Dec 31, a whole workout with such noise).
 */
export const RESTED_MS = 8000;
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
  declare tends: any; declare Recognition: any; declare onHeard: any; declare onState: any; declare coachTalking: any;
  declare onWords: any; declare onSame: any; declare urgent: any; declare ends: (text: string) => number|null; declare soon: any;
  declare now: any; declare setTimer: any; declare clearTimer: any; declare lang: any; declare on: boolean;
  declare starts: number; declare wait: number; declare mutes: number; declare renewed: any; declare scraps: any;
  declare good: boolean; declare gaps: any; declare grows: boolean; declare grew: any; declare taken: any;
  declare takenEnds: any; declare whole: string; declare ears: any; declare held: any; declare partial: any;
  declare over: boolean; declare last: any; declare olds: Set<any>; declare wordsAt: number; declare endedAt: any;
  declare rec: any; declare dead: any; declare close: any; declare closing: any; declare muted: any; declare lineAge: any;
  declare still: any; declare retry: any; declare settle: any;
  /**
   * @param o tends: close a line that gets old, and a session that says nothing (a computer: a phone closes its own, and may beep at each new one); onWords: every scrap as it
   *   comes in, finished or not, so the coach can stop talking at the rider's first words; when: the last new word, the
   *   phone's word that the line is finished (null: it never said), and now, for the report; openMs: how long the line was open; early: taken before the phone finished it; onSame: a line came in again
   *   and was dropped, so nothing more is on its way; urgent: does this
   *   say that the rider is unwell?; ends: how long these words have to stand still, ms, to be all of it, where that is less than for any other line; soon: may this be passed on before the phone has finished it? (not a class that talks on and on: each costs a call)
   */
  constructor({ Recognition, onHeard, onState, coachTalking = () => false, onWords = () => {}, onSame = () => {}, urgent = () => false, ends = () => null, soon = () => true, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (h) => clearTimeout(h), lang = 'en-US', tends = false }: {Recognition: Function|null, onHeard: (text: string, confidence: number, overCoach: boolean, when: {grew: number, final: number|null, passed: number, openMs: number, early: boolean}) => void,   coachTalking?: () => boolean, onWords?: (text: string, overCoach: boolean) => void,   onState: (s: 'listening'|'blocked'|'no-mic'|'offline'|'unsupported'|'off') => void,   now?: () => number, setTimer?: Function, clearTimer?: Function, lang?: string, tends?: boolean; onSame?: (...a: any[]) => any; urgent?: (...a: any[]) => any; ends?: (text: string) => number|null; soon?: (...a: any[]) => any }) {
    Object.assign(this, { tends, Recognition, onHeard, onState, coachTalking, onWords, onSame, urgent, ends, soon, now, setTimer, clearTimer, lang });
    this.on = false;
    this.starts = 0;
    this.wait = 0;
    this.mutes = 0; // sessions in a row that heard speech and wrote nothing
    this.renewed = { long: 0, slow: 0, dead: 0, mute: 0, rested: 0 }; // sessions we closed ourselves since the last line, and why, for the report
    this.scraps = { n: 0, at: -Infinity }; // one or two words at a time, how many in a row
    this.good = false; // it has listened before: a "not allowed" now is no answer to the browser's question
    this.gaps = { n: 0, ms: 0 }; // between one session's end and the next one listening: what is said then is lost
    this.grows = false; // this phone made a longer copy of a line it was sure of
    this.grew = { text: '', n: 0, at: -Infinity, first: null, changed: -Infinity }; // the line so far, its last new word, its first, and when a letter of it last changed
    this.taken = null; // words of the line still open that have been passed on already
    this.takenEnds = null; // from then on what comes is another line
    this.whole = ''; // the same, as it was heard
    this.ears = { sound: 0, speech: 0 }; // times the phone said it heard a sound, and a voice: tells a quiet rider from a deaf microphone
    this.held = null; // { text, confidence, final }: the line still settling
    this.partial = null; // words not finished yet: a session can end without finishing them
    this.over = false; // the coach was speaking during this line
    this.last = { text: '', at: -Infinity };
    this.olds = new Set(); // sessions whose microphone is closed and that are still writing down what they heard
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
    this.clearTimer(this.still);
    this.clearTimer(this.closing);
    this.clearTimer(this.dead);
    this.held = this.partial = this.taken = null;
    this.over = false;
    this.olds.forEach((o) => o.drop());
    this.rec?.abort();
    this.onState('off');
  }

  /** Listen anew: this session may be dead without saying so. What it still held is passed on. */
  anew() {
    if (!this.on || !this.rec) return;
    this.renewed.dead += 1;
    const { rec } = this;
    rec.abort?.();
    rec.onend?.(); // some end only when asked twice; an ended one takes no notice
  }

  /** One recogniser session. */
  begin() {
    if (!this.on) return;
    const rec = new this.Recognition();
    this.rec = rec;
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true; // partial words show when a line began, which tells the coach's voice from the rider's
    rec.maxAlternatives = 2;
    const at = this.now();
    let heard = false;
    let trouble = null;
    let ended = false;
    let from = null; // the first word of the line that is open
    let asked = false; // we asked it to close
    let wrote = false; // a word came from it
    let old = null; // what is known of its last line, once another one listens
    const alive = () => {
      if (!this.tends) return;
      this.clearTimer(this.dead);
      this.dead = this.setTimer(() => { if (!mine()) return; this.renewed.dead += 1; rec.abort?.(); rec.onend(); }, DEAD_MS);
    };
    /** Close the line: what is still in it comes first, and then the next session begins. */
    this.close = () => {
      const slow = this.scraps.n > 1;
      if (!this.tends || !mine() || from === null || (this.now() - from < LONG_MS && !slow) || !rec.stop) return;
      letGo(slow ? 'slow' : 'long');
    };
    /** It closes, and the next one listens as soon as it has let go of the microphone. */
    const letGo = (why) => {
      from = null;
      this.scraps.n = 0;
      this.renewed[why] += 1;
      this.clearTimer(this.closing);
      this.closing = this.setTimer(() => { if (mine()) { rec.abort?.(); rec.onend(); } }, CLOSE_MS);
      asked = true;
      rec.stop();
    };
    /** Something sounds like speech, or did, and no word of it comes, or none any more. */
    const mute = () => {
      if (!this.tends || !rec.stop || asked) return;
      this.clearTimer(this.muted);
      this.muted = this.setTimer(() => {
        if (!mine() || asked) return;
        if (!wrote) this.mutes += 1;
        letGo(wrote ? 'rested' : 'mute');
      }, wrote ? RESTED_MS : Math.min(MUTE_MOST_MS, MUTE_MS * 2 ** this.mutes));
    };
    /** The next session listens; this one only finishes writing. */
    const handOver = () => {
      if (!mine()) return;
      this.clearTimer(this.closing);
      this.clearTimer(this.dead);
      this.clearTimer(this.still);
      old = { taken: this.taken, partial: this.partial, since: this.now(), wroteAt: wrote ? this.now() : -Infinity, drop: () => { this.clearTimer(old.cut); this.olds.delete(old); rec.onresult = rec.onend = null; rec.abort?.(); } };
      old.cut = this.setTimer(() => { this.lateEnd(old); old.drop(); }, OLD_MS);
      this.olds.add(old);
      this.taken = this.takenEnds = this.partial = null;
      this.whole = '';
      this.endedAt ??= this.now();
      this.wait = 0;
      this.begin();
    };
    this.lineAge = () => (from === null ? 0 : this.now() - from);
    const mine = () => this.on && this.rec === rec && !ended;
    rec.onstart = () => {
      if (!mine()) return;
      if (this.endedAt !== null) this.gaps = { n: this.gaps.n + 1, ms: this.gaps.ms + this.now() - this.endedAt };
      this.endedAt = null;
      this.good = true;
      alive();
      this.onState('listening');
    };
    const shut = () => { // the microphone is closed
      if (!this.tends || !mine()) return;
      if (asked) return handOver();
      this.clearTimer(this.closing);
      this.closing = this.setTimer(handOver, HANDOVER_MS);
    };
    if (rec.addEventListener) rec.addEventListener('audioend', shut); // tools/mic listens in on real Chrome this way
    else rec.onaudioend = shut;
    rec.onresult = (e) => {
      if (old) return old.wroteAt = this.now(), this.late(old, e);
      if (!mine()) return;
      wrote = true;
      this.mutes = 0;
      alive();
      mute();
      from = [...e.results].at(-1)?.isFinal ? null : from ?? this.now();
      if (this.again(e)) {
        heard = true; // dropped as a repeat, and still proof that the microphone works
        this.taken = null;
        return void this.onSame();
      }
      this.wordsAt = this.now();
      if (this.takenEnds && this.now() > this.takenEnds) this.taken = this.takenEnds = null;
      const open = []; // still growing
      const all = [];
      for (let i = e.resultIndex ?? 0; i < e.results.length; i++) {
        const r = e.results[i];
        const raw = r[0]?.transcript?.trim();
        if (!raw) continue;
        if (!r.isFinal) {
          open.push(raw);
          continue;
        }
        heard = true;
        if (this.taken && !(r[0].confidence > 0)) this.takenEnds = this.now() + REPEAT_MS; // it may still grow, but not for long
        const words = this.beyond(raw, r[0].confidence > 0);
        if (!words) continue;
        all.push(words);
        this.grown(words);
        this.hold(words, r[0].confidence, this.now());
      }
      this.partial = this.beyond(open.join(' ')) || null;
      if (this.partial) all.push(this.partial);
      if (this.partial && this.grown(this.partial)) {
        this.clearTimer(this.still);
        this.still = this.setTimer(() => { this.early(); this.close(); }, Math.min(this.ends(this.partial) ?? STILL_MS, this.tends && this.lineAge() > LONG_MS ? BREATH_MS : STILL_MS));
      }
      if (!all.length) return void this.onSame(); // only what was passed on already
      if (this.coachTalking()) this.over = true;
      this.onWords(all.join(' '), this.over);
    };
    rec.onsoundstart = () => { if (mine()) { this.ears.sound += 1; alive(); } };
    rec.onspeechstart = () => { if (mine()) { this.ears.speech += 1; alive(); mute(); } };
    rec.onerror = (e) => {
      if (!mine()) return;
      const fatal = FATAL[e?.error];
      trouble = fatal ?? TROUBLE[e?.error] ?? null;
      if (trouble) this.onState(trouble);
      if (fatal && !(this.tends && this.good && fatal === 'blocked')) this.on = false; // it has listened: another page or a call took the microphone, and may give it back
    };
    rec.onend = () => {
      if (old) return this.lateEnd(old), old.drop();
      if (!mine()) return;
      this.clearTimer(this.closing);
      this.clearTimer(this.dead);
      ended = true; // some phones send the end twice
      this.endedAt ??= this.now();
      this.unfinished();
      this.taken = null;
      this.whole = '';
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

  /** Is it still writing down what he said a while ago? What he says now is heard all the same, and comes after. */
  get behind() {
    const t = this.now();
    return [...this.olds].some((o) => t - o.since >= BEHIND_MS && t - o.wroteAt < STUCK_MS);
  }

  /** What an old session still had to write: said before what the new one hears, passed on as soon as each line of it is whole. */
  late(old, e) {
    const { taken, takenEnds } = this;
    this.taken = old.taken;
    let open = '';
    for (const r of [...e.results].slice(e.resultIndex ?? 0)) {
      const raw = r[0]?.transcript?.trim();
      const words = raw && this.beyond(raw, r.isFinal);
      if (r.isFinal) this.tellLate(words, r[0]?.confidence ?? 0), this.taken = null;
      else open = [open, words].filter(Boolean).join(' ');
    }
    Object.assign(old, { taken: this.taken, partial: open || null });
    Object.assign(this, { taken, takenEnds });
  }

  /** It has ended, or is cut off: words it never finished are still theirs. */
  lateEnd(old) {
    if (this.on) this.tellLate(old.partial, 0);
    old.partial = null;
  }

  tellLate(text, confidence) {
    const t = this.now();
    if (text) this.onHeard(text, confidence, false, { grew: t, final: t, passed: t, openMs: 0, early: false, late: true });
  }

  /** Nothing in this but the line just passed on, once more: Android's duplicate, not the rider going on. */
  again(e) {
    const all = [...e.results].slice(e.resultIndex ?? 0);
    return !this.held && this.now() - this.last.at < REPEAT_MS && all.length > 0 && all.every((r) => r.isFinal && [this.last.text, this.last.whole].includes(r[0]?.transcript?.trim()));
  }

  /**
   * What is new in a line some of which was passed on before the phone had finished it. A line that says the rider is unwell is
   * always whole: "I feel", a gasp, "faint" is no half to lose. @param done the phone is sure of it and has finished
   */
  beyond(text: string, done: boolean = false) {
    const { taken } = this;
    if (!taken || !text) return text;
    const words = text.split(/\s+/);
    const at = follows(words.map(plain), taken);
    const last = at.findLastIndex((j) => j >= 0);
    const alike = at.filter((j) => j >= 0).length >= Math.min(taken.length, words.length) * ALIKE;
    if (!alike || (this.urgent(text) && !this.urgent(taken.join(' ')))) {
      this.taken = null;
      return text;
    }
    const rest = taken.length - 1 - at[last]; // of what was passed on: said otherwise in this line, or in one still to be finished
    if (done) this.taken = rest > 1 && words.length < taken.length - 1 ? taken.slice(at[last] + 1) : null;
    return words.slice(last + 1 + rest).join(' ');
  }

  /** The words have stopped growing and the phone hasn't said so: pass them on now. */
  early() {
    const { partial } = this;
    if (!this.on || !partial || !this.soon(partial)) return;
    this.partial = null;
    const t = this.now(), scrap = partial.split(/\s+/).length <= SCRAP_WORDS && (this.ends(partial) ?? STILL_MS) >= STILL_MS;
    this.scraps = { n: !scrap ? 0 : t - this.scraps.at < SCRAP_MS ? this.scraps.n + 1 : 1, at: t };
    this.hold(partial, 0, null);
    this.held.early = true;
    this.taken = [...(this.taken ?? []), ...partial.split(/\s+/).map(plain)];
    this.whole = [this.whole, partial].filter(Boolean).join(' ');
    this.pass();
  }

  /** The line as it stands: a new word counts, the phone thinking better of an old one doesn't. @returns did it change? */
  grown(text: string): boolean {
    const t = text.toLowerCase();
    if (t === this.grew.text) return false;
    const n = t.split(/\s+/).length;
    const more = n !== this.grew.n;
    this.grew = { text: t, n, at: more ? this.now() : this.grew.at, first: this.grew.first ?? this.now(), changed: this.now() };
    return true;
  }

  /** Words the phone never marked as finished are still the rider's words. */
  unfinished() {
    const { partial } = this;
    this.partial = null;
    if (partial) this.hold(partial, 0, null);
  }

  /** The microphone closes: what is still settling is nobody's question any more. @returns those words, to keep */
  letGo(): string {
    const text = this.partial || this.held?.text || '';
    this.clearTimer(this.settle);
    this.partial = this.held = null;
    return text;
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
    this.settle = this.setTimer(() => this.pass(), this.settles(text, sure));
  }

  /** How much longer a finished line waits for a longer copy of itself, ms. An order that the phone is sure of goes at once; unsure, it only has to have stood still. */
  settles(text: string, sure: boolean): number {
    const most = sure ? SURE_MS : SETTLE_MS, still = this.ends(text);
    if (still === null) return most;
    return sure ? 0 : Math.min(most, Math.max(0, this.grew.changed + still - this.now()));
  }

  pass() {
    this.clearTimer(this.settle);
    const h = this.held;
    this.held = null;
    if (!h) return;
    const over = this.over;
    this.over = false;
    this.clearTimer(this.still);
    const t = this.now();
    const { at, first, changed } = this.grew;
    this.grew = { text: '', n: 0, at, first: null, changed };
    if (h.text === this.last.text && t - this.last.at < REPEAT_MS) return void this.onSame();
    this.last = { text: h.text, whole: h.early ? this.whole : [this.whole, h.text].filter(Boolean).join(' '), at: t, sure: h.sure };
    if (!h.early) this.whole = '';
    this.onHeard(h.text, h.confidence, over, { grew: Math.min(at, h.final ?? t), final: h.final, passed: t, openMs: t - (first ?? t), early: Boolean(h.early), ...(Object.values(this.renewed).some(Boolean) && { renewed: this.renewed }) });
    this.renewed = { long: 0, slow: 0, dead: 0, mute: 0, rested: 0 };
  }
}

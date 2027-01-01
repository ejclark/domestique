/**
 * The settings the coach may change by voice, and nothing else (ADR 0039). Eric, Dec 21: "I could just tell you, can
 * you update my config, like the lap setting, to this". The list is this file, checked on the phone: Claude is
 * never asked and has no way in, so a clever sentence, a class on the speaker or a wrong reply can't reach any other
 * setting. Never on the list: keys, FTP, max or threshold heart rate, or anything tied to safety.
 *
 * Each change is said back, so a mishearing is caught, and "undo that" puts back what was there. "Lap" marks a lap by
 * hand here too, now that the button is off the ride screen. Pure: the page hands in how to read and set.
 */
import { lapWords, amount, sameRule, numberIn, plain } from './lap-rule.js';
import { normal, MIN_CONFIDENCE } from './talk.js';

/** "Undo that", and a bare "every two miles", count this long after the coach last spoke of laps. */
export const ABOUT_MS = 60000;

const MARK = /^((ok|okay|hey|coach|domestique) )*((mark|start|new|take|hit) (a |the |another |new )*)?lap( (now|here|please|coach))*$/;
const UNDO = /^((ok|okay|no|hey|coach|wait) )*(undo|cancel|take back|put back|change back)( (that|this|it|the|my|last|lap|laps|setting|change))*( please)?$|^((no|wait) )*(put|change|take) (that|it) back$/;
const LEAVE_IT = /^((ok|okay|no|coach) )*(never ?mind|forget it|leave it|cancel|no)( (that|it|please|coach))*$/;
const ABOUT_LAPS = /\b(lap|laps|setting)\b/;

const LAPS_EVERY = (r) => (r.every ? `a lap every ${amount(r)}` : 'no automatic laps');
/** What the coach asks back, or says when it can't. */
export const ASK = {
  unit: (n) => `${amount({ every: n, unit: 'min' })} or ${amount({ every: n, unit: 'mi' })}?`,
  amount: () => 'How long should a lap be, in minutes or miles?',
  range: () => 'I can do a lap every 1 to 180 minutes, or a quarter mile to 100 miles. Nothing changed.',
  metric: () => 'I only have miles and minutes. Nothing changed.',
};

/**
 * The fixed list. An entry reads words into a checked value, or passes. Adding one is a decision, not a tweak: ADR 0039.
 */
export const BY_VOICE = Object.freeze(['auto-lap']);

/** Miles come from a speed, measured or worked out from power. With neither, a lap by miles would never close. */
const NO_SPEED = "I can't see your speed yet, so minutes would work better.";

export class VoiceSettings {
                                                                                                         
  /**
   * @param o
   *   laps: the page's own laps (laps-ui.ts). note: the ride's event log, never the words
   */
  constructor({ laps, note = () => {} }                                                                                                                                                                     ) {
    Object.assign(this, { laps, note });
    this.start();
  }

  start() {
    this.last = null; // what "undo that" takes back: { undo: () => string|null, at, sure }
    this.aboutAt = -Infinity;
    this.pending = null; // our question, waiting: { every } when only minutes or miles is missing, {} for all of it
  }

  /** Laps were just spoken of, so "every two miles" is about them. */
  about(now        ) {
    this.aboutAt = now;
  }

  /** The coach has moved on to something else: "ten minutes" now answers that, not our question. "Undo that" still counts. */
  leave() {
    this.aboutAt = -Infinity;
    this.pending = null;
  }

  /** What was said, with what our question already had: "miles" after "every ten". */
  filled(text        ) {
    const { every } = this.pending;
    const t = plain(text);
    const unit = /^(the )?(minutes?|miles?)( please)?$/.exec(t)?.[2];
    if (every && unit) return `lap every ${every} ${unit}`;
    return t.split(' ').length <= 5 && numberIn(t) !== null && !/^(every|each|make|set|change)\b/.test(t) ? `lap every ${t}` : text;
  }

  /**
   * Is this line one of ours? Does it, and says what to say back; null when it is somebody else's to answer.
   * @param o onPurpose: from the Talk button or a tap;
   *   hold: change no setting now
   * @returns say null: done, and the lap itself is spoken; held: nothing done
   */
  take(text        , { now, confidence = 0, onPurpose = false, hold = false }                                                                          )                                                       {
    if (confidence > 0 && confidence < MIN_CONFIDENCE) return null;
    const n = normal(text);
    const near = now - this.aboutAt < ABOUT_MS;
    if (near && this.pending && LEAVE_IT.test(n)) {
      this.pending = null;
      return { did: 'left the lap setting alone', say: 'Okay, nothing changed.' };
    }
    if (UNDO.test(n)) return this.undo(n, now, onPurpose);
    if (MARK.test(n)) return this.mark(now);
    const w = lapWords(near && this.pending ? this.filled(text) : text, { about: near });
    if (!w) return null;
    if (hold) return { did: 'left the lap setting: near max heart rate', say: null, held: true };
    this.about(now);
    this.pending = w.ask === 'unit' ? { every: w.every } : w.ask === 'amount' ? {} : null;
    if (w.tell) return { did: 'told the lap setting', say: this.laps.rule().every ? `Now it's ${LAPS_EVERY(this.laps.rule())}.` : 'Automatic laps are off.' };
    if (w.ask) return { did: 'asked about the lap setting', say: ASK[w.ask](w.every) };
    return this.set(w.rule, now);
  }

  set(rule, now) {
    const was = this.laps.rule();
    if (sameRule(rule, was)) return { did: 'the lap setting was already that', say: was.every ? `It's already ${LAPS_EVERY(was)}.` : 'Automatic laps are already off.' };
    this.laps.setRule(rule);
    this.note('setting', { id: BY_VOICE[0], by: 'voice', to: `${rule.every} ${rule.unit}`, was: `${was.every} ${was.unit}` });
    this.last = {
      at: now,
      undo: () => {
        this.laps.setRule(was);
        this.note('setting', { id: BY_VOICE[0], by: 'undo', to: `${was.every} ${was.unit}` });
        return `Back to ${LAPS_EVERY(was)}.`;
      },
    };
    return { did: 'changed the lap setting', say: `Okay, ${LAPS_EVERY(rule)}. ${rule.every && rule.unit === 'mi' && !this.laps.speed() ? NO_SPEED : 'Say undo that if I got it wrong.'}` };
  }

  mark(now) {
    if (!this.laps.mark()) return { did: 'nothing ridden to mark', say: 'Nothing ridden yet, so no lap.' };
    this.about(now);
    const n = this.laps.count();
    this.last = { at: now, undo: () => (this.laps.count() === n && this.laps.unmark() ? 'Lap undone.' : null) };
    return { did: 'marked a lap', say: null };
  }

  /** The last thing done by voice, once. Long after, only when laps are named: a class says "undo" too. */
  undo(n, now, onPurpose) {
    const { last } = this;
    const named = ABOUT_LAPS.test(n);
    if (!last || !(named || onPurpose || now - last.at < ABOUT_MS)) return named || onPurpose ? { did: 'nothing to undo', say: 'Nothing to undo.' } : null;
    this.last = null;
    this.about(now);
    return { did: 'undone', say: last.undo() ?? "It's too late to undo that lap." };
  }
}

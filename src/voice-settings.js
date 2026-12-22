/**
 * The settings the coach may change by voice, and nothing else (ADR 0038). Eric, Dec 21: "I could just tell you, can
 * you update my config, like the lap setting, to this". The list is this file, checked on the phone: Claude is
 * never asked and has no way in, so a clever sentence, a class on the speaker or a wrong reply can't reach any other
 * setting. Never on the list: keys, FTP, max or threshold heart rate, or anything tied to safety.
 *
 * Each change is said back, so a mishearing is caught, and "undo that" puts back what was there. "Lap" marks a lap by
 * hand here too, now that the button is off the ride screen. Pure: the page hands in how to read and set.
 */
import { lapWords, amount, sameRule } from './lap-rule.js';
import { normal, MIN_CONFIDENCE } from './talk.js';

/** "Undo that", and a bare "every two miles", count this long after the coach last spoke of laps. */
export const ABOUT_MS = 60000;

const MARK = /^((ok|okay|hey|coach|domestique) )*((mark|start|new|take|hit) (a |the |another |new )*)?lap( (now|here|please|coach))*$/;
const UNDO = /^((ok|okay|no|hey|coach|wait) )*(undo|cancel|take back|put back|change back)( (that|this|it|the|my|last|lap|laps|setting|change))*( please)?$|^((no|wait) )*(put|change|take) (that|it) back$/;
const ABOUT_LAPS = /\b(lap|laps|setting)\b/;

const LAPS_EVERY = (r) => (r.every ? `a lap every ${amount(r)}` : 'no automatic laps');
const ASK = {
  unit: (n) => `${n} minutes or ${n} miles?`,
  amount: () => 'How long should a lap be, in minutes or miles?',
  range: () => 'I can do a lap every 1 to 180 minutes, or a quarter mile to 100 miles. Nothing changed.',
  metric: () => 'I only have miles and minutes. Nothing changed.',
};

/**
 * The fixed list. An entry reads words into a checked value, or passes. Adding one is a decision, not a tweak: ADR 0038.
 */
export const BY_VOICE = Object.freeze(['auto-lap']);

export class VoiceSettings {
  /**
   * @param {{laps: {rule: () => object, setRule: (r: object) => void, mark: () => object|null, unmark: () => boolean, count: () => number}, note?: Function}} o
   *   laps: the page's own laps (laps-ui.js). note: the ride's event log, never the words
   */
  constructor({ laps, note = () => {} }) {
    Object.assign(this, { laps, note });
    this.start();
  }

  start() {
    this.last = null; // what "undo that" takes back: { undo: () => string|null, at, sure }
    this.aboutAt = -Infinity;
    this.pending = null; // "every ten": the number, waiting for minutes or miles
  }

  /** Laps were just spoken of, so a bare "every two miles" is about them. @param {number} now */
  about(now) {
    this.aboutAt = now;
  }

  /**
   * Is this line one of ours? Does it, and says what to say back; null when it is somebody else's to answer.
   * @param {string} text @param {{now: number, confidence?: number, onPurpose?: boolean}} o onPurpose: from the Talk button or a tap
   * @returns {{did: string, say: string|null}|null} say null: done, and the lap itself is spoken
   */
  take(text, { now, confidence = 0, onPurpose = false }) {
    if (confidence > 0 && confidence < MIN_CONFIDENCE) return null;
    const n = normal(text);
    const near = now - this.aboutAt < ABOUT_MS;
    if (UNDO.test(n)) return this.undo(n, now, onPurpose);
    if (MARK.test(n)) return this.mark(now);
    const waiting = near ? this.pending : null;
    const unit = /^(the )?(minutes?|miles?)( please)?$/.exec(n)?.[2];
    const w = lapWords(waiting && unit ? `${waiting} ${unit}` : text, { about: near || onPurpose });
    if (!w) return null;
    this.about(now);
    this.pending = w.every && w.ask === 'unit' ? w.every : null;
    if (w.tell) return { did: 'told the lap setting', say: `Now it's ${LAPS_EVERY(this.laps.rule())}.` };
    if (w.ask) return { did: 'asked about the lap setting', say: ASK[w.ask](w.every) };
    return this.set(w.rule, now);
  }

  set(rule, now) {
    const was = this.laps.rule();
    if (sameRule(rule, was)) return { did: 'the lap setting was already that', say: `It's already ${LAPS_EVERY(was)}.` };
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
    return { did: 'changed the lap setting', say: `Okay, ${LAPS_EVERY(rule)}. Say undo that if I got it wrong.` };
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

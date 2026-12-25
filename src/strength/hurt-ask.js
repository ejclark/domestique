/**
 * "Anything hurting, not just tired?", asked at Start and answered by tap or by voice, in the same words. No is one tap.
 * Yes asks where, then whether it hurts to move it, and the day changes to fit (hurt.js).
 *
 * The answers are kept on this phone and nowhere else (body-log.js): never in the workout's row, never in the report of
 * what was said, never on the way to Claude. test/strength/hurt-private.test.js holds all three to it. They can be deleted
 * right where they show.
 */
import { AREAS } from './areas.js';
import { normal } from '../talk.js';
import { dayAt, longDay } from './week-plan.js';
import { clearHurt, readBody, saveHurt } from './body-log.js';
import { isJustTired } from './buddy-safety.js';
import { areaIn, dayWith, sayGreat, sayHurt } from './hurt.js';

const HOUR = 3600000;
/** An answer this fresh still holds: the page was closed, or a second workout follows the first (our own rule). */
const FRESH_MS = 3 * HOUR;
/** "Two workouts in a row" doesn't reach back further than this. */
const ROW_DAYS = 14;

const part = (a) => AREAS[a].name.toLowerCase();
const many = (a) => /s$/.test(part(a));
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export const NOTE = 'Kept on this phone only.';
const YES = /^(yes|yeah|yep|yup|a bit|a little|kind of|kinda|sort of|it does|sure)\b/;
const NO = /^(no|nope|nah|nothing|none|all good|im (good|fine|ok|okay)|not really|im not|just (tired|sore)|only (tired|sore)|only (when|under|with))\b/;

/** An answer from a moment ago, or null. */
const freshOf = (storage, now) => readBody(storage).hurt.findLast((h) => now - h.at < FRESH_MS && h.at <= now) ?? null;
/** The parts that hurt today, for a workout picked up again. */
export const soreNow = (storage, now) => Object.keys(freshOf(storage, now)?.where ?? {});

export class HurtAsk {
  /**
   * @param {{storage: Storage, workout: object, kit: object, sessions?: object[], misses?: object[], now?: number,
   *   onDay?: (workout: object) => void, onClose?: (o: {go: boolean}) => void}} o
   *   sessions, misses: saved workouts and missed days; onDay: the day changed; onClose: answered; go: they also said they are ready
   */
  constructor({ storage, workout, kit, sessions = [], misses = [], now = Date.now(), onDay = () => {}, onClose = () => {} }) {
    Object.assign(this, { storage, day: workout, workout, kit, sessions, now, onDay, onClose });
    this.hurts = {}; // area -> 'move' | 'load' | 'rest'
    this.area = null;
    this.asked = 0; // times a line wasn't understood in one place
    this.said = '';
    const fresh = freshOf(storage, now);
    this.at = now;
    this.step = 'ask';
    if (fresh) {
      this.at = fresh.at;
      this.hurts = { ...fresh.where };
      this.step = null;
      this.apply();
      if (!this.workout.items.length) Object.assign(this, { step: 'more', said: this.nothingLeft() });
    } else if (misses.some((m) => m.why === 'sore' && dayAt(m.at) === dayAt(now))) this.step = 'where'; // they said so on the start screen: not asked twice
    this.told = this.step === 'where';
  }

  get open() { return this.step !== null; }
  /** Areas that hurt today. */
  get sore() { return Object.keys(this.hurts); }

  /** The answers before today's, newest last. */
  before() { return readBody(this.storage).hurt.filter((h) => h.at !== this.at); }

  /** Did this part hurt before the last workout too? A day off for it counts, a second try at the same day doesn't. */
  again(a) {
    return this.before().some((h) => h.where[a] && dayAt(h.at) < dayAt(this.now) && this.now - h.at < ROW_DAYS * 24 * HOUR && this.sessions.filter((s) => s.at >= h.at).length <= 1);
  }

  /** What is on the screen now, the same words the voice says. @returns {{title: string, sub: string, options: [string, string][], wipe: string}|null} */
  view() {
    const saved = readBody(this.storage).hurt;
    const last = this.before().at(-1);
    const was = last && Object.keys(last.where);
    const wipe = saved.length ? `Delete ${saved.length === 1 ? 'this answer' : `all ${saved.length} answers`}` : '';
    const sub = was?.length ? `${longDay(last.at)} you said: ${list(was.map(part))}. ${NOTE}` : saved.length ? NOTE : '';
    if (this.step === 'ask') return { title: 'Anything hurting, not just tired?', sub, options: [['no', 'No'], ['yes', 'Yes']], wipe };
    if (this.step === 'where') return { title: this.told ? 'You said sore or hurt. Where?' : 'Where does it hurt?', sub: NOTE, options: [...Object.keys(AREAS).map((a) => [a, AREAS[a].name]), ['no', this.sore.length ? 'Nowhere else' : 'Just tired']], wipe: '' };
    if (this.step === 'move') return { title: `Does it hurt to move your ${part(this.area)}?`, sub: '', options: [['yes', 'Yes'], ['no', 'Only with weight'], ['not', "It doesn't hurt"]], wipe: '' };
    if (this.step === 'more') return { title: this.said, sub: NOTE, options: this.workout.items.length ? [['no', "Let's go"], ['yes', 'Somewhere else too']] : [['leave', 'Back']], wipe: '' };
    return null;
  }

  /** The question out loud. */
  line() {
    const v = this.view();
    if (!v) return '';
    if (this.step === 'ask') return `${v.title} Say no, or say where.`;
    if (this.step === 'more') return this.workout.items.length ? `${v.title} Anywhere else?` : v.title;
    return v.title;
  }

  /** A button, or the answer a heard line came to. @returns {string} the next line to say, '' once it is over */
  tap(id) {
    this.asked = 0;
    if (id === 'leave') return this.close(false, true);
    if (this.step === 'ask' || this.step === 'more') {
      if (id === 'no') return this.close();
      this.step = 'where';
    } else if (this.step === 'where') {
      if (id === 'no') return this.close();
      this.area = id;
      if (this.again(id)) return this.found('rest');
      this.step = 'move';
    } else if (this.step === 'move') {
      if (id !== 'not') return this.found(id === 'yes' ? 'move' : 'load');
      if (!this.sore.length) return this.close(); // a wrong tap, or a word taken the wrong way
      this.step = 'more';
    }
    return this.line();
  }

  found(how) {
    this.hurts = { ...this.hurts, [this.area]: how };
    this.save();
    const { out, less } = this.apply();
    const a = part(this.area);
    const bits = [
      how === 'rest' ? `Your ${a} hurt two workouts running, so ${many(this.area) ? 'they rest' : 'it rests'} today. Get ${many(this.area) ? 'them' : 'it'} looked at.` : '',
      !this.workout.items.length ? this.nothingLeft() : [out.length && `${upper(list(out))}: out today.`, less.length && `Lighter: ${list(less)}.`, !out.length && !less.length && `Nothing today loads your ${a}.`].filter(Boolean).join(' '),
    ];
    this.said = bits.filter(Boolean).join(' ');
    this.step = 'more';
    return this.line();
  }

  nothingLeft() { return `Everything today uses your ${list(this.sore.map(part))}. Leave it for another day.`; }

  apply() {
    const r = dayWith(this.day, this.hurts, this.kit);
    this.workout = r.workout;
    if (this.sore.length) this.onDay(r.workout);
    return r;
  }

  /** The day was laid out again (their own weights came in): what hurts, fitted to that. @returns {object} the workout */
  fit(day) {
    this.day = day;
    this.workout = dayWith(day, this.hurts, this.kit).workout;
    return this.workout;
  }

  save() { saveHurt(this.storage, this.at, this.hurts); }

  close(go = false, off = false) {
    this.step = null;
    if (!off) this.save(); // a no is an answer too: it breaks a run of two
    this.onClose({ go, off });
    return '';
  }

  /** Delete every answer kept, today's too; what today's changed stays for this workout. */
  wipe() { return clearHurt(this.storage); }

  /**
   * A line heard while the question is open. Nothing said here goes on to anyone.
   * @param {string} text @returns {string} what to say next, '' when it is over
   */
  hear(text) {
    const t = normal(text);
    const a = sayHurt(t) || (this.step === 'where' && t.split(' ').length <= 3) ? areaIn(t) : null;
    if (/^(im |i am |ok |okay )*(ready|lets go|go|start)$/.test(t)) return this.close(true);
    if (!a && this.step !== 'where' && sayGreat(t) && !(this.step === 'move' && /^(no|nope|nah)$|\b(only|just)\b/.test(t))) return this.step === 'move' ? this.tap('not') : this.close(/\b(ready|lets go|lets do (it|this))\b/.test(t));
    if (this.step === 'move') {
      if (YES.test(t) || /\b(moving|all the time|even)\b/.test(t)) return this.tap('yes');
      if (NO.test(t) || /\b(only|just)\b/.test(t)) return this.tap('no');
    } else {
      if ((NO.test(t) || isJustTired(text)) && !(a && /\bbut\b/.test(t))) return this.tap('no');
      if (a) {
        this.step = 'where';
        return this.tap(a);
      }
      if (YES.test(t) && this.step !== 'where') return this.tap('yes');
    }
    this.asked += 1;
    if (this.asked > 1) return 'Tap it on the screen.';
    return this.step === 'move' ? 'Yes, or only with weight?' : 'Say no, or say where: legs, back, chest, shoulders, arms or core.';
  }
}

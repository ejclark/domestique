/**
 * What a lifter says about the app, on its way to whoever fixes it, while they go on lifting (ADR 0116). They say "note" or "feedback",
 * hear "Got it", and that is all: nothing to tap, nothing more said. The log (buddy-log.js) has every word first, on the device. This only
 * hands on the words about the app (stays.js), by the way ride feedback already goes (send-note.js): it waits for signal, and arrives once.
 *
 * Off until they switch it on, because the list is public. Only a device signed in to the home online sends by itself.
 *
 * One issue holds what was said within a few minutes. Each wakes the chat, and twenty wakes in a workout would cost more than the
 * fixes; the first goes at once, so work can start in the first rest.
 */
import { doorOf, linesOf } from '../send-note.js';
import { K } from '../saved.js';
import { afterWord, mayRead, runsOn } from './stays.js';

/** Going on within this long after "Got it" adds to the same piece (buddy.js FEEDBACK_MORE_MS), so it is left alone until then. */
export const SETTLES_MS = 13_000;
/** Only the word itself so far: the coach has said "Go ahead". */
const empty = (f) => !afterWord(f.text);
/** Still being said when the page went: this long and nobody is saying it any more, here or in another tab. */
export const OPEN_MS = 60_000;
/** Between one issue and the next, while the workout is on. ms, our own number: a rest or two. */
export const GAP_MS = 5 * 60_000;
/** The most lines in one issue (home/notes.js). */
const LINES = 40;
/** They began with the word, or answered the coach's "What went wrong?". Anything else in a room isn't sent. */
const PLAIN = new Set(['note', 'feedback', 'why']);

/** Unsure, not yet answered, and something in it that would go. */
const asks = (f) => (Boolean(f.unsure) || runsOn(f.text)) && !f.yes && PLAIN.has(f.by) && mayRead(f.text) !== null;

export const NO_DOOR = 'Sign in on the front page first. Until then notes stay on this device.';

/** The time it was switched on, or 0. What was said before that was never meant to go. @param {Storage} storage */
export const sendsSince = (storage) => Number(storage.getItem(K.liftSend)) || 0;

/** "during Goblet squat, set 2 of 3" without the set: which lift is what a fix needs. */
const moment = (where) => String(where ?? '').replace(/, (warm-up|set) \d+ of \d+$/, '');
const ours = (n) => String(n.id).startsWith('lift-');

export class Remarks {
  /** @param {{log: import('./buddy-log.js').BuddyLog, outbox: import('../send-note.js').Outbox, storage: Storage, now?: () => number}} o */
  constructor({ log, outbox, storage, now = () => Date.now() }) {
    Object.assign(this, { log, outbox, storage, now, lastAt: -Infinity });
    log.holds = (w) => this.on() && this.undecided(w).length > 0; // signed out for a week: none of it is pushed out
  }

  on() { return sendsSince(this.storage) > 0; }

  /** Can this device send by itself? */
  door() { return Boolean(doorOf(this.storage, this.outbox.at)?.home); }

  /** Off: also what still waits for signal stays here. @param {boolean} on */
  set(on) {
    if (on) return this.storage.setItem(K.liftSend, String(this.now()));
    this.storage.removeItem(K.liftSend);
    this.outbox.sync();
    this.outbox.notes.filter((n) => ours(n) && n.state !== 'sent').forEach((n) => this.outbox.drop(n.id));
  }

  /** @param {object} w a workout of the log */
  undecided(w) {
    const since = sendsSince(this.storage);
    return w.feedback.filter((f) => f.by && !f.went && w.at + f.ms >= since && !empty(f));
  }

  /**
   * It may be out of a song: the log says `unsure` when music was on, or it opened in words a song can have (songs.js). It goes nowhere by itself.
   * They see what anyone would read, and say yes or no. One with nothing to read in it is never asked about.
   * @returns {{words: string, send: () => void, keep: () => void}[]}
   */
  held() {
    if (!this.on() || !this.door()) return [];
    return this.log.workouts.flatMap((w) => this.undecided(w).filter((f) => asks(f) && !f.open).map((f) => ({
      words: mayRead(f.text),
      send: () => { f.yes = true; this.tick({ all: true }); },
      keep: () => { f.went = 'stays'; this.log.save(); },
    })));
  }

  /** Said, finished and not yet decided on. @param {boolean} all the page is new or the workout is over: no more waiting */
  waiting(all) {
    const t = this.now();
    return this.log.workouts.flatMap((w) => this.undecided(w).filter((f) => {
      if (asks(f)) return false;
      const quiet = t - (w.at + (f.last ?? f.ms));
      return f.open ? quiet >= OPEN_MS : all || w !== this.log.open || quiet >= SETTLES_MS;
    }).map((f) => ({ w, f })));
  }

  /**
   * Hand on what can go. Called every little while, so it does nothing in most calls.
   * @param {{all?: boolean}} [o] @returns {number} how many remarks were decided on
   */
  tick({ all = false } = {}) {
    if (!this.on() || !this.door()) return 0;
    const over = all || !this.log.open;
    if (!over && this.now() - this.lastAt < GAP_MS) return 0;
    const due = this.waiting(over);
    let n = 0, ride = null;
    for (const { w, f } of due) {
      const may = PLAIN.has(f.by) ? mayRead(f.text) : null;
      const at = moment(f.where);
      const id = `lift-${w.at}-${f.id}`; // made from the remark itself: handed on twice, it is still one
      if (may) linesOf(`Lifting, ${at ? `${at}: ` : ''}${may}`).forEach((line, i) => {
        if (n % LINES === 0) ride = `${id}-${i}`;
        n += 1;
        if (!this.outbox.find(`${id}-${i}`)) this.outbox.add(line, { id: `${id}-${i}`, state: 'ready', ride });
      });
      if (!this.outbox.unsaved) f.went = may ? 'sent' : 'stays'; // no room for it out there: it is still only here
    }
    if (due.length) this.log.save();
    if (n) {
      this.lastAt = this.now();
      this.outbox.flush();
    }
    return due.length;
  }

  /** The page is new, or there is signal again: what waited goes, also what was turned away when this device was signed out. */
  resume(all = false) {
    if (!this.on() || !this.door()) return;
    this.tick({ all });
    this.outbox.notes.filter((n) => ours(n) && n.state === 'refused' && n.why === 'out').forEach((n) => this.outbox.set(n.id, { state: 'ready', why: undefined }));
    this.outbox.flush();
  }

  /** What became of the last workout's, in words, for the screen after it. '' when it is off or nothing was said. */
  line() {
    const w = this.log.workouts.at(-1);
    const all = w?.feedback.filter((f) => f.by && w.at + f.ms >= sendsSince(this.storage) && !empty(f)) ?? [];
    if (!this.on() || !all.length) return '';
    if (!this.door()) return NO_DOOR;
    this.outbox.sync();
    const there = (f) => this.outbox.notes.filter((n) => n.id.startsWith(`lift-${w.at}-${f.id}-`)).every((n) => n.state === 'sent');
    const out = all.filter((f) => f.went === 'sent'), filed = out.filter(there).length, ask = all.filter((f) => !f.went && asks(f)).length, waits = all.filter((f) => !f.went).length - ask + out.length - filed, stays = all.length - filed - waits - ask;
    const are = (n, one, many) => n && `${n} ${n === 1 ? one : many}`;
    return [are(filed, 'note is on the list.', 'notes are on the list.'), are(waits, 'waits to go. It goes by itself.', 'wait to go. They go by themselves.'), are(ask, 'waits for your yes.', 'wait for your yes.'), are(stays, 'stays on this device only.', 'stay on this device only.')].filter(Boolean).join(' ');
  }
}

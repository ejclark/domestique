/**
 * What a lifter says about the app, on its way to whoever fixes it, while they go on lifting (ADR 0116). They say "note" or "feedback",
 * hear "Got it", and that is all: nothing to tap, nothing more said. The log (buddy-log.js) has every word first, on the device. This only
 * hands on what may go (stays.js), by the way ride feedback already goes (send-note.js): it waits for signal, and arrives once.
 *
 * Off until they switch it on, because the list is public. Only a device signed in to the home online sends by itself.
 *
 * One issue holds what was said within a few minutes. Each wakes the chat, and twenty wakes in a workout would cost more than the
 * fixes; the first goes at once, so work can start in the first rest.
 */
import { LINE_MAX, doorOf, linesOf } from '../send-note.js';
import { K } from '../saved.js';
import { mayGo } from './stays.js';

/** Going on within this long after "Got it" adds to the same piece (buddy.js FEEDBACK_MORE_MS), so it is left alone until then. */
export const SETTLES_MS = 13_000;
/** Only the word itself so far: the coach has said "Go ahead", and gives them twice as long. */
const BARE_MS = 26_000;
const bare = (text) => text.trim().split(/\s+/).length <= 2;
/** Between one issue and the next, while the workout is on. ms, our own number: a rest or two. */
export const GAP_MS = 5 * 60_000;
/** The most lines in one issue (home/notes.js). */
const LINES = 40;
/** Said to the coach by name of what it is, or in answer to its own question. Anything else a room may have said: they look first. */
const PLAIN = new Set(['note', 'feedback', 'why', 'coach']);

export const NO_DOOR = 'Sign in on the front page first. Until then notes stay on this device.';

/** The time it was switched on, or 0. What was said before that was never meant to go. @param {Storage} storage */
export const sendsSince = (storage) => Number(storage.getItem(K.liftSend)) || 0;

/** "during Goblet squat, set 2 of 3" without the set: which lift is what a fix needs. */
const moment = (where) => String(where ?? '').replace(/, (warm-up|set) \d+ of \d+$/, '');

export class Remarks {
  /** @param {{log: import('./buddy-log.js').BuddyLog, outbox: import('../send-note.js').Outbox, storage: Storage, now?: () => number}} o */
  constructor({ log, outbox, storage, now = () => Date.now() }) {
    Object.assign(this, { log, outbox, storage, now, lastAt: -Infinity });
  }

  on() { return sendsSince(this.storage) > 0; }

  /** Can this device send by itself? */
  door() { return Boolean(doorOf(this.storage, this.outbox.at)?.home); }

  /** @param {boolean} on */
  set(on) {
    if (on) this.storage.setItem(K.liftSend, String(this.now()));
    else this.storage.removeItem(K.liftSend);
  }

  /** Said, finished and not yet decided on. @param {boolean} all the page is closing or the workout is over: no more waiting */
  waiting(all) {
    const since = sendsSince(this.storage), t = this.now();
    return this.log.workouts.flatMap((w) => w.feedback.filter((f) => f.by && !f.went && w.at + f.ms >= since
      && (all || w !== this.log.open || (!f.open && t - (w.at + (f.last ?? f.ms)) >= (bare(f.text) ? BARE_MS : SETTLES_MS)))).map((f) => ({ w, f })));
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
    if (!due.length) return 0;
    let lines = [];
    let ride = null;
    for (const { w, f } of due) {
      const may = bare(f.text) ? 'stays' : mayGo(f.text);
      const at = moment(f.where);
      const said = may === 'stays' ? [] : linesOf(`Lifting, ${at ? `${at}: ` : ''}${f.text}`);
      const go = may === 'go' && PLAIN.has(f.by);
      const id = `lift-${w.at}-${f.id}`; // made from the remark itself: handed on twice, it is still one
      if (go && lines.length && lines.length + said.length > LINES) [lines, ride] = [[], null];
      if (go) ride ??= id;
      said.forEach((line, i) => {
        const note = `${id}-${i}`;
        if (!this.outbox.find(note)) this.outbox.add(line.slice(0, LINE_MAX), { id: note, state: go ? 'ready' : 'review', ...(go && { ride }) });
        if (go) lines.push(line);
      });
      f.went = said.length ? (go ? 'sent' : 'look') : 'stays';
    }
    this.log.save();
    if (ride) {
      this.lastAt = this.now();
      this.outbox.flush();
    }
    return due.length;
  }

  /** What became of the last workout's, in words, for the screen after it. '' when it is off or nothing was said. */
  line() {
    if (!this.on()) return '';
    const all = this.log.workouts.at(-1)?.feedback ?? [], n = (k) => all.filter((f) => f.went === k).length;
    const [sent, look, stays] = [n('sent'), n('look'), n('stays')];
    if (!all.length) return '';
    if (!this.door()) return NO_DOOR;
    return [sent && `${sent} ${sent === 1 ? 'note is' : 'notes are'} on the way to be fixed.`, look && `${look} ${look === 1 ? 'waits' : 'wait'} for your look, under Send feedback on the ride page.`, stays && `${stays} ${stays === 1 ? 'stays' : 'stay'} on this device: private, as far as I can tell.`].filter(Boolean).join(' ');
  }
}

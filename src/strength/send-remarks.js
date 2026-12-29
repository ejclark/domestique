/**
 * What a lifter says about the app, on its way to whoever fixes it, while they go on lifting (ADR 0116). They hear "Got it", and that is all: nothing to tap,
 * nothing more said. It goes to their private account online and on no list. The log (buddy-log.js) has every word first, on the device, and is what waits: a remark is
 * marked gone only once the home says it has it. So no signal, a page that closes or an answer that gets lost costs a second try, and the home keeps one of each.
 *
 * On wherever they are signed in, until they switch it off. What stays here: stays.js.
 */
import { redact } from '../shape.js';
import { K } from '../saved.js';
import { signedIn } from '../home/sync.js';
import { WHERE } from '../home/where.js';
import { aboutThem, afterWord, forTheApp } from './stays.js';

/** Going on within this long after "Got it" adds to the same piece (buddy.js FEEDBACK_MORE_MS), so it is left alone until then. */
export const SETTLES_MS = 13_000;
/** After a try that failed, how long until the next. */
export const RETRY_MS = 60_000;

export const NO_DOOR = 'You’re not signed in here. Notes you say stay on this device until you are.';

export class Remarks {
  /** @param {{log: import('./buddy-log.js').BuddyLog, storage: Storage, at?: {home: string|null}, build?: () => string, fetchImpl?: typeof fetch, now?: () => number, setTimer?: Function}} o */
  constructor({ log, storage, at = WHERE, build = () => 'dev', fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), setTimer = (f, ms) => { const h = setTimeout(f, ms); h.unref?.(); } }) {
    Object.assign(this, { log, storage, at, build, fetchImpl, now, setTimer, after: 0, turnedAway: null });
    this.going = new Set();
    log.holds = (w) => this.on() && this.undecided(w).length > 0; // signed out for a week: none of it is pushed out
  }

  /** With all copying off (devices.html) nothing goes, whatever this switch says. */
  stopped() { return Boolean(this.storage.getItem(K.homeOff)); }

  on() { return this.storage.getItem(K.liftSend) !== 'off' && !this.stopped(); }

  /** @param {boolean} on */
  set(on) {
    if (on) this.storage.removeItem(K.liftSend);
    else this.storage.setItem(K.liftSend, 'off');
  }

  /** Is there somewhere for them to go from here: a sign-in that the home still takes? @returns {object|null} */
  door() {
    const me = this.at.home ? signedIn(this.storage) : null;
    return me && me.token !== this.turnedAway ? me : null;
  }

  /** Worth saying before a workout: they were signed in here before, or it is the laptop, where the sign-in is a step of its own. A stranger isn't told. */
  shut() { return Boolean(this.at.home) && this.on() && !this.door() && Boolean(this.at.door || this.storage.getItem(K.homeWas)); }

  /** Only the word itself so far is nothing yet; one from before the log said how it came to be was said when all of it stayed here. @param {object} w a workout of the log */
  undecided(w) { return w.feedback.filter((f) => f.by && !f.went && afterWord(f.text)); }

  /** @param {boolean} all the page is going or new, or the workout is over: no more waiting for the rest of a thought. One that goes on is sent again, whole */
  waiting(all) {
    return this.log.workouts.flatMap((w) => this.undecided(w)
      .filter((f) => !this.going.has(f) && (all || w !== this.log.open || this.now() - (w.at + (f.last ?? f.ms)) >= SETTLES_MS)).map((f) => ({ w, f })));
  }

  /**
   * Hand on what can go. Called every little while, so it does nothing in most calls. All at once and not one by one: a page that is closing has no time for the second.
   * @param {{all?: boolean}} [o] all: don't wait, also not after a failed try @returns {Promise<number>} how many the home has now
   */
  async tick({ all = false } = {}) {
    if (!this.on() || !this.door() || (!all && this.now() < this.after)) return 0;
    this.log.refresh(); // another tab may have said some, or handed them on
    const due = this.waiting(all || !this.log.open);
    if (!due.length) return 0;
    const stays = due.filter(({ f }) => !forTheApp(f) || aboutThem(f.text));
    if (stays.length) this.log.change(() => { for (const { f } of stays) f.went = 'stays'; });
    const did = await Promise.all(due.filter((d) => !stays.includes(d)).map((d) => this.send(d)));
    if (did.includes(false)) {
      this.after = this.now() + RETRY_MS;
      this.setTimer(() => this.tick(), RETRY_MS);
    }
    return did.filter(Boolean).length;
  }

  /** @returns {Promise<boolean>} does the home have it? */
  async send({ w, f }) {
    const { text } = f, { token, person } = this.door();
    const note = { op: 'keep', id: `lift-${w.at}-${f.id}`, text: redact(text), where: f.where, by: f.by, unsure: f.unsure || undefined, said: w.at + f.ms, last: w.at + (f.last ?? f.ms), workout: w.at, build: String(this.build()) };
    this.going.add(f);
    try {
      const res = await this.fetchImpl(`${this.at.home}/note`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(note), keepalive: true, credentials: 'omit' }); // keepalive: it goes on when the page closes
      if (res.status === 401) this.turnedAway = token;
      const has = res.ok && (await res.json()).ok === true;
      if (has && f.text === text) { // else they went on meanwhile, and the whole of it goes next
        this.log.change(() => { Object.assign(f, { went: 'kept', to: person }); delete f.half; });
      }
      return has;
    } catch {
      return false;
    } finally {
      this.going.delete(f);
    }
  }

  /** What became of the last workout's, in words, for the screen after it. '' when it is off or nothing was said. */
  line() {
    const all = this.log.workouts.at(-1)?.feedback.filter((f) => f.by && afterWord(f.text)) ?? [];
    if (!this.on() || !this.at.home || !all.length) return '';
    if (!this.door()) return this.shut() ? NO_DOOR : '';
    const { person } = this.door();
    const count = (went, half = false) => all.filter((f) => f.went === went && (went !== 'stays' || Boolean(f.half) === half) && (went !== 'kept' || f.to === person)).length; // of an account since deleted: it holds none of them
    const are = (n, one, many) => n && `${n} ${n === 1 ? one : many}`;
    return [are(count('kept'), 'note is saved in your account.', 'notes are saved in your account.'), are(count(undefined), 'waits to go. It goes by itself.', 'wait to go. They go by themselves.'), are(count('stays'), 'stays on this device only.', 'stay on this device only.'), are(count('stays', true), 'is saved only up to where it turned to you.', 'are saved only up to where they turned to you.')].filter(Boolean).join(' ');
  }
}

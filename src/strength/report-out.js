/**
 * The whole report of a workout, on its way to the lifter's private account once the workout is over (ADR 0132): the text Copy report gives, with when the microphone opened, how late each
 * line came and what was done about it. Nothing to tap. The record on the device (buddy-log.js) is what waits: it is marked (`filed`) only when the account says it has it, so no signal, a
 * closed tab or a lost answer costs another try. One row a workout, all its parts in it, put in place of the one before when there is more to tell.
 *
 * What they say goes as they say it (../words-out.js), by the same sign-in and the same switch. Left out here, with only a count of all of it: whatever that keeps on the device, the questions
 * about what hurts, and what Claude was asked and said, which can say any of it again.
 */
import { aboutHealth, aboutThem, namesBody } from '../stays.js';
import { isPrivate } from '../private.js';
import { STAYS } from '../words-out.js';
import { HIDDEN, reportText, visits } from './buddy-log.js';

/** After a try that failed: this long until the next, twice as long after each, and never longer than the second number while the page is open. Our own numbers. */
export const RETRY_MS = 60_000;
export const RETRY_MOST_MS = 30 * 60_000;
/** Bytes up to which a request goes on when the page closes: the browser allows 64 KB for all of them together (fetch keepalive), and the last words go beside it. A longer one that is cut off goes the next time. */
const CLOSING_BYTES = 40_000;
const GIVE_UP_MS = 30_000;
/** Workouts that wait for signal or a sign-in are kept beside the last few, this many. */
export const WAITING = 12;

export const FILED = 'The whole report is in your account. Nothing to copy.';
export const GOING = 'The report still has to reach your account. It goes by itself.';
export const NO_DOOR = 'You’re signed out, so this report waits on this device. Sign in again and it goes by itself.';
export const TOO_BIG = 'This report is too long to go by itself. Copy it instead.';

/** Lines nobody meant as an order to the coach. */
const TALK = new Set(['talk', 'aside', 'told', 'ignore', 'noise', 'echo', 'answer', 'technique', 'check']);
const ORDER_WORDS = 6;
/** Words of theirs that stay: the way words-out.js has it, but for a short order: "I'm ready" is about nobody's body, and the report is there to show whether it was heard. */
function staysHere({ text, mine, act, sent }) {
  if (sent === 'off') return true; // said while the switch was off
  const said = [text, mine].filter(Boolean), order = act && !TALK.has(act) && said.every((t) => t.trim().split(/\s+/).length <= ORDER_WORDS);
  return said.some((t) => isPrivate(t) || (order ? namesBody(t) : aboutThem(t))) || (!order && sent === 'stays');
}
/** One line of a record as it goes, or null. Of what Claude was asked and said, how long it took and what it cost. @param {[number, string, object]} line */
function lineOut([ms, type, d]) {
  if (d.text === HIDDEN || d.stays || d.act === 'private') return null;
  if (type === 'heard') return staysHere(d) ? null : [ms, type, d];
  if (type === 'ask' || type === 'reply') { const { text, notes, ...rest } = d; return [ms, type, rest]; }
  return ['spoke', 'cut'].includes(type) && aboutHealth(String(d.text ?? '')) ? null : [ms, type, d];
}
/** Like any set that ended early and was told (../home/sync.js HUSH): what ended it isn't said. */
const setOut = ({ cut, unsure, ...set }) => (cut ? { ...set, told: true } : { ...set, ...(unsure !== undefined && { unsure }) });

/** The parts of one workout without what stays, and how many lines that was. @param {object[]} parts */
export function outOf(parts) {
  let stays = 0;
  const out = parts.map((w) => {
    const lines = w.lines.map(lineOut);
    stays += lines.filter((l) => !l).length;
    return { ...w, sets: w.sets.map(setOut), lines: lines.filter(Boolean) };
  });
  return { parts: out, stays };
}

/** Told apart from the same report made again: by what is in it, not by when it was made or by which version. */
const markOf = (text) => { let h = 5381; for (let i = 0; i < text.length; i += 1) h = (h * 33 + text.charCodeAt(i)) >>> 0; return `${text.length}:${h}`; };
const linesIn = (parts) => parts.reduce((n, w) => n + w.lines.length + w.sets.length, 0);

export class ReportOut {
  /**
   * @param {{log: import('./buddy-log.js').BuddyLog, words: import('../words-out.js').WordsOut, env: () => {build: string, userAgent?: string, key?: string|null}, fetchImpl?: typeof fetch, now?: () => number, setTimer?: Function, onNews?: () => void}} o
   *   words: whose sign-in, switch and address these are too; onNews: something became of one
   */
  constructor({ log, words, env, fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), setTimer = (f, ms) => { const h = setTimeout(f, ms); h.unref?.(); return h; }, onNews = () => {} }) {
    Object.assign(this, { log, words, env, fetchImpl, now, setTimer, onNews, failed: 0, after: 0, over: null, going: null, again: false });
    log.waits = (w) => { const mine = this.waiting().slice(-WAITING); return mine.some((parts) => parts.includes(w)); };
  }

  /** The workouts whose report may go, each as its parts: begun since it goes at all, and not somebody else's. */
  all() {
    const who = this.words.whose();
    return visits(this.log.all().filter((w) => w.whole)).map((parts) => parts.filter((w) => !w.of || !who || w.of === who)).filter((parts) => parts.length);
  }

  /** What would go of one now, and what it is known by. */
  text(parts) {
    const { parts: out, stays } = outOf(parts);
    const text = reportText(out, { ...this.env(), now: this.now() }).replace('\nlines: ', `\nlines kept on the device: ${stays}\nlines: `);
    return { text, sum: markOf(text.slice(text.indexOf('\n## '))) };
  }

  /** Is what the account has of it all there is? 'no': it won't take it; 'gone': it went to an account since deleted, and doesn't go to the next. @returns {'yes'|'no'|'gone'|''} */
  isFiled(parts) {
    const { filed } = parts.at(-1), door = this.words.door();
    if (filed && door && filed.person !== door.person) return 'gone';
    return !filed || filed.sum !== this.text(parts).sum ? '' : filed.big ? 'no' : 'yes';
  }

  /** May it still go from here, now or after a sign-in? Never signed in on this device: nobody knows whose it would be. */
  may() { return Boolean(this.words.at.home && this.words.on() && (this.words.door() || this.words.wasIn() || this.words.at.door)); }

  waiting() { return this.may() ? this.all().filter((parts) => !this.isFiled(parts)) : []; }

  /** The summary is on the screen: the one still open may go, though the microphone listens on. */
  ended() { this.over = this.log.open?.at ?? null; return this.tick({ all: true }); }

  /**
   * Hand on what is due: never one that is still going on. @param {{all?: boolean}} [o] all: don't wait after a failed try @returns {Promise<boolean>} did the account take one?
   */
  async tick({ all = false } = {}) {
    if (this.going) { this.again ||= all; return this.going; }
    if (!all && this.now() < this.after) return false;
    this.going = this.round().catch(() => false);
    const did = await this.going;
    this.going = null;
    if (!this.again) return did;
    this.again = false;
    return (await this.tick({ all: true })) || did;
  }

  async round() {
    this.log.refresh();
    if (this.words.at.home && !this.may()) { // switched off, or nobody was ever signed in here: it stays for good
      const parts = this.all().flat().filter((w) => w !== this.log.open || w.at === this.over);
      if (parts.length) this.log.change(() => { for (const w of parts) delete w.whole; });
      return false;
    }
    const who = this.words.whose(), nobodys = this.all().flat().filter((w) => !w.of);
    if (who && nobodys.length) this.log.change(() => { for (const w of nobodys) w.of = who; });
    if (!this.words.door()) return false;
    const due = this.waiting().filter((parts) => !parts.includes(this.log.open) || this.log.open.at === this.over);
    let did = false;
    for (const parts of due) {
      const how = await this.send(parts);
      if (how === 'later') {
        this.failed += 1;
        const ms = Math.min(RETRY_MOST_MS, RETRY_MS * 2 ** (this.failed - 1));
        this.after = this.now() + ms;
        this.setTimer(() => this.tick().then((n) => n && this.onNews()), ms);
        return did;
      }
      this.failed = 0;
      did = true;
    }
    return did;
  }

  /** @param {object[]} parts @returns {Promise<'kept'|'big'|'later'>} */
  async send(parts) {
    const { token, person } = this.words.door(), { text, sum } = this.text(parts), first = parts[0].at, last = parts.at(-1).at;
    const body = JSON.stringify({ op: 'report', id: `report-lift-${first}`, by: 'lift', text, said: first, last: linesIn(parts), workout: first, build: String(this.env().build) });
    const post = (keepalive) => this.fetchImpl(`${this.words.at.home}/note`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body, keepalive, credentials: 'omit', signal: AbortSignal.timeout(GIVE_UP_MS) });
    let said;
    try {
      const small = new TextEncoder().encode(body).length <= CLOSING_BYTES;
      const res = await post(small).catch((err) => { if (small) return post(false); throw err; }); // what else is on its way may have taken the room
      if (res.status === 401) this.words.turnedAway = token;
      said = res.ok ? await res.json() : null;
    } catch { return 'later'; }
    if (said?.ok !== true && said?.why !== 'big') return 'later'; // also a server from before this one, which knows no reports yet
    this.log.change(() => { const w = this.log.all().find((x) => x.at === last); if (w) w.filed = { person, sum, ...(said.ok !== true && { big: true }) }; });
    return said.ok === true ? 'kept' : 'big';
  }

  /** Has the last workout's report nothing left to do here: it is there, or on its first way? Then Copy report needn't stand beside Done. */
  away() {
    const parts = this.last();
    return Boolean(parts && this.may() && this.words.door() && !this.failed && this.isFiled(parts) !== 'no');
  }

  last() {
    const w = this.log.all().at(-1);
    return w?.whole ? this.all().find((parts) => parts.includes(w)) ?? null : null;
  }

  /** What became of the last one, for the screen after it. '' when nothing goes from here. */
  line() {
    const parts = this.last();
    const how = parts && this.isFiled(parts);
    if (!parts || !this.may() || how === 'gone') return this.words.line();
    return [how === 'no' ? TOO_BIG : how && this.words.door() ? FILED : this.words.door() ? GOING : NO_DOOR, parts.some((w) => w.lines.some((l) => l[2].sent === 'stays' && staysHere(l[2]))) ? STAYS : ''].filter(Boolean).join(' ');
  }
}

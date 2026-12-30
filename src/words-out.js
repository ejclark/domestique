/**
 * What somebody says on a ride or in a workout, on its way to their private account while they go on (ADR 0120). Nothing to say first, nothing to tap: the record the
 * coach keeps on the device (strength/buddy-log.js, talk-log.js) has every line the moment it is heard, and that record is what waits. A line is marked (`sent`: whose account) only once
 * that account says it has it, so no signal, a page that closes or an answer that gets lost costs a second try, and the account keeps one of each.
 *
 * On wherever they are signed in, until they switch it off. What stays here: words about their body or health (stays.js), and codes, cards and addresses (private.js).
 */
import { redact } from './shape.js';
import { K } from './saved.js';
import { signedIn } from './home/sync.js';
import { WHERE } from './home/where.js';
import { aboutThem } from './stays.js';
import { isPrivate } from './private.js';
import { Safe } from './words-safe.js';

/** What has been said goes together, once the first of it is this old: one row for a stretch of talk, not one a line. Our own number. */
export const SETTLES_MS = 20_000;
/** After a try that failed, how long until the next. */
export const RETRY_MS = 60_000;
/** Letters in one row, and rows at a time: what a closing page sends must stay under the browser's 64 KB (fetch keepalive). */
const ROW = 4000;
const ROWS = 4;
/** Where nobody ever signed in, what was said waits for the first sign-in this long: a visitor's storage must not fill. Our own number. */
const WAIT_MS = 30 * 86400_000;

export const NO_DOOR = 'You’re not signed in here. What you say stays on this device until you are.';
export const IN_ACCOUNT = 'What you said is saved in your account.';
export const WAITS = 'What you said still has to reach your account. It goes by itself.';
export const STAYS = 'Words about your body stay on this device.';

/** Heard, and nobody's words but the coach's own, or no words at all. */
const NOT_THEIRS = new Set(['echo', 'noise', 'asked']);
/** The words of one line of a record, as they go: '' where there are none to send. @param {[number, string, object]} line */
export const wordsOf = ([, type, d]) => (type !== 'heard' || NOT_THEIRS.has(d.act) || d.junk || d.by === 'tap' ? '' : String(d.mine ?? d.text ?? '').trim());

/** Still to go, of one ride or workout. One from before the record went anywhere was said when all of it stayed here. @param {{goes?: boolean, lines: any[]}} w */
export const unsent = (w) => (w.goes ? w.lines.filter((l) => !l[2].sent && wordsOf(l)) : []);

const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
/** One line as it is read later: when, at what, and whether the coach took it for theirs. @param {[number, string, object]} line */
const written = (line) => `${clock(line[0])}${line[2].about ? ` ${line[2].about}` : ''}${line[2].act === 'ignore' ? ' (maybe not to the coach)' : ''}: ${redact(wordsOf(line))}`;

/** Lines in rows no longer than ROW. Two lines of the same moment stay together: a row goes by its first line's time. */
function rowsOf(lines) {
  const rows = [];
  let size = Infinity;
  for (const line of lines) {
    const n = written(line).length + 1;
    if (size + n > ROW && line[0] !== rows.at(-1)?.at(-1)[0]) { rows.push([]); size = 0; }
    rows.at(-1).push(line);
    size += n;
  }
  return rows;
}

/**
 * Two tabs on one ride or workout: what the other one wrote comes into this one's copy, a line it heard and the mark of one it handed on. @param {object} own @param {object} other the same one, as stored
 */
export function join(own, other) {
  const line = (l) => `${l[0]} ${wordsOf(l)}`;
  const has = new Map(own.lines.filter(wordsOf).map((l) => [line(l), l]));
  for (const l of unsent(other)) if (!has.has(line(l))) own.lines.push(l);
  for (const l of other.lines) if (l[2].sent && has.has(line(l))) has.get(line(l))[2].sent ??= l[2].sent;
  own.lines.sort((a, b) => a[0] - b[0]);
  if (other.of) own.of ??= other.of;
  return own;
}

export class WordsOut {
  /**
   * @param {{log: {all: () => object[], open: object|null, change: (what: () => void) => void, refresh?: () => void}, kind: 'lift'|'ride', storage: Storage, at?: {home: string|null, door?: string},
   *   build?: () => string, fetchImpl?: typeof fetch, now?: () => number, setTimer?: Function}} o log: a record of rides or workouts, each { at, goes, lines: [ms, type, detail][] }
   */
  constructor({ log, kind, storage, safe = new Safe({ kind }), at = WHERE, build = () => 'dev', fetchImpl = (...a) => globalThis.fetch(...a), now = () => Date.now(), setTimer = (f, ms) => { const h = setTimeout(f, ms); h.unref?.(); } }) {
    Object.assign(this, { log, kind, storage, safe, at, build, fetchImpl, now, setTimer, after: 0, turnedAway: null });
    this.going = new Set();
    log.wrote = (w, line) => { if (wordsOf(line) && this.on()) safe.keep({ ...w, of: w.of ?? this.whose() }, line); };
    log.wiped = (w) => safe.wipe(w);
    log.holds = (w) => this.on() && Boolean(this.at.home) && (Boolean(this.door() || this.wasIn()) || !w.thrown && this.now() - w.at < WAIT_MS) && unsent(w).length > 0; // signed out for a week: none of it is pushed out. Discarded with no account: gone
  }

  /** What the record lost when the browser was killed comes back into it, and then all of it may go. Once, as the page opens. @returns {Promise<number>} as tick() */
  async back() {
    const lost = [];
    for (const { about, line } of await this.safe.all()) {
      const w = this.log.all().find((x) => x.at === about.at), has = w?.lines.find((l) => l[0] === line[0] && wordsOf(l) === wordsOf(line));
      if (has?.[2].sent) this.safe.drop(about.at, [line]);
      else if (!has) lost.push({ about, line });
    }
    if (lost.length) {
      this.log.change(() => {
        for (const { about, line } of lost) {
          let w = this.log.all().find((x) => x.at === about.at);
          if (!w) this.log.put(w = { ...about, dropped: 0, lines: [], sets: [] });
          join(w, { lines: [line], goes: true });
        }
      });
    }
    return this.tick({ all: true });
  }

  /** Mark lines of one ride or workout, and let their copy go. @param {{w: object, l: any[]}[]} which @param {string|number} as */
  mark(which, as) {
    if (!which.length) return;
    this.log.change(() => { for (const { l } of which) l[2].sent = as; });
    for (const { w, l } of which) this.safe.drop(w.at, [l]);
  }

  /** With all copying off (devices.html) nothing goes, whatever this switch says. */
  stopped() { return Boolean(this.storage.getItem(K.homeOff)); }

  on() { return this.storage.getItem(K.liftSend) !== 'off' && !this.stopped(); }

  /** @param {boolean} on */
  set(on) {
    if (on) this.keepHere(); // said while it was off
    if (on) this.storage.removeItem(K.liftSend);
    else this.storage.setItem(K.liftSend, 'off');
  }

  /** All that hasn't gone stays on this device for good: said when it was not to go. @param {(w: object) => boolean} [which] */
  keepHere(which = () => true) {
    this.log.refresh?.();
    this.mark(this.log.all().filter(which).flatMap((w) => unsent(w).map((l) => ({ w, l }))), 'off');
  }

  /** Whose words these are: who is signed in here, or was last. @returns {string|null} */
  whose() { return this.door()?.who ?? this.storage.getItem(K.homeWas); }

  /** Is there somewhere for them to go from here: a sign-in that the home still takes? @returns {object|null} */
  door() {
    const me = this.at.home ? signedIn(this.storage) : null;
    return me && me.token !== this.turnedAway ? me : null;
  }

  wasIn() { return Boolean(this.at.home && this.storage.getItem(K.homeWas)); }

  /** Said before a workout: what they say waits here for a sign-in. Also to somebody who never signed in, or a whole workout of remarks goes nowhere and no screen says it (Dec 30). */
  shut() { return Boolean(this.at.home) && this.on() && !this.door(); }

  /**
   * Hand on what can go. Called every little while, so it does nothing in most calls. All at once and not one by one: a page that is closing has no time for the second.
   * @param {{all?: boolean}} [o] all: the page is going or new, or it is over: don't wait, also not after a failed try @returns {Promise<number>} how many rows the account has now
   */
  async tick({ all = false } = {}) {
    if (this.at.home && !this.on()) this.keepHere(); // off is off, also for what was said while it was
    const me = this.at.home ? this.whose() : null;
    if (me) {
      const fresh = this.log.all().filter((w) => !w.of && unsent(w).length);
      if (fresh.length) this.log.change(() => { for (const w of fresh) w.of = me; });
    }
    if (!this.on() || !this.door() || (!all && this.now() < this.after)) return 0;
    this.log.refresh?.(); // another tab may have said some, or handed them on
    this.keepHere((w) => w.of && w.of !== this.door().who); // somebody else's, from before: never into this account
    const due = [], stay = [];
    for (const w of this.log.all()) {
      const own = [];
      for (const l of unsent(w)) void (aboutThem(wordsOf(l)) || isPrivate(wordsOf(l)) ? stay.push({ w, l }) : own.push(l));
      const free = own.filter((l) => !this.going.has(`${w.at}:${l[0]}`));
      if (free.length && (all || w !== this.log.open || this.now() - (w.at + free[0][0]) >= SETTLES_MS)) due.push(...rowsOf(free).map((lines) => ({ w, lines })));
    }
    this.mark(stay, 'stays');
    const did = await Promise.all(due.slice(0, ROWS).map((row) => this.send(row)));
    if (did.includes(false)) {
      this.after = this.now() + RETRY_MS;
      this.setTimer(() => this.tick(), RETRY_MS);
    }
    return did.filter(Boolean).length;
  }

  /** @param {{w: object, lines: any[]}} row @returns {Promise<boolean>} does the account have it? */
  async send({ w, lines }) {
    const { token, person } = this.door(), first = lines[0][0], last = w.at + lines.at(-1)[0];
    const row = { op: 'keep', id: `${this.kind}-${w.at}-${first}`, by: this.kind, text: lines.map(written).join('\n'), said: w.at + first, last, workout: w.at, build: String(this.build()) };
    const keys = new Set(lines.map(([ms]) => `${w.at}:${ms}`));
    for (const k of keys) this.going.add(k);
    try {
      const res = await this.fetchImpl(`${this.at.home}/note`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(row), keepalive: true, credentials: 'omit' }); // keepalive: it goes on when the page closes
      if (res.status === 401) this.turnedAway = token;
      const has = res.ok && (await res.json()).ok === true;
      if (has) {
        this.log.change(() => { // by its time and not by the object: another tab may have written the record anew meanwhile
          for (const l of this.log.all().find((x) => x.at === w.at)?.lines ?? []) if (keys.has(`${w.at}:${l[0]}`) && wordsOf(l)) l[2].sent ??= person;
        });
        this.safe.drop(w.at, lines);
      }
      return has;
    } catch {
      return false;
    } finally {
      for (const k of keys) this.going.delete(k);
    }
  }

  /** What became of the last one's words, for the screen after it. '' when it is off or nothing was said. */
  line() {
    const w = this.log.all().at(-1);
    const said = w?.goes ? w.lines.filter(wordsOf) : [];
    if (!this.on() || !this.at.home || !said.length) return '';
    if (!this.door()) return this.shut() ? NO_DOOR : '';
    const left = said.some((l) => !l[2].sent), stays = said.some((l) => l[2].sent === 'stays');
    return [left ? WAITS : said.some((l) => l[2].sent === this.door().person) ? // of an account since deleted: it holds none of them
      IN_ACCOUNT : '', stays ? STAYS : ''].filter(Boolean).join(' ');
  }
}

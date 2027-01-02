/**
 * The whole report of a workout, on its way to the lifter's private account once the workout is over (ADR 0134): the text Copy report gives, with when the microphone opened, how late each
 * line came and what was done about it. Nothing to tap. The record on the device (buddy-log.ts) is what waits: it is marked (`filed`) only when the account says it has it, so no signal, a
 * closed tab or a lost answer costs another try. One row a workout, all its parts in it, put in place of the one before when there is more to tell.
 *
 * What they say goes as they say it (../words-out.ts), by the same sign-in and the same switch. Left out here, with only a count of all of it: whatever that keeps on the device, every line from
 * while the switch was off, the questions about what hurts, and what Claude answered, which can say any of it again. Of what the microphone heard of the coach itself, or of a noise, only when.
 */
import { aboutHealth, aboutThem } from '../stays.ts';
import { isPrivate } from '../private.ts';
import { normal } from '../talk.ts';
import { STAYS } from '../words-out.ts';
import { HIDDEN, reportText, visits } from './buddy-log.ts';

/** After a try that failed: this long until the next, twice as long after each, and never longer than the second number while the page is open. Our own numbers. */
export const RETRY_MS = 60_000;
export const RETRY_MOST_MS = 30 * 60_000;
/** Bytes up to which a request goes on when the page closes: the browser allows 64 KB for all of them together (fetch keepalive), and the last words go beside it. A longer one that is cut off goes the next time. */
const CLOSING_BYTES = 40_000;
const GIVE_UP_MS = 30_000;
/** Workouts that wait for signal or a sign-in are kept beside the last few, this many. */
export const WAITING = 12;
/** And letters of storage they may take together: the browser gives a page some 5 million for everything. The newest are kept. Our own number. */
const WAITING_SIZE = 1_500_000;
/** A workout that no page here has ended may still be on in another tab: it goes once nothing was added to it for this long. */
export const STILL_ON_MS = 10 * 60_000;

export const FILED = 'Your report is in your account. Nothing to copy.';
export const GOING = 'The report still has to reach your account. It goes by itself.';
export const NO_DOOR = 'You’re signed out, so this report waits on this device. Sign in again and it goes by itself.';
export const TOO_BIG = 'This report is too long to go by itself. Copy it instead.';

/** Nothing but an order: about oneself, and no secret. With any word more ("I'm done, I can't go on") it is a remark like another. */
const ORDER = /^((ok|okay|yes|yeah|alright|all right|wait|hold on|hey|coach) )*((im|i am|i think im) (all |not )?(ready|done|set|finished|good to go)( to go| yet| now)?|(can i (have|get)|i need|give me) (some |a little |a bit )?(more time|a minute|a moment|a second))$/;
/** Words of theirs that stay: the way words-out.ts has it, but for a bare order, since the report is there to show whether it was heard. */
const staysHere = ({ text, sent }) => isPrivate(text) || (!ORDER.test(normal(text)) && (sent === 'stays' || aboutThem(text)));
/** The coach's own words that tell of an answer about what hurts: only a lift that spares it "stays light" (buddy-words.ts restLine, buddy-commands.ts). A light day says the same, and stays too. */
const SPARES = /\blight on purpose\b|\bstays light\b/i;
/** One line of a record as it goes, or null. Of what Claude was asked and said, how long it took and what it cost. */
function lineOut([ms, type, d]: [number, string, Loose]) {
  if (d.text === HIDDEN || d.stays || d.act === 'private' || d.sent === 'off') return null;
  if (type === 'heard') {
    const { text, mine, ...rest } = d, own = ['echo', 'noise'].includes(d.act) ? '' : String(mine ?? text ?? ''); // mine: theirs alone, where the coach was heard in it too
    return !own ? [ms, type, rest] : staysHere({ text: own, sent: d.sent }) ? null : [ms, type, { text: own, ...rest }];
  }
  if (type === 'ask' || type === 'reply') { const { text, notes, ...rest } = d; return [ms, type, rest]; }
  if (type === 'weight' && SPARES.test(d.why)) return [ms, type, { ...d, why: undefined }];
  return ['spoke', 'cut'].includes(type) && (aboutHealth(String(d.text ?? '')) || SPARES.test(d.text)) ? null : [ms, type, d];
}
/** Like any set that ended early and was told (../home/sync.ts HUSH): what ended it isn't said. */
const setOut = ({ cut, unsure, ...set }) => (cut ? { ...set, told: true } : { ...set, ...(unsure !== undefined && { unsure }) });

/** A code said in two breaths is one only when both are read together: neither goes. */
const BREATH_MS = 20_000;
function inTwoBreaths(lines) {
  const talk = lines.filter(([, type, d]) => type === 'heard' && ['talk', 'aside', 'ignore', 'told'].includes(d.act)), words = ([, , d]) => String(d.mine ?? d.text ?? '');
  return new Set(talk.flatMap((l, i) => (i && l[0] - talk[i - 1][0] <= BREATH_MS && isPrivate(`${words(talk[i - 1])} ${words(l)}`) ? [talk[i - 1], l] : [])));
}

/** The parts of one workout without what stays, and how many lines that was. */
export function outOf(parts: Loose[]) {
  let stays = 0;
  const out = parts.map((w) => {
    const both = inTwoBreaths(w.lines), lines = w.lines.map((l) => (both.has(l) ? null : lineOut(l)));
    stays += lines.filter((l) => !l).length;
    return { ...w, sets: w.sets.map(setOut), lines: lines.filter(Boolean) };
  });
  return { parts: out, stays };
}

/** Told apart from the same report made again: by what is in it, not by when it was made or by which version. */
const markOf = (text) => { let h = 5381; for (let i = 0; i < text.length; i += 1) h = (h * 33 + text.charCodeAt(i)) >>> 0; return `${text.length}:${h}`; };
const linesIn = (parts) => parts.reduce((n, w) => n + w.lines.length + w.sets.length + (w.dropped ?? 0), 0);

export class ReportOut {
  declare log: any; declare words: any; declare env: any; declare fetchImpl: any; declare now: any; declare setTimer: any;
  declare onNews: any; declare failed: number; declare after: any; declare over: any; declare going: Promise<boolean>;
  declare again: boolean;
  /**
   * @param o
   *   words: whose sign-in, switch and address these are too; onNews: something became of one
   */
  constructor({ log, words, env, fetchImpl = (...a: Parameters<typeof fetch>) => globalThis.fetch(...a), now = () => Date.now(), setTimer = (f, ms) => { const h = setTimeout(f, ms); h.unref?.(); return h; }, onNews = () => {} }: {log: import('./buddy-log.ts').BuddyLog, words: import('../words-out.ts').WordsOut, env: () => {build: string, userAgent?: string, key?: string|null}, fetchImpl?: typeof fetch, now?: () => number, setTimer?: Function, onNews?: () => void}) {
    Object.assign(this, { log, words, env, fetchImpl, now, setTimer, onNews, failed: 0, after: 0, over: null, going: null, again: false });
    log.quiet = () => !words.on();
    log.waits = (w) => {
      let left = WAITING_SIZE;
      return this.waiting().slice(-WAITING).reverse().filter((parts, i) => (left -= JSON.stringify(parts).length) >= 0 || i === 0).some((parts) => parts.includes(w));
    };
  }

  /** The workouts whose report may go, each as its parts: begun since it goes at all, not somebody else's, and not one that went to an account since deleted: that doesn't go to the next. */
  all() {
    const who = this.words.whose(), door = this.words.door();
    return visits(this.log.all().filter((w) => w.whole)).map((parts) => parts.filter((w) => (!w.of || !who || w.of === who) && (!w.filed || !door || w.filed.person === door.person))).filter((parts) => parts.length);
  }

  /** Is it over? This page or another has ended it, or nobody has been in it for a while. */
  isOver(parts) {
    const w = parts.at(-1);
    if (w === this.log.open) return w.at === this.over;
    return Boolean(w.over) || Math.abs(this.now() - w.at - (w.lines.at(-1)?.[0] ?? 0)) >= STILL_ON_MS;
  }

  /** What would go of one now, and what it is known by. */
  text(parts) {
    const { parts: out, stays } = outOf(parts);
    const text = reportText(out, { ...this.env(), now: this.now() }).replace('\nlines: ', `\nlines kept on the device: ${stays}\nlines: `);
    return { text, sum: markOf(text.slice(text.indexOf('\n## '))) };
  }

  /** Is what the account has of it all there is? 'no': it won't take it. */
  isFiled(parts): 'yes'|'no'|'' {
    const { filed } = parts.at(-1);
    return !filed || filed.sum !== this.text(parts).sum ? '' : filed.big ? 'no' : 'yes';
  }

  /** May it still go from here, now or after a sign-in? Never signed in on this device: nobody knows whose it would be. But for the laptop's own copy of the app, which says before a workout that it waits for the sign-in. */
  may() { return Boolean(this.words.at.home && this.words.on() && (this.words.door() || this.words.wasIn() || this.words.at.door)); }

  waiting() { return this.may() ? this.all().filter((parts) => !this.isFiled(parts)) : []; }

  /** The summary is on the screen: the one still open may go, though the microphone listens on. */
  ended() {
    const w = this.log.open;
    this.over = w?.at ?? null;
    if (w) this.log.change(() => { w.over = true; });
    return this.tick({ all: true });
  }

  /**
   * Hand on what is due: never one that is still going on. @param o all: don't wait after a failed try @returns did the account take one?
   */
  async tick({ all = false }: {all?: boolean} = {}): Promise<boolean> {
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
    const due = this.waiting().filter((parts) => this.isOver(parts));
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

  async send(parts: Loose[]): Promise<'kept'|'big'|'later'> {
    const { token, person } = this.words.door(), { text, sum } = this.text(parts), first = parts[0].at, ats = parts.map((w) => w.at);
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
    this.log.change(() => { for (const w of this.log.all()) if (ats.includes(w.at)) w.filed = { person, sum, ...(said.ok !== true && { big: true }) }; });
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
    if (!parts || !this.may()) return this.words.line();
    return [how === 'no' ? TOO_BIG : how ? FILED : this.words.door() ? GOING : NO_DOOR, parts.some((w) => w.lines.some((l) => l[2].sent === 'stays' && !lineOut(l))) ? STAYS : ''].filter(Boolean).join(' ');
  }
}

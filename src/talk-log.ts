/**
 * What the coach heard and did, each line on the phone the moment it is heard (ADR 0036). The event log and diagnostics never hold words; this one does, so it is
 * separate. The rider's own lines go to their private account by themselves (words-out.ts, ADR 0120); the report leaves only by their tap (talk-report-ui.ts). The last
 * few listening checks and rides are kept, older ones fall off, but never a line that still has to go. The Claude key never goes in, and every string is passed through
 * redact() on the way out as a last guard.
 *
 * The report is text that people can read and a script can parse: a head of "name: value" lines, then one
 * "## " line for each session and one line for each event, as seconds, type and JSON.
 */
import { redact } from './shape.ts';
import { K } from './saved-keys.ts';
import { join, unsent, wordsOf } from './words-out.ts';

export const LOG_KEY = K.talkLog;
/** Sessions kept on the phone (one with what the ride asked in it outlasts newer ones without, up to MOST_SESSIONS), and lines in each: a class that keeps getting through can't fill the storage. */
export const KEEP_SESSIONS = 3;
const MOST_SESSIONS = 8;
export const KEEP_LINES = 400;

/** Never dropped to make room: what the ride's questions showed (quiz.ts, checks.ts). */
const KEPT = new Set(['question', 'rest', 'check', 'screens']);
const hasNote = (s) => s.lines.some(([, type]) => type === 'question' || type === 'check');
/** The newest few, and older ones that hold a question. */
const keepers = (all: Loose[]) => all.filter((s, i) => i >= all.length - KEEP_SESSIONS || hasNote(s)).slice(-MOST_SESSIONS);

/** One ride's or lift's talk, as it is written down: lines: when, what kind, and the rest. goes: its words go with the next report; thrown: of a ride thrown away. */
export type TalkPart = {lines: [number, string, Loose][], kind?: string, at?: number, goes?: boolean, thrown?: boolean, dropped?: number, [more: string]: unknown};

export class TalkLog {
  declare storage: any; declare now: any; declare next: any; declare open: any; declare holds: any; declare wrote: any;
  declare wiped: any; declare begun: Set<any>; declare sessions: any[]; declare raw: any;
  constructor({ storage, now = () => Date.now() }: {storage: ReadsShelf, now?: () => number}) {
    Object.assign(this, { storage, now });
    this.next = null; // a session starts with its first line, so rides with no talk leave nothing
    this.open = null;
    this.holds = () => false; // a ride with something in it still to go out (words-out.ts)
    this.wrote = () => {}; // each line heard on a ride, as it is; and a ride's record taken out by hand, or all of them (words-safe.ts)
    this.wiped = () => {};
    this.begun = new Set(); // begun on this page, by their time: of those this page knows best
    this.sessions = [];
    this.refresh();
  }

  /** Another tab writes in the same place: what it has added comes in, or this page's older copy would wipe it. */
  refresh() {
    const raw = this.storage.getItem(LOG_KEY);
    if (raw === this.raw) return;
    this.raw = raw;
    let kept = null;
    try { kept = JSON.parse(raw); } catch { /* unreadable: start again */ }
    const had = new Map(this.sessions.map((s) => [s.at, s]));
    const all = (Array.isArray(kept) ? kept : []).filter((s) => Array.isArray(s?.lines)).map((s) => {
      const own = had.get(s.at);
      return !own ? s : this.begun.has(s.at) ? join(own, s) : Object.assign(own, s);
    });
    this.sessions = [...all, ...this.sessions.filter((s) => this.begun.has(s.at) && !all.includes(s))];
  }

  all() { return this.sessions.filter((s) => s.kind === 'ride'); }

  /** One that this storage lost. */
  put(s: Loose) { this.sessions = [...this.sessions, s].sort((a, b) => a.at - b.at); }

  /** Change something in a session, whichever page began it. */
  change(what: () => void) {
    this.refresh();
    what();
    this.sessions = this.sessions.filter((s) => !s.thrown || this.holds(s)); // of a ride thrown away, only until its words are gone
    this.save();
  }

  /** Which stay when another begins: one that falls off but has something still to go keeps that alone. */
  room(all: TalkPart[]) {
    const keep = keepers(all);
    return all.filter((s) => keep.includes(s) || this.holds(s)).map((s) => (keep.includes(s) ? s : Object.assign(s, { lines: unsent(s) })));
  }

  begin(kind: 'check'|'ride'|'demo', about: {build?: string, openMic?: boolean}) {
    this.open = null;
    this.next = { kind, at: this.now(), goes: true, ...about }; // goes: said when its words go to the account
  }

  /**
   * A ride starts, or goes on after an update, a closed page or a stop: then in its own session, so a ride is one report. It
   * becomes the newest session, so a mic check in between can't push it out.
   * @param since when this ride began: an older session is another ride's @param why the line that says so
   */
  goOn(kind: 'ride'|'demo', about: {build: string, openMic?: boolean}, since: number = 0, why: 'update'|'resumed' = 'update') {
    this.refresh();
    const own = this.sessions.findLast((s) => s.kind === kind && s.at >= since && !s.thrown);
    if (!own) return this.begin(kind, about);
    if (own.lines.at(-1)?.[1] === 'end') own.lines.pop();
    if (!own.goes) { // begun by a version that kept every word here: those stay, what is said from now on goes
      for (const l of own.lines) if (l[1] === 'heard') l[2].sent = 'off';
      own.goes = true;
    }
    this.sessions = [...this.sessions.filter((s) => s !== own), own];
    [this.open, this.next] = [own, null];
    this.begun.add(own.at);
    return this.add(why, { build: about.build });
  }

  /** @param detail JSON-able; empty values are left out */
  add(type: string, detail: Loose = {}) {
    if (this.next) {
      this.open = { ...this.next, dropped: 0, lines: [] };
      this.next = null;
      this.begun.add(this.open.at);
      this.refresh();
      this.sessions = this.room([...this.sessions, this.open]);
    }
    if (!this.open) return;
    const some = Object.fromEntries(Object.entries(detail).filter(([, v]) => v !== null && v !== undefined && v !== false && v !== ''));
    this.open.lines.push([this.now() - this.open.at, type, some]);
    if (type === 'heard' && this.open.kind === 'ride') this.wrote(this.open, this.open.lines.at(-1));
    if (this.open.lines.length > KEEP_LINES) {
      const waits = this.holds(this.open), i = this.open.lines.findIndex((l) => !KEPT.has(l[1]) && !(waits && !l[2].sent && wordsOf(l)));
      if (i >= 0 || !waits) {
        this.open.lines.splice(Math.max(0, i), 1);
        this.open.dropped += 1;
      }
    }
    this.change(() => {});
  }

  /** The session is over; lines after this belong to none. A session with no lines leaves nothing. */
  end(detail?) {
    if (this.open) this.add('end', detail);
    this.open = this.next = null;
  }

  /** A ride's own sessions: begun between its first second and its last. Past rides keeps them with the ride (ride-keep.ts), however many come after. */
  of(from, to): TalkPart[] {
    return this.sessions.filter((s) => s.kind === 'ride' && s !== this.open && !s.thrown && s.at >= from && s.at <= to);
  }

  /** Take them out: the ride is being discarded. What they said in it still goes to their account. @returns for give() */
  take(from, to): TalkPart[] {
    this.refresh();
    const out = this.of(from, to);
    const left = out.filter((s) => this.holds(s)).map((s) => ({ kind: s.kind, at: s.at, goes: true, thrown: true, dropped: 0, lines: unsent(s) }));
    for (const s of out) if (!left.some((l) => l.at === s.at)) this.wiped(s.at);
    if (out.length) this.#keep([...this.sessions.filter((s) => !out.includes(s)), ...left].sort((a, b) => a.at - b.at));
    return out;
  }

  /** Put them back, in their place. */
  give(sessions: Loose[]) {
    this.refresh();
    const back = new Set(sessions.map((s) => s.at));
    if (sessions.length) this.#keep([...this.sessions.filter((s) => !back.has(s.at)), ...sessions].sort((a, b) => a.at - b.at));
  }

  #keep(sessions) {
    if (!sessions.length) return this.clear();
    this.sessions = sessions;
    return this.save();
  }

  clear() {
    this.wiped();
    this.sessions = [];
    this.open = this.next = this.raw = null;
    this.begun.clear();
    this.storage.removeItem(LOG_KEY);
  }

  save() {
    try {
      const raw = JSON.stringify(this.sessions);
      this.storage.setItem(LOG_KEY, raw);
      this.raw = raw;
    } catch {
      // storage full: the ride's own log matters more, so this one stays in memory until the page closes
    }
  }
}

/** How many lines of each kind, for the "## " line and the screen. */
export function tally(s: Partial<TalkPart>) {
  const heard = s.lines.filter(([, type]) => type === 'heard');
  return {
    heard: heard.length,
    ignored: heard.filter(([, , d]) => d.act === 'ignore').length,
    asked: s.lines.filter(([, type]) => type === 'ask').length,
    spoken: s.lines.filter(([, type]) => type === 'spoke' || type === 'opened').length,
    questions: s.lines.filter(([, type]) => type === 'question').length,
    errors: s.lines.filter(([, type, d]) => (type === 'reply' || type === 'button') && d.error).length,
  };
}

/**
 * How long he waited, from his last word to an answer he could really hear: the middle one, where the time went, how many were
 * cut off, and what got no answer at all (`answered` lines, talk-reply.ts; the parts are the `lag` lines, talk-session.ts). A
 * report from before Dec 23 has only the parts, which left out every answer cut off or never given. */
export function waits(s: Partial<TalkPart>): string {
  const of = (kind) => s.lines.filter(([, type]) => type === kind).map(([, , d]) => d);
  const lag = of('lag');
  const felt = of('answered');
  const heard = felt.length ? felt.filter((d) => !d.none) : lag;
  if (!heard.length && !felt.length) return '';
  const mid = (all, key) => (all.map((d) => d[key] ?? 0).sort((a, b) => a - b)[Math.floor(all.length / 2)] / 1000).toFixed(1);
  const parts = [['phoneMs', 'the phone finishing the line'], ['settleMs', 'making sure of it'], ['thinkMs', 'Claude'], ['turnMs', 'waiting for quiet'], ['voiceMs', 'the voice starting']];
  const went = lag.length ? ` (${parts.map(([k, name]) => `${name} ${mid(lag, k)}`).join(', ')})` : '';
  const cuts = felt.reduce((n, d) => n + (d.cuts ?? 0), 0);
  const none = Object.entries(Object.groupBy(felt.filter((d) => d.none), (d) => d.none)).map(([why, all]) => `${why} ${all.length}`);
  return [
    heard.length ? `answers: ${heard.length}, half within ${mid(heard, 'ms')} s of the last word${went}, slowest ${(Math.max(...heard.map((d) => d.ms)) / 1000).toFixed(1)} s` : 'answers: 0',
    cuts ? `cut off as they began: ${cuts}` : '', none.length ? `no answer: ${none.join(', ')}` : '',
  ].filter(Boolean).join('; ');
}

/**
 * The report as text. Pure.
 * @param env
 *   key: the saved key, only so that it can be taken out if it ever got in; tail: where the new features stand (checks.ts report)
 */
export function reportText(sessions: Partial<TalkPart>[], { build, now, userAgent = '', speechIn = false, openMic = false, key = null, tail = [] }: {build: string, now: number, userAgent?: string, speechIn?: boolean, openMic?: boolean, key?: string|null; tail?: any }) {
  const head = [
    'domestique-talk-report v1',
    `build: ${build}`,
    `made: ${new Date(now).toISOString()}`,
    `phone: ${userAgent}`,
    `speech recognition: ${speechIn ? 'yes' : 'no'}`,
    `open mic: ${openMic ? 'on' : 'off'}`,
    `key saved: ${key ? 'yes' : 'no'}`,
    'lines: seconds since the session began, type, details',
  ];
  const body = sessions.flatMap((s, i) => {
    const n = tally(s);
    return [
      '',
      `## ${i + 1} ${s.kind} at ${new Date(s.at).toISOString()} build ${s.build} open-mic ${s.openMic ? 'on' : 'off'}: heard ${n.heard}, ignored ${n.ignored}, asked Claude ${n.asked}, spoke ${n.spoken}, ${n.questions ? `questions ${n.questions}, ` : ''}errors ${n.errors}${s.dropped ? `, first ${s.dropped} lines dropped` : ''}`,
      ...(waits(s) ? [waits(s)] : []),
      ...s.lines.map(([ms, type, { sent, ...d }]) => `${(ms / 1000).toFixed(1)} ${type} ${JSON.stringify(redact(d))}`),
    ];
  });
  const text = redact(head.concat(body, tail.length ? ['', ...tail] : []).join('\n'));
  return key ? text.split(key).join('[redacted]') : text;
}

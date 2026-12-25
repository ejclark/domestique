/**
 * What the coach heard and did, kept so the rider can send it to whoever is fixing the app (ADR 0036). The event
 * log and diagnostics never hold words; this one does, so it is separate: it lives only in this phone's storage,
 * nothing here sends it anywhere, and it leaves only by the rider's own tap (talk-report-ui.js). The last few
 * listening checks and rides are kept, older ones fall off. The Claude key never goes in, and every string is
 * passed through redact() on the way out as a last guard.
 *
 * The report is text that people can read and a script can parse: a head of "name: value" lines, then one
 * "## " line for each session and one line for each event, as seconds, type and JSON.
 */
import { redact } from './shape.js';
import { K } from './saved.js';

export const LOG_KEY = K.talkLog;
/** Sessions kept on the phone (one with feedback in it outlasts newer ones without, up to MOST_SESSIONS), and lines in each: a class that keeps getting through can't fill the storage. */
export const KEEP_SESSIONS = 3;
const MOST_SESSIONS = 8;
export const KEEP_LINES = 400;

/** Never dropped to make room: the rider's feedback, and what the ride's questions showed (quiz.js, checks.js). */
const KEPT = new Set(['feedback', 'question', 'rest', 'check', 'screens']);
const hasNote = (s) => s.lines.some(([, type]) => type === 'feedback' || type === 'question' || type === 'check');
/** The newest few, and older ones that still hold feedback. @param {object[]} all */
const keepers = (all) => all.filter((s, i) => i >= all.length - KEEP_SESSIONS || hasNote(s)).slice(-MOST_SESSIONS);

export class TalkLog {
  /** @param {{storage: Storage, now?: () => number}} o */
  constructor({ storage, now = () => Date.now() }) {
    Object.assign(this, { storage, now });
    this.next = null; // a session starts with its first line, so rides with no talk leave nothing
    this.open = null;
    try {
      const kept = JSON.parse(storage.getItem(LOG_KEY));
      this.sessions = Array.isArray(kept) ? kept.filter((s) => Array.isArray(s?.lines)) : [];
    } catch {
      this.sessions = [];
    }
  }

  /** @param {'check'|'ride'|'demo'} kind @param {{build: string, openMic: boolean}} about */
  begin(kind, about) {
    this.open = null;
    this.next = { kind, at: this.now(), ...about };
  }

  /**
   * A ride starts, or goes on after an update, a closed page or a stop: then in its own session, so a ride is one report. It
   * becomes the newest session, so a mic check in between can't push it out.
   * @param {'ride'|'demo'} kind @param {{build: string, openMic: boolean}} about
   * @param {number} [since] when this ride began: an older session is another ride's @param {'update'|'resumed'} [why] the line that says so
   */
  goOn(kind, about, since = 0, why = 'update') {
    const own = this.sessions.findLast((s) => s.kind === kind && s.at >= since);
    if (!own) return this.begin(kind, about);
    if (own.lines.at(-1)?.[1] === 'end') own.lines.pop();
    this.sessions = [...this.sessions.filter((s) => s !== own), own];
    [this.open, this.next] = [own, null];
    return this.add(why, { build: about.build });
  }

  /** @param {string} type @param {object} [detail] JSON-able; empty values are left out */
  add(type, detail = {}) {
    if (this.next) {
      this.open = { ...this.next, dropped: 0, lines: [] };
      this.next = null;
      this.sessions = keepers([...this.sessions, this.open]);
    }
    if (!this.open) return;
    const some = Object.fromEntries(Object.entries(detail).filter(([, v]) => v !== null && v !== undefined && v !== false && v !== ''));
    this.open.lines.push([this.now() - this.open.at, type, some]);
    if (this.open.lines.length > KEEP_LINES) {
      this.open.lines.splice(Math.max(0, this.open.lines.findIndex(([, t]) => !KEPT.has(t))), 1);
      this.open.dropped += 1;
    }
    this.save();
  }

  /** The session is over; lines after this belong to none. A session with no lines leaves nothing. */
  end(detail) {
    if (this.open) this.add('end', detail);
    this.open = this.next = null;
  }

  /** A ride's own sessions: begun between its first second and its last. Past rides keeps them with the ride (ride-keep.js), however many come after. @returns {object[]} */
  of(from, to) {
    return this.sessions.filter((s) => s.kind === 'ride' && s !== this.open && s.at >= from && s.at <= to);
  }

  /** Take them out: the ride is being discarded. @returns {object[]} for give() */
  take(from, to) {
    const out = this.of(from, to);
    if (out.length) this.#keep(this.sessions.filter((s) => !out.includes(s)));
    return out;
  }

  /** Put them back, in their place. @param {object[]} sessions */
  give(sessions) {
    if (sessions.length) this.#keep([...this.sessions, ...sessions].sort((a, b) => a.at - b.at));
  }

  #keep(sessions) {
    if (!sessions.length) return this.clear();
    this.sessions = sessions;
    return this.save();
  }

  clear() {
    this.sessions = [];
    this.open = this.next = null;
    this.storage.removeItem(LOG_KEY);
  }

  save() {
    try {
      this.storage.setItem(LOG_KEY, JSON.stringify(this.sessions));
    } catch {
      // storage full: the ride's own log matters more, so this one stays in memory until the page closes
    }
  }
}

/** How many lines of each kind, for the "## " line and the screen. @param {{lines: any[]}} s */
export function tally(s) {
  const heard = s.lines.filter(([, type]) => type === 'heard');
  return {
    heard: heard.length,
    ignored: heard.filter(([, , d]) => d.act === 'ignore').length,
    asked: s.lines.filter(([, type]) => type === 'ask').length,
    spoken: s.lines.filter(([, type]) => type === 'spoke' || type === 'opened').length,
    questions: s.lines.filter(([, type]) => type === 'question').length,
    notes: s.lines.filter(([, type]) => type === 'feedback').length,
    errors: s.lines.filter(([, type, d]) => (type === 'reply' || type === 'button') && d.error).length,
  };
}

/**
 * How long he waited, from his last word to an answer he could really hear: the middle one, where the time went, how many were
 * cut off, and what got no answer at all (`answered` lines, talk-reply.js; the parts are the `lag` lines, talk-session.js). A
 * report from before Dec 23 has only the parts, which left out every answer cut off or never given. @param {{lines: any[]}} s @returns {string}
 */
export function waits(s) {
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
 * @param {object[]} sessions @param {{build: string, now: number, userAgent?: string, speechIn?: boolean, openMic?: boolean, key?: string|null}} env
 *   key: the saved key, only so that it can be taken out if it ever got in; tail: where the new features stand (checks.js report)
 */
export function reportText(sessions, { build, now, userAgent = '', speechIn = false, openMic = false, key = null, tail = [] }) {
  const notes = sessions.reduce((n, s) => n + tally(s).notes, 0);
  const head = [
    'domestique-talk-report v1',
    `build: ${build}`,
    `made: ${new Date(now).toISOString()}`,
    `phone: ${userAgent}`,
    `speech recognition: ${speechIn ? 'yes' : 'no'}`,
    `open mic: ${openMic ? 'on' : 'off'}`,
    `key saved: ${key ? 'yes' : 'no'}`,
    ...(notes ? [`feedback: ${notes} (the lines of type feedback)`] : []),
    'lines: seconds since the session began, type, details',
  ];
  const body = sessions.flatMap((s, i) => {
    const n = tally(s);
    return [
      '',
      `## ${i + 1} ${s.kind} at ${new Date(s.at).toISOString()} build ${s.build} open-mic ${s.openMic ? 'on' : 'off'}: heard ${n.heard}, ignored ${n.ignored}, asked Claude ${n.asked}, spoke ${n.spoken}, ${n.questions ? `questions ${n.questions}, ` : ''}errors ${n.errors}${s.dropped ? `, first ${s.dropped} lines dropped` : ''}`,
      ...(waits(s) ? [waits(s)] : []),
      ...s.lines.map(([ms, type, d]) => `${(ms / 1000).toFixed(1)} ${type} ${JSON.stringify(redact(d))}`),
    ];
  });
  const text = redact(head.concat(body, tail.length ? ['', ...tail] : []).join('\n'));
  return key ? text.split(key).join('[redacted]') : text;
}

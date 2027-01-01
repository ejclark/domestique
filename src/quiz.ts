/**
 * A few short questions during a trainer ride, to see how effort changes the answers (ADR 0054). Eric, Dec 22: "you can
 * detect hey my heart rate's high so you're going to ask me a question and then gauge my ability to respond". The same
 * two easy questions come while he is fresh and again in a hard part, so trouble with the microphone shows up in both
 * and trouble from the effort only in the second. Every other rest gets one question, late, once heart rate is coming
 * down; the rest between stays silent, so the two can be compared, because talking may slow the recovery.
 *
 * His rules: about the ride, easy, never leading. So nothing hints at an answer or says whether one was right, a missed
 * question is written down and not asked again, and silence or "skip" ends the questions for that stretch. Nothing is
 * asked until he has said he is on the trainer. No call to Claude: asking, reading and grading all happen on the phone.
 *
 * On the easy stretches these leave free, a question about a new feature may come (checks.ts, ADR 0058). It is no part of the
 * measurement: it never takes the place of one of these, and none comes in a hard part or a rest being compared.
 *
 * This decides what to ask and when, and keeps what came back; talk-session.ts speaks and listens. Pure: no DOM, no voice.
 */
import { gradeTime, timeSaid, effortSaid, placeSaid, timeChoices, verdictSaid } from './quiz-words.ts';
import { K } from './saved-keys.ts';

/** Asked first, in place of the opening question. Once: a second time was nagging in the warm-up (critics, ADR 0094). */
export const PLACE = 'Are you on the trainer, or out on the road?';
export const ON_TRAINER = "Good. I'll ask a few short ones as you go. Say skip any time, or no more questions.";
export const ON_ROAD = 'Eyes on the road, then. No questions from me.';
export const NO_MORE = 'Okay, no more questions this ride.';
/** The three kinds: one with a right answer on the screen, one only the rider knows, one in his own words. */
export const ASKS = {
  left: 'How long is left in this one?',
  ridden: 'How long have you been riding?', // the same kind, on a ride with no workout
  effort: 'How hard is this, one to ten?',
  open: 'What do you feel most right now?',
};
/** The question beside its answers, where they are tapped. */
export const SHORT = { place: 'Where are you riding?', left: 'Time left in this one?', ridden: 'Ridden so far?', effort: 'How hard, 1 to 10?', open: 'What do you feel most?' };
/** Tapped in one go, each a finger wide. */
const EFFORTS = ['2', '4', '6', '8', '10'];

export const START_MS = 15000;
/** Asked this often, a time it was cut off aside. */
const PLACES = 1;
/** Between two questions in the warm-up, and before the first. */
const FRESH_GAP_MS = 60000;
/** On a ride with no workout: fresh until here, unless it gets hard sooner; from there a steady ride is asked too. */
const FRESH_UNTIL_MS = 600000;
const STEADY_FROM_MS = 1200000;
/** How long an answer is waited for once the question has ended, and the most it may take with words still coming. */
export const WAIT_MS = { place: 20000, left: 14000, ridden: 14000, effort: 14000, open: 18000, check: 16000 };
export const MOST_MS = 30000;
/** Words this recent mean the answer is still on its way. */
const TALKING_MS = 2500;
/** A question, its answer and the coach's next line need this much before the step ends or a cue is due. */
const ROOM_MS = 28000;
const CUE_MS = 18000;
/** A hard part counts from here; a rest is long enough to compare from here, and its heart rate is falling from here. */
const HARD_FROM_MS = 60000;
const REST_MIN_MS = 120000;
export const DROP_BPM = 8;
/** This far into a workout's rest; with no workout, this long easy. */
const REST_ASK = 0.4;
const REST_FROM_MS = 75000;
/** One stretch gets one question, unless it is long. */
const LONG_MS = 480000;
/** A question about a feature stays this far from one of the effort questions in a long steady part. */
const CLEAR_MS = 150000;
/** And this long after any question, its own follow-up aside. */
const AFTER_MS = 90000;
/** A planned step up to this share of FTP, or of max heart rate, is easy enough to talk in: endurance and below (plan.ts). */
const EASY_SHARE = 0.73;
/** After "skip" or silence, no question about a feature for this long. */
const LEFT_ALONE_MS = 900000;
/** Asked again only when one of the coach's own lines cut it off, and only this often. */
const CUTS = 2;
/** Heart rate in a rest is written down this often. */
const BEAT_MS = 5000;
/** And for this long. */
const REST_KEEP_MS = 300000;
/** With no workout, an effort has changed once it has stayed changed this long. */
const SETTLED_MS = 15000;
const KEEP_KEY = K.quiz;
/** A ride picked up again this long after still has its questions. */
const KEEP_FOR_MS = 6 * 3600000;

const sec = (ms) => Math.round(ms / 100) / 10;
const near = (list, ms) => list.reduce((a, b) => (Math.abs(b.ms - ms) < Math.abs(a.ms - ms) ? b : a));

export class Quiz {
  declare storage: KeepsShelf|null; declare trace: any; declare checks: any; declare back: any; declare state: any; declare began: number;
  declare places: any; declare askedAt: number; declare queue: any; declare results: any[]; declare rests: any[];
  declare cuts: any; declare n: any; declare open: any; declare stretch: any; declare rest: any; declare planned: any;
  declare worked: any; declare silenced: any; declare turnAt: any; declare turn: number; declare restN: any;
  declare first: boolean; declare effort: any; declare aloneUntil: number; declare unheard: boolean;
  /** @param o trace: the ride's own report (talk-log.ts); checks: the features to ask about */
  constructor({ storage = null, trace = () => {}, checks = null }: {storage?: KeepsShelf|null, trace?: (type: string, detail: Loose) => void, checks?: import('./checks.ts').Checks|null} = {}) {
    Object.assign(this, { storage, trace, checks });
    this.start(0, { off: true });
  }

  /** @param o off: a practice ride; back: the ride goes on from just now, however short it is (swap.ts) */
  start(now: number, { off = false, back = false }: {off?: boolean, back?: boolean} = {}) {
    this.checks?.start(now, { off });
    Object.assign(this, {
      back,
      state: off ? 'off' : 'ask', // ask: where is he? then on (the trainer) or off
      began: now, places: 0, askedAt: -Infinity,
      queue: { fresh: ['left', 'effort'], work: ['left', 'effort'] },
      results: [], rests: [], cuts: 0, n: 0,
      open: null, // the question waiting for its answer
      stretch: null, // the part of the ride: { phase, kind, at, asked, askedAt, closed, peak, long }
      rest: null, // the rest being written down
      planned: false, worked: false, silenced: false, turnAt: null, turn: 0, restN: 0, first: true,
      effort: 'unknown', aloneUntil: -Infinity, unheard: false, // the last question was only shown, to a rider who had hushed the coach, and went by
    });
  }

  /** Should the coach's other opening lines give way? While a hard part still has a question to come, and in a rest being written down. */
  holds(now: number) {
    if (this.open || (this.state === 'ask' && this.places < PLACES)) return true;
    return this.state === 'on' && ((this.stretch?.phase === 'work' && this.queue.work.length > 0) || Boolean(this.rest && now - this.rest.at <= REST_KEEP_MS));
  }

  /** What part of the ride this is. @param f talkFacts */
  part(f: Loose, effort: 'hard'|'easy'|'unknown'): {phase: string|null, kind: string} {
    if (f.step) return { phase: { warmup: 'fresh', work: 'work', rest: 'rest' }[f.step.kind] ?? null, kind: `${f.step.kind}${f.step.rep ?? ''}` };
    if (this.planned) return { phase: null, kind: 'after' };
    const s = this.stretch;
    if (s && effort === 'unknown') return s;
    if (effort === 'hard') return { phase: 'work', kind: 'hard' };
    if (s?.kind === 'easy' || (s?.kind === 'hard' && s.long)) return { phase: 'rest', kind: 'easy' };
    if (f.elapsedMs < FRESH_UNTIL_MS && !this.worked) return { phase: 'fresh', kind: 'fresh' };
    return f.elapsedMs >= STEADY_FROM_MS ? { phase: 'work', kind: 'steady' } : { phase: null, kind: 'between' };
  }

  /**
   * Once a second, microphone or not: where the ride is, and heart rate through each rest.
   * @param f talkFacts @param talking the rider is
   */
  watch(f: Loose, effort: 'hard'|'easy'|'unknown', now: number, talking: boolean = false) {
    if (this.first) {
      this.first = false;
      this.pickUp(f, now);
    }
    if (this.state === 'off' || f.paused) return;
    this.effort = effort;
    this.planned ||= Boolean(f.step);
    const { phase, kind } = this.part(f, effort);
    if (kind === this.stretch?.kind) this.turnAt = null;
    else {
      this.turnAt ??= now;
      if (f.step || !this.stretch || now - this.turnAt >= SETTLED_MS) this.enter(phase, kind, f, now); // with no workout, a few watts either side of a line is not a new part
    }
    const s = this.stretch;
    s.long ||= now - s.at >= HARD_FROM_MS;
    this.worked ||= s.kind === 'hard' && s.long;
    s.peak = Math.max(s.peak ?? 0, f.hr ?? 0) || null;
    const r = this.rest;
    if (!r) return;
    const t = now - r.at;
    if (talking) r.talked += 1;
    if (f.hr !== null && t <= REST_KEEP_MS && t >= (r.hr.at(-1)?.[0] ?? -Infinity) * 1000 + BEAT_MS) r.hr.push([Math.round(t / 1000), f.hr]);
  }

  /** A new part of the ride. */
  enter(phase, kind, f, now) {
    this.endRest(now);
    this.turnAt = null;
    this.stretch = { phase, kind, at: now, asked: 0, askedAt: -Infinity, closed: false, peak: f.hr, long: false };
    if (phase === 'rest' && (!f.step || f.step.ms >= REST_MIN_MS)) {
      this.rest = { n: this.restN + 1, after: f.step?.rep ?? null, at: now, hr: [], asked: null, talked: 0, quiet: !this.asksIn(this.restN) };
      this.restN += 1; // counted with or without heart rate, or every one would be asked in
    }
  }

  /** Every other rest is asked in, starting with the other one next ride. */
  asksIn(i: number) { return (i + this.turn) % 2 === 0; }

  endRest(now) {
    const r = this.rest;
    this.rest = null;
    if (!r || now - r.at < REST_MIN_MS / 2 || !r.hr.length) return;
    const out = { n: r.n, after: r.after, secs: Math.round((now - r.at) / 1000), askedAtSec: r.asked, quiet: r.quiet, talkedSec: r.talked, hr: r.hr };
    this.rests.push(out);
    this.trace('rest', out);
    this.keep(now);
  }

  /** No line of the coach's is due while the question and its answer take their time. */
  room(f: Loose) {
    if (!f.step) return true;
    const left = f.stepLeftMs;
    return left >= ROOM_MS && [f.step.ms / 2, 60000, 10000].every((at) => left <= at || left - at >= CUE_MS);
  }

  /**
   * The question to ask now, if any. @param f talkFacts @param o for a question about a feature (checks.ts next)
   * @returns id 'try': something to say, with no answer to wait for
   */
  next(f: Loose, now: number, o: {quietMs?: number, hushed?: boolean} = {}): {id: string, text: string, answers: {text: string, ms?: number}[], short?: string}|null {
    if (this.state === 'off' || this.open || f.paused || f.hot || f.choice) return null;
    if (this.state === 'ask') {
      if (this.places >= PLACES) return null;
      if (now - this.began < START_MS || !this.room(f)) return null;
      return { id: 'place', text: PLACE, short: SHORT.place, answers: [{ text: 'Trainer' }, { text: 'Road' }, { text: 'Not now' }] };
    }
    if (!this.room(f)) return null;
    return this.effortAsk(f, now) ?? this.checkAsk(f, now, { ...o, elapsedMs: f.elapsedMs });
  }

  /** One of the few that show what effort does to an answer. */
  effortAsk(f, now) {
    const s = this.stretch;
    if (!s?.phase || s.closed) return null;
    const id = { fresh: () => this.freshAsk(now), work: () => this.workAsk(f, now), rest: () => this.restAsk(f, now) }[s.phase]();
    if (!id) return null;
    const ask = id === 'left' && !f.step ? 'ridden' : id;
    const answers = ask === 'effort' ? EFFORTS.map((text) => ({ text })) : ask === 'open' ? [{ text: 'Not now' }] : timeChoices(this.clock(ask, f), (this.n + this.turn) % 3);
    return { id: ask, text: ASKS[ask], short: SHORT[ask], answers };
  }

  /** One about a new feature, only where it can't touch what the others measure. */
  checkAsk(f, now, o) {
    const s = this.stretch;
    if (!this.checks || !s || this.effort === 'hard' || now < this.aloneUntil) return null;
    if (now - this.askedAt < AFTER_MS && !this.checks.why) return null;
    if (f.step?.kind === 'work' && f.step.band[1] > EASY_SHARE * (f.mode === 'hr' ? f.maxHr : f.ftp)) return null; // an interval, though heart rate alone hasn't noticed yet
    if (s.kind === 'hard' || this.turnAt !== null) return null; // the first easy seconds after an effort: a rest is about to be written down
    if (this.rest && now - this.rest.at <= REST_KEEP_MS) return null; // talking may slow the recovery being written down
    if (s.closed && !this.unheard && now - this.askedAt < LEFT_ALONE_MS) return null;
    if (s.phase === 'fresh' && this.queue.fresh.length && !s.closed) return null;
    const since = now - s.askedAt;
    if (s.phase === 'work' && this.queue.work.length && !s.closed && (since < CLEAR_MS || since > LONG_MS - CLEAR_MS)) return null;
    const c = this.checks.next(now, o);
    return c && { id: c.kind === 'try' ? 'try' : 'check', ...c };
  }

  /** The ride's numbers at a moment, for the report. */
  moment(f, now) {
    const s = this.stretch;
    return { rideSec: Math.round(f.elapsedMs / 1000), watts: f.watts, pct: f.pct, hr: f.hr, hrPct: f.hr && Math.round((f.hr / f.maxHr) * 100), rpm: f.rpm, step: f.step?.name ?? null, inStepSec: Math.round((f.step ? f.step.ms - f.stepLeftMs : now - (s?.at ?? now)) / 1000), leftSec: f.step ? Math.round(f.stepLeftMs / 1000) : null };
  }

  freshAsk(now) { return now - this.askedAt >= FRESH_GAP_MS ? this.queue.fresh[0] : null; }

  workAsk(f, now) {
    const s = this.stretch;
    const [id] = this.queue.work;
    if (!id || (s.asked && now - s.askedAt < LONG_MS) || now - s.at < HARD_FROM_MS) return null;
    if (!f.step) return id;
    const { rep = 1, reps = 1, ms } = f.step;
    const second = this.queue.work.length === 1;
    if (second && rep < Math.min(reps, 3)) return null; // a later one, when he is tired, but not so late that a short ride misses it
    return 1 - f.stepLeftMs / ms >= (reps === 1 && !second ? 0.3 : 0.62) ? id : null;
  }

  /** Once heart rate is on its way down, since talking early is what may hold it up, but while there is still a fall to compare. */
  restAsk(f, now) {
    const s = this.stretch;
    if (!this.rest || this.rest.quiet || s.asked) return null;
    if (f.hr !== null && s.peak - f.hr < DROP_BPM) return null;
    return (f.step ? f.step.ms - f.stepLeftMs >= f.step.ms * REST_ASK : now - s.at >= REST_FROM_MS) ? 'open' : null;
  }

  /** The time a question asks about, now. */
  clock(id, f) { return id === 'ridden' ? f.elapsedMs : f.stepLeftMs; }

  /** It is being said. @param q from next() @param until when the voice should be done, by estimate @param mute only shown */
  asked(q: Loose, f: Loose, now: number, until: number, mute: boolean = false) {
    const s = this.stretch;
    this.n += 1;
    this.askedAt = now;
    if (q.id === 'place') this.places += 1;
    this.open = {
      ...q, n: this.n, at: now, until, ended: null, // ended: when the voice really stopped
      part: q.id === 'place' ? 'start' : q.id === 'check' ? s?.kind : s?.kind === 'steady' ? 'steady' : s?.phase, clock: q.id === 'check' ? null : this.clock(q.id, f),
      now: this.moment(f, now),
      mute: mute || undefined, lines: [], firstAt: null, lastAt: null, gapMs: 0, bits: 0, cue: false,
    };
  }

  /** The voice has stopped. */
  voiceEnded(now: number) { if (this.open) this.open.ended ??= now; }

  /** Words are coming in, finished or not: how soon they came, and the longest hole between them. */
  words(now: number) {
    const o = this.open;
    if (!o) return;
    if (o.ended === null && now < o.until) o.early = true; // it still says the rest: a question cut in half can't be answered
    if (o.lastAt !== null) o.gapMs = Math.max(o.gapMs, now - o.lastAt);
    o.firstAt ??= now;
    o.lastAt = now;
    o.bits += 1;
  }

  /** Another of the coach's lines played. @param over while the question itself was being said */
  cueCame(over: boolean, now) {
    if (!this.open) return;
    if (!over) this.open.cue = true;
    else this.close('cut', now);
  }

  /**
   * A line heard while a question waits. @param o sure: tapped
   * @returns heard: kept, but no answer to this question; null: nothing is waiting
   */
  heard(text: string, { confidence, f, now, tap = false }: {confidence?: number, f: Loose, now: number, sure?: boolean; tap?: boolean }): 'taken'|'heard'|null {
    const o = this.open;
    if (!o) return null;
    o.lines.push([text, confidence > 0 ? Math.round(confidence * 100) / 100 : null]);
    const got = this.read(o, text, f, tap);
    if (!got) return 'heard';
    this.close('answered', now, { by: tap ? 'tap' : 'voice', ...got });
    return 'taken';
  }

  /** Can this be read as an answer to the question waiting? */
  readable(text: string, f: Loose) {
    if (this.open?.id === 'check') return this.open.kind === 'why' || verdictSaid(text) !== null;
    return Boolean(this.open && this.open.id !== 'place' && this.read(this.open, text, f));
  }

  /** @returns the answer as the report keeps it */
  read(o, text, f, tap?): Loose|null {
    if (o.id === 'place') {
      const place = placeSaid(text);
      if (place) Object.assign(this, { state: place === 'trainer' ? 'on' : 'off', silenced: place === 'road' });
      return place && { said: place };
    }
    if (o.id === 'check') { // tapped, it is done; said, he is let finish: tick() ends it
      const verdict = tap && o.kind === 'ask' ? this.checks.verdict(o.check, text) : null;
      return verdict && { said: text, verdict };
    }
    if (o.id === 'open') return null; // his own words, as many as he likes: tick() ends it
    if (o.id === 'effort') {
      const v = effortSaid(text);
      return v && { said: v };
    }
    const clock = this.clock(o.id, f) ?? 0;
    if (tap) {
      const pick = o.answers.find((a) => a.text === text);
      return pick && { said: Math.round(pick.ms / 1000), right: near(o.answers, clock) === pick, offSec: Math.round((pick.ms - clock) / 1000) };
    }
    const time = timeSaid(text);
    if (!time) return null;
    const g = gradeTime(time, o.clock, clock);
    return { said: Math.round(time.ms[0] / 1000), right: g.right, offSec: Math.round(g.offMs / 1000) };
  }

  /** Has it waited long enough? */
  tick(now: number, f: Loose): 'answered'|'gave-up'|null {
    const o = this.open;
    if (!o) return null;
    const from = o.ended ?? o.until;
    const talking = o.lastAt !== null && now - o.lastAt < TALKING_MS;
    const ending = f.step && o.id !== 'place' && f.stepLeftMs < 11000;
    const done = (o.id === 'open' || o.id === 'check') && o.lines.length > 0;
    if (!ending && ((!done && now - from < WAIT_MS[o.id]) || (talking && now - from < MOST_MS))) return null;
    const said = o.lines.map(([t]) => t).join('. ');
    if (done) this.close('answered', now, { by: 'voice', said, ...(o.id === 'check' && o.kind === 'ask' && { verdict: verdictSaid(said) }) });
    else this.close(o.lines.length || o.bits ? 'unclear' : 'missed', now);
    return done ? 'answered' : 'gave-up';
  }

  /** "Skip", "not now", or no more at all. */
  skip(now: number, { all = false }: {all?: boolean} = {}) {
    const place = this.open?.id === 'place';
    const follow = this.open?.kind === 'why';
    const about = this.open?.id === 'check'; // the effort questions still come
    this.close('skipped', now);
    if (!follow) this.aloneUntil = now + LEFT_ALONE_MS; // "not now" to a follow-up is only about that
    if (this.stretch && !about) this.stretch.closed = true;
    if (!all && !place) return this.keep(now);
    Object.assign(this, { state: 'off', silenced: all });
    this.trace('questions-off', { why: all ? 'no more questions' : 'not now' });
    this.keep(now);
  }

  /** The question is over: write it down. */
  close(result: 'answered'|'unclear'|'missed'|'skipped'|'cut'|'other', now: number, got: Loose = {}) {
    const o = this.open;
    if (!o) return;
    this.open = null;
    const from = o.ended ?? Math.min(o.until, now);
    if (o.id === 'check') {
      if (result === 'missed') this.aloneUntil = now + LEFT_ALONE_MS;
      this.checks.closed(o, result, got, now, { firstSec: got.by === 'voice' && o.firstAt !== null ? sec(o.firstAt - from) : null, mute: o.mute, cue: o.cue, part: o.part, ...o.now });
      return this.keep(now);
    }
    const s = this.stretch;
    const words = o.lines.map(([t]) => t).join(' ').split(/\s+/).filter(Boolean).length;
    const out = {
      n: o.n, id: o.id, part: o.part, result, ...got, truthSec: o.id === 'left' || o.id === 'ridden' ? Math.round(o.clock / 1000) : null,
      firstSec: got.by === 'tap' || o.firstAt === null ? null : sec(o.firstAt - from), doneSec: got.by ? sec(now - from) : null,
      early: o.early, mute: o.mute, cue: o.cue, words: words || null, pieces: o.lines.length || null, bits: o.bits || null, gapSec: o.gapMs ? sec(o.gapMs) : null,
      lines: o.lines.length ? o.lines : null, voiceEnd: o.ended === null ? 'estimated' : null, ...o.now,
    };
    this.trace('question', out);
    if (result === 'cut' && this.cuts < CUTS) {
      this.cuts += 1;
      if (o.id === 'place') this.places -= 1;
      return; // never heard whole, so it may be asked again later
    }
    this.results.push(out);
    if (o.id !== 'place') {
      this.queue[s?.phase]?.shift();
      if (s) Object.assign(s, { asked: s.asked + 1, askedAt: now });
      if (this.rest && o.part === 'rest') this.rest.asked = Math.round((o.at - this.rest.at) / 1000);
      this.unheard = result === 'missed' && Boolean(o.mute);
      if (result === 'missed' && s) s.closed = true; // silence ends the questions for this stretch
    }
    this.keep(now);
  }

  /** The ride is over. */
  stop(now: number) {
    this.close('cut', now);
    this.endRest(now);
    this.keep(now);
    this.checks?.stop();
  }

  /** Kept on this phone, so a ride the page closed on goes on without asking everything again. */
  keep(now) {
    const { state, queue, rests, n, places, planned, worked, silenced, turn, restN, aloneUntil } = this;
    const results = this.results.map(({ lines, ...r }) => (r.id === 'open' ? { ...r, said: null } : r)); // his words stay in the report alone
    try {
      this.storage?.setItem(KEEP_KEY, JSON.stringify({ at: now, state, queue, results, rests, n, places, planned, worked, silenced, turn, restN, aloneUntil }));
    } catch {
      // storage full: the ride matters more
    }
  }

  /** A ride already under way when the page starts watching is the one it left; else a new one. */
  pickUp(f, now) {
    let was = null;
    try {
      was = JSON.parse(this.storage?.getItem(KEEP_KEY) ?? 'null');
    } catch {
      // unreadable: start clean
    }
    if (this.state !== 'off' && was && (this.back || f.elapsedMs > HARD_FROM_MS) && now - was.at < KEEP_FOR_MS) {
      Object.assign(this, was, { askedAt: now, cuts: 0, aloneUntil: was.aloneUntil ?? -Infinity });
      this.checks?.resume();
    } else this.turn = was ? 1 - (was.turn ?? 0) : 0;
  }
}

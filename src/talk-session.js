/**
 * One ride's conversation: takes what the rider said, answers from the ride or asks Claude, and speaks when the
 * coach is not already speaking (ADR 0036). Safety first: the coach's own cues cut in on an answer, answers wait
 * for the coach, and near max heart rate there is no chat, only easing off. Then the rider: at their first words the
 * coach stops talking (words()), cues wait until they have finished (riderTalking()), what wasn't answered still goes
 * along with the next question, and feedback is written down whole (talk-notes.js).
 */
import { understand, answer, hotLine, judge, canAnswer, isDialogue, normal, EchoGuard, MIN_CONFIDENCE } from './talk.js';
import { Starter, isLater, isYes } from './talk-starter.js';
import { Note, opensNote, asksNoted, endsNote, addsMore, GOT_IT, NO_NOTE, TAKING, NOTE_MORE_MS } from './talk-notes.js';
import { Quiz, ON_TRAINER, ON_ROAD, NO_MORE } from './quiz.js';
import { isSkip, endsQuiz, forTheCoach, verdictSaid } from './quiz-words.js';
import { quizLines } from './quiz-lines.js';
import { Filing, isKeep, isScrap, HOW, KEPT, SCRAPPED } from './note-filing.js';
import { wantsBack } from './hush.js';
import { wantsUpdate } from './swap.js';
import { Reply, OWED_MS } from './talk-reply.js';
import { askRequest, factsLine, costUsd, WHY, KEEP } from './talk-claude.js';

/** An answer waits this long for its turn. Behind a line of the coach's own it waits longer (OWED_MS): a rest's first line alone takes ten seconds. After that it is written for him to read. */
export const ANSWER_WAIT_MS = 8000;
/** Calls to Claude in one ride: a ceiling on cost, wide enough for a conversation. */
export const MAX_CALLS = 160;
/** Of those, calls the open mic may start by itself. */
export const MAX_OPEN = 120;
/** After a line that wasn't for the coach, the open mic waits this long before asking Claude about another. */
export const OPEN_GAP_MS = 8000;
/** What becomes of a line that the coach answers aloud. */
const ANSWERED = new Set(['answer', 'claude', 'merge', 'setting']);
/** The rider asking about themselves, which a class doesn't: no waiting out that gap, or the answer comes with a later question. */
const OWN_ASK = /\b(should|can|could|do|did|am|was|will|would) i\b/;
/** After the coach's question the next few lines are taken as the answer, a class talking over it included. */
const ANSWER_TRIES = 3;
/** The rider is still talking this long after words last came in. */
export const TALK_GAP_MS = 1500;
/** An answer needs less quiet: the line is in, so the phone has already waited for silence. This much since the last word came in, or TALK_GAP_MS after a line that stops short ("and", "because"). */
export const ANSWER_GAP_MS = 600;
/** A line that ends like this isn't finished. */
const TRAILS_OFF = /\b(and|but|or|so|because|cause|cuz|then|if|when|while|than|to|the|a|an|my|your|of|for|with|at|in|um|uh|er|hmm|like)$/;
/** Talk with no longer gap than this is one stretch; a stretch longer than CLASS_MS is a class, so cues stop waiting. */
const STRETCH_GAP_MS = 4000;
export const CLASS_MS = 20000;
/** An answer waits for the rider to stop as long as for the coach's own voice (ANSWER_WAIT_MS); in a class that talks on and on, this long. */
export const POLITE_MS = 4000;
/** Lines that weren't for the coach came in while the answer was on its way, so other people are talking and may never stop: this long. */
export const OTHERS_MS = 2000;
/** Words that came in are still on their way to being a line for this long. */
const UNREAD_MS = 3000;
/** Tapped to talk: the coach keeps quiet this long for the first word, and a line that ends within the longer time is the one they tapped for. */
const TAPPED_MS = 5000;
const TAPPED_LINE_MS = 30000;
/** The rider's words stopped an answer he had hardly heard: this long after it, he hears it even if somebody still talks. */
const REPAY_MS = 6000;
/** A line this soon after the last may be the rest of it. */
const GASP_MS = 6000;
/** "Hello?", alone: in a talk already under way it asks whether anybody is there. */
const LONE_HELLO = /^(hello ?)+$/;
/** Waiting for its turn, the coach looks this often. */
const LOOK_MS = 100;
const NOTE_LOOK_MS = 200;
/** The rider goes on while Claude thinks: ask again with all of it, this many times at most. */
const MOST_AGAIN = 3;
/**
 * Answering sooner can cost calls on the rider's key that waiting would have saved: two in one stretch of talk, as he was
 * told. After this many calls in a stretch the coach waits for quiet as it does with a cue (TALK_GAP_MS), and asks once.
 */
const HURRIED = 3;
/** This many times in a row stopped by words that weren't for the coach: it's a class, so it finishes its lines again. */
const WRONG_CUTS = 2;
/** A question that is only shown is read in this long, then its answers come up. */
const READ_MS = 4000;
/** An answer that is only on the screen stays there this long before the coach's own next question may take its place. A design choice. */
const TO_READ_MS = 8000;
/** The coach's last words can reach the microphone this long after they were said. */
const OFFER_TAIL_MS = 900;
/** An answer that has only just begun came in a pause for thought when the rider goes on: one word stops it. */
const JUST_SAID_MS = 1500;
/** Words that stop the coach at once, alone. */
const STOP_WORDS = /^((coach|domestique|ok|okay|please|no|oh) )*(stop|wait|quiet|hold on|hang on|one sec\w*|feedback|hey|pause)\b/;
/** Hushed, only a line that names the coach is worth a call to Claude: the rider reads that answer, a class's nobody. */
const NAMED = /\b(coach|domestique)\b/;
/** A line that starts by calling the coach. */
const CALLED = /^((hey|hi|hello|ok|okay|so|and) )*(coach|domestique)\b/;
/** Lines passed over that go along with the next question, how old they may be, and how old to join a note. */
const ASIDES = 6;
const ASIDE_MS = 120000;
const ASIDE_NOTE_MS = 45000;
export const AT_CEILING = `That was ${MAX_CALLS} questions to Claude this ride, so I'll stick to your numbers now.`;

const round = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);

export class Talk {
  /**
   * @param {{director: object, facts: () => object|null, getKey: () => string|null, ask: (key: string, req: object) => Promise<object>,
   *   show?: (text: string, state: 'thinking'|'answer'|'error') => void, busy?: () => boolean, playing?: () => boolean,
   *   note?: (type: string, detail?: object) => void, trace?: (type: string, detail?: object) => void, now?: () => number, setTimer?: Function, clearTimer?: Function}} o
   *   settings: the few settings open to voice (voice-settings.js), or none; outbox: feedback on its way out (send-note.js); without one a note stays in the report; storage: where the ride's questions are kept through a closed page (quiz.js); checks: the new features they may ask about (checks.js)
   *   onHush: the rider said to hush (true) or to talk again (false); whether they have is `director.hushed` (hush.js)
   *   onUpdate: the rider said to update; true when a newer version was on offer and is going in (update-note.js)
   *   busy: is the phone's voice really still playing? playing: the same, to stop it; by the director's estimate when
   *   not given. note: the ride's event log, never the words. trace: the
   *   rider's own report (talk-log.js), with the words, kept on this phone
   */
  constructor({ director, facts, getKey, ask, settings = null, outbox = null, storage = null, checks = null, onHush = () => {}, onUpdate = () => false, show = () => {}, busy = () => false, playing, note = () => {}, trace = () => {}, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (h) => clearTimeout(h) }) {
    Object.assign(this, { director, facts, getKey, ask, settings, onHush, onUpdate, show, busy, note, trace, now, setTimer, clearTimer });
    this.playing = playing ?? (() => now() < director.until);
    this.live = false;
    this.echo = new EchoGuard({ now });
    this.starter = new Starter();
    this.quiz = new Quiz({ storage, trace, checks });
    this.reply = new Reply({ trace, now, setTimer }); // what he asked and hasn't heard an answer to
    this.notes = null; // the note being taken
    this.spend = { calls: 0, open: 0, usd: 0 };
    this.filing = outbox && new Filing({ outbox, trace, now, setTimer, clearTimer, unsay: () => this.unsaid('fixing the note'), free: () => !this.pending && !this.asking && !this.notes, shorten: (req) => this.shorten(req), say: (text, after) => (!this.live ? after(false) : this.parkNote() ? this.say(() => KEPT) : this.say(() => text, { after })) });
  }

  /**
   * Hushed, a note can't be heard read back, and only what was heard may go public: one still on its way waits for a
   * look after the ride, whether the hush came before the note, while it was summed up, or over the read-back.
   * @returns {boolean} was there one?
   */
  parkNote() {
    if (!this.director.hushed || !this.filing?.open || this.filing.open.heard) return false;
    this.filing.stop();
    return true;
  }

  /** The small call that turns a note into one line, on the same meter as the rest. @param {object} req */
  async shorten(req) {
    const key = this.getKey();
    if (!key || this.spend.calls >= MAX_CALLS) return {};
    this.spend.calls += 1;
    const r = await this.ask(key, req);
    this.spend.usd += costUsd(r.usage);
    return r;
  }

  /** Too hard an effort for a question back? */
  busyLegs() { return Boolean(this.facts()?.hot) || this.starter.effortOf(this.facts() ?? {}, this.now()) === 'hard'; }

  /** A new ride: nothing carried over from the last one. @param {{quiz?: boolean, back?: object|null}} [o] quiz: ask the ride's few questions (quiz.js); back: it is the ride of a moment ago, with what keep() gave (swap.js) */
  start({ quiz = false, back = null } = {}) {
    this.live = true;
    this.history = [];
    this.asking = false;
    this.more = null;
    this.ride = {}; // a late reply from the last ride is not this ride's
    this.spend = { calls: 0, open: 0, usd: 0 };
    this.skips = 0; // open-mic lines in a row that weren't for the coach
    this.openAt = -Infinity;
    this.asides = []; // { text, at }: heard, but not taken as meant for the coach
    this.riderAt = this.talkFrom = -Infinity; // words that aren't the coach's: the last, and where this stretch began
    this.unread = false; // words are in, and their line isn't yet
    this.trailing = false; // the last line stopped short
    this.others = false; // lines nobody meant for the coach came in while an answer was on its way
    this.stretch = { from: null, calls: 0 }; // calls to Claude since this stretch of talk began
    this.turn = null; // the call to Claude whose answer counts
    this.lag = null; // the parts of the wait for the answer being worked out (began)
    this.voiced = null; // that answer, given to the phone's voice and not started yet
    this.tappedAt = -Infinity; // the rider tapped to talk, and hasn't been heard since
    this.lastLine = { text: '', at: -Infinity };
    this.cut = null; // the line the rider's words stopped: { text, at }
    this.wrongCuts = 0;
    this.firm = null;
    this.answeredAt = -Infinity;
    this.notes = null;
    this.noted = { n: 0, at: -Infinity, text: '' };
    this.unwellAt = -Infinity; // they said they feel faint, or have chest pain
    this.reply.start();
    this.cutOff = false; // Claude can't be reached, and he has been told
    this.starter.start(this.now());
    this.quiz.start(this.now(), { off: !quiz, back: Boolean(back) });
    this.settings?.start();
    this.filing?.start(back?.note);
    if (Number.isFinite(back?.noted?.n)) this.noted = back.noted;
    if (Number.isFinite(back?.spend?.calls)) this.spend = back.spend; // one ceiling a ride, however often it is updated
    if (Array.isArray(back?.history)) this.history = back.history;
  }

  /** What this conversation holds, for a page that goes on with it. */
  keep() {
    return { noted: this.noted, spend: this.spend, history: this.history, note: this.filing?.carry() ?? null };
  }

  /**
   * A setting changed, a lap marked or the last of those undone, all on the phone (voice-settings.js, ADR 0039): Claude
   * never sees these lines. Near max heart rate a setting waits, because the only thing to say then is to ease off.
   * @param {string} text @param {{confidence?: number, onPurpose?: boolean}} [o] @returns {string|null} what was done, or null: not ours
   */
  setting(text, { confidence, onPurpose = false } = {}) {
    const r = this.settings?.take(text, { now: this.now(), confidence, onPurpose, hold: Boolean(this.facts()?.hot) });
    if (!r) return null;
    this.heeded();
    this.starter.heard(text, this.now());
    if (r.held) this.say(() => hotLine(this.facts()) || 'Say that again now.');
    else if (r.say) this.say(() => r.say, { setting: true });
    else this.unsaid('a newer answer');
    return r.did;
  }

  stop() {
    if (this.live) this.quiz.stop(this.now());
    this.unsaid('the ride ended');
    this.closeNote({ quietly: true });
    this.filing?.stop();
    this.live = false;
    this.ride = null;
  }

  /**
   * Words are coming in, finished or not. If they aren't the coach's own, the rider is talking: whatever the coach is
   * saying stops, unless heart rate is near max. A class can do that too, so after two cuts in a row by words that
   * turned out not to be for the coach, it finishes its lines until the rider talks to it again.
   * On a computer the line has the coach's own words in it too, so only the rider's part counts (two-voices.js).
   * @param {string} line @param {boolean} [overCoach] the coach was speaking during this line
   */
  words(line, overCoach = true) {
    this.offerOver();
    if (!this.live || !normal(line)) return;
    if (this.quiz.open ? this.quizEcho(line, { part: true }) : overCoach ? !this.joinedIn(line) : this.echo.isEcho(line)) return;
    const text = overCoach && !this.quiz.open ? this.echo.rider(line) || line : line;
    const now = this.now();
    const stop = STOP_WORDS.test(normal(text));
    if (stop && now - (this.cut?.at ?? -Infinity) < REPAY_MS) { // "coach", which cut it off, and then "stop"
      this.cut.stop = true;
    }
    if (stop) this.reply.stop(); // also for an answer that waits to come back behind a cue
    if (now - this.riderAt > STRETCH_GAP_MS) this.talkFrom = now;
    this.riderAt = now;
    this.unread = true;
    if (this.quiz.open) {
      this.quiz.words(now);
      if (!STOP_WORDS.test(normal(text))) return; // three seconds to say, and useless cut in half
    }
    const words = normal(text).split(' ').length;
    const { giving } = this.reply;
    if (giving?.by === 'tap' && giving.text === this.director.line?.text && !stop && !understand(text) && !NAMED.test(normal(text))) return; // he tapped for this one: a room's talk doesn't take it away
    if (this.firm && this.firm === this.director.line?.text && !STOP_WORDS.test(normal(text))) return; // cut for nothing once already
    if (this.director.hushed || this.wrongCuts >= WRONG_CUTS || (words < 3 && !this.wentOn(text) && !STOP_WORDS.test(normal(text))) || this.facts()?.hot) return;
    const cut = this.director.hush?.(this.playing());
    if (!cut) return;
    this.cut = { text: cut, at: now, stop };
    this.trace('stopped', { text: cut, why: 'you started talking' });
    if (this.reply.cut(cut, { stop })) this.repay(now);
  }

  /**
   * An answer was cut off before the rider got anything out of it. Once he has finished, and nothing newer is on its way, he
   * hears it after all: words that came late, or were nothing, must not cost him the answer. @param {number} since
   * @param {(() => string)|null} [line] a cue cut it off: how to work it out again, for after the cue
   */
  repay(since, line = null) {
    const { owed } = this.reply;
    const look = () => {
      if (!this.live || !owed || this.reply.owed !== owed) return; // a newer answer, or a note, took its place
      const busy = this.asking || this.pending || this.notes || this.quiz.open || this.filing?.open?.making || (line && (this.busy() || this.now() < this.director.until));
      if (busy || (this.midLine(UNREAD_MS) && this.now() - since < REPAY_MS)) return void this.setTimer(look, LOOK_MS);
      const again = this.reply.again();
      const text = () => hotLine(this.facts()) || line?.() || owed.text; // worked out again where it can be: a cue may have changed the step
      if (!again) return void this.toRead(text()); // too late to say, not too late to read
      this.cut = null;
      this.firm = text(); // to its end this time, unless he says stop
      this.say(text, { again: true, by: again.by });
    };
    this.setTimer(look, LOOK_MS);
  }

  /**
   * A word or two just as an answer begins: the rider going on after a pause for thought. Not when it could be the coach's own
   * first words, garbled on their way back (one starts with the same letter); then it takes three, as ever. @param {string} text
   */
  wentOn(text) {
    if (this.now() - this.answeredAt > JUST_SAID_MS) return false;
    const first = new Set(normal(this.director.line?.text ?? '').split(' ').slice(0, 5).map((w) => w[0]));
    return !normal(text).split(' ').some((w) => first.has(w[0]));
  }

  /** The rider's own words in a line that may be the coach's: all of it, or enough of its end. @param {string} line */
  joinedIn(line) {
    const mine = this.echo.rider(line);
    return this.echo.joined(line) || mine === line || STOP_WORDS.test(normal(mine));
  }

  /** The rider tapped to talk: the coach stops, holds its cues for the first word, and takes the next line as meant for it. */
  attend() {
    if (!this.live) return;
    this.tappedAt = this.now();
    if (this.facts()?.hot) return;
    this.unsaid('you tapped to talk');
    this.reply.cut(this.director.hush?.(this.playing()) ?? null, { stop: true }); // he has something else to say: the old answer is let go
    this.reply.stop();
  }

  /** Should the coach hold its cues? Never near max heart rate. */
  riderTalking() {
    if (!this.live || this.facts()?.hot) return false;
    if (this.notes) return true;
    const now = this.now();
    if (now - this.tappedAt < TAPPED_MS) return true;
    return now - this.riderAt < TALK_GAP_MS && now - this.talkFrom < CLASS_MS;
  }

  /**
   * Is somebody in the middle of a line? Shorter than riderTalking(), which holds back cues nobody asked for: an answer
   * is wanted, and once the line is in there is nothing more to wait for.
   * @param {number} [unreadMs] words with no line yet: how long to wait for it
   */
  midLine(unreadMs = TALK_GAP_MS) {
    if (!this.live || this.facts()?.hot) return false;
    if (this.notes) return true;
    const now = this.now();
    if (now - this.tappedAt < TAPPED_MS) return true;
    if (now - this.talkFrom >= CLASS_MS) return false;
    return now - this.riderAt < (this.unread ? unreadMs : this.trailing || this.patient() ? TALK_GAP_MS : ANSWER_GAP_MS);
  }

  /** Wait until the rider has finished, the line still being written down included, so what is said next answers all of it. Other people never finish, so they get a moment. @param {object} turn */
  heardOut(turn) {
    const since = this.now();
    return new Promise((done) => {
      const look = () => (this.turn === turn && this.midLine(UNREAD_MS) && !(this.others && this.now() - since >= OTHERS_MS) ? this.setTimer(look, LOOK_MS) : done());
      look();
    });
  }

  /** Enough calls in this stretch of talk: no more hurry until they have been quiet for a while. */
  patient() {
    return this.stretch.from === this.talkFrom && this.stretch.calls >= HURRIED;
  }

  /** May words that have stopped growing be taken before the phone has finished the line? Not from a class: every line it is quicker by costs a call. @param {string} text */
  soon(text) {
    return NAMED.test(normal(text)) || (this.skips < WRONG_CUTS && this.now() - this.talkFrom < CLASS_MS);
  }

  /** The same line came in twice, so no other is on its way. */
  same() {
    this.unread = false;
  }

  /**
   * A line that may get an answer: the parts of the wait start here (`lag` in the report, ADR 0036).
   * @param {{grew: number, final: number|null, passed: number}} [when] as the microphone had it (talk-listen.js); a tap has none
   */
  began(when) {
    this.lag = when ? { from: when.grew, final: when.final, heard: when.passed, thinkMs: 0 } : null;
    this.others = false;
  }

  /** The phone's voice has started on this line: that ends the wait, and the report gets its parts. @param {string} text */
  started(text) {
    const v = this.voiced;
    if (!v || v.text !== text) return;
    this.voiced = null;
    const now = this.now();
    const final = v.final ?? v.heard;
    this.trace('lag', { ms: now - v.from, phoneMs: final - v.from, settleMs: v.heard - final, thinkMs: v.thinkMs, turnMs: Math.max(0, v.saidAt - v.heard - v.thinkMs), voiceMs: now - v.saidAt, by: v.claude ? 'claude' : 'phone', asks: v.asks, others: v.others });
  }

  /** The line that stopped the coach wasn't for it after all: say it again, once. */
  notMine() {
    const { cut } = this;
    this.cut = null;
    if (!cut || cut.stop) return; // told to stop: that was for the coach, whatever became of the line
    this.wrongCuts += 1;
    if (this.reply.owed) return; // it comes back by itself (repay)
    if (this.telling === cut.text) return; // whoever gave that line hears it was cut, and says it again
    if (this.now() - cut.at < ANSWER_WAIT_MS && !this.pending && !this.director.held) {
      this.firm = cut.text; // to its end this time, unless the rider says stop
      this.say(() => cut.text, { reply: false });
    }
  }

  /** Start writing down. @param {string} text the first line, or '' @param {{more?: boolean}} [o] more: adding to the last one,
   * so a tick says it is kept and not another "Got it" */
  openNote(text, { more = false } = {}) {
    const now = this.now();
    this.quiz.close('other', now);
    this.unsaid('taking notes');
    this.director.hush?.(this.playing());
    this.cut = null;
    this.more = null;
    const before = this.asides.filter((a) => now - a.at < ASIDE_NOTE_MS).map((a) => a.text);
    this.asides = [];
    this.notes = new Note({ at: now, saidAt: this.riderAt, ride: factsLine(this.facts()), before });
    this.notes.more = more;
    this.reply.drop();
    this.director.tone?.('tick');
    this.show(TAKING, 'thinking');
    this.addNote(text, now);
    const look = () => {
      if (!this.notes) return;
      if (this.notes.over(this.now(), this.riderAt)) this.closeNote();
      else this.noteTimer = this.setTimer(look, NOTE_LOOK_MS);
    };
    this.noteTimer = this.setTimer(look, NOTE_LOOK_MS);
  }

  /** "Scrap that" while still talking: none of it is kept. */
  scrapNote() {
    this.clearTimer(this.noteTimer);
    this.notes = null;
    this.starter.heard('', this.now());
    if (!this.filing?.open || !this.aboutNote('scrap that')) this.say(() => SCRAPPED);
  }

  addNote(text, now = this.now()) {
    if (isScrap(text)) return this.scrapNote();
    if (text) this.notes.add(text, now);
    if (text && endsNote(text)) this.closeNote();
  }

  /** The rider has finished: keep it, and say so. @param {{quietly?: boolean}} [o] */
  closeNote({ quietly = false } = {}) {
    const note = this.notes;
    if (!note) return;
    this.clearTimer(this.noteTimer);
    this.notes = null;
    const now = this.now();
    const empty = note.bare && !note.before.length;
    if (!empty) {
      const e = note.entry();
      this.noted = { n: this.noted.n + 1, at: now, text: e.text };
      this.trace('feedback', { n: this.noted.n, ...e });
      this.history = [...this.history, { said: `(Feedback for the people building the app, already written down in the report:) ${e.text}`, reply: GOT_IT }].slice(-KEEP);
    }
    this.starter.heard('', now);
    if (this.filing && !empty && this.director.hushed && !quietly) {
      this.file(note, true);
      return this.say(() => KEPT);
    }
    if (this.filing && !empty) return this.file(note, quietly);
    if (note.more && !empty) this.director.tone?.('tick');
    else if (!quietly) this.say(() => (empty ? NO_NOTE : GOT_IT));
  }

  /** One point out of a note, said back and sent (note-filing.js); its full words are in the report by now. */
  file(note, quietly) {
    const e = note.entry();
    const pointing = normal(e.text).split(' ').length <= 6; // "log that as feedback": the point was made just before
    const words = pointing && e.before ? `${e.before}. ${e.text}` : e.text;
    if (quietly) return void this.filing.outbox.addAll(words);
    this.director.tone?.('tick');
    this.filing.take(words, { quiet: this.busyLegs(), more: note.more });
  }

  /**
   * About the feedback just said back? @param {string} text @param {{confidence?: number}} [o] @returns {string|null} what was done
   */
  aboutNote(text, { confidence } = {}) {
    if (!this.filing?.listening()) return null;
    if (confidence > 0 && confidence < MIN_CONFIDENCE) { // barely heard: enough to stop a line going public, not to throw it away
      if (!this.filing.open || !isScrap(text)) return null;
      this.filing.holdBack('scrap that, barely heard');
      return 'held back: scrap that, barely heard';
    }
    if (isScrap(text)) this.director.hush?.(this.playing()); // no need to hear the rest of it
    const did = this.filing.heard(text, { quiet: this.busyLegs(), plain: !understand(text) && !opensNote(text) });
    if (!did) return null;
    this.heeded();
    this.starter.heard(text, this.now());
    return did;
  }

  /**
   * A ready-made answer, tapped (talk-canned.js): the same as saying it, with a tick to say it landed.
   * @param {string} text
   */
  tapped(text) {
    if (!this.live) return undefined;
    const now = this.now();
    const asked = this.starter.asked?.kind;
    this.director.tone?.('tick');
    if (this.quiz.open && this.quizHeard(text, { tap: true })) return undefined;
    if (this.filing?.open && isKeep(text)) return void this.filing.settle({ sure: true });
    if (isLater(text) || (asked === 'cheer' && isYes(text))) {
      this.trace('heard', { by: 'tap', text });
      this.starter.heard(text, now);
      if (isLater(text)) this.starter.later(now);
      return undefined;
    }
    return this.said(text, 'tap');
  }

  /** "Did you get my feedback?" Yes with its first words, or start now with what was passed over. */
  sayNoted() {
    if (!this.noted.n && this.asides.some((a) => this.now() - a.at < ASIDE_NOTE_MS)) {
      this.openNote('');
      return this.closeNote();
    }
    const start = this.noted.text.split(' ').slice(0, 10).join(' ');
    this.say(() => (this.noted.n ? `Yes, it's in your report. It starts: ${start}.` : NO_NOTE));
  }

  /** The rider said this, on purpose. @param {string} text @param {'button'|'tap'|'mic'} [by] mic: heard() has it in the report */
  async said(text, by = 'button', { lone = false } = {}) {
    const facts = this.live && text?.trim() ? this.facts() : null;
    if (!facts) return;
    if (by === 'tap') {
      if (this.reply.signal(this.doing()).by === 'tap' && this.tapAsk === text) return void this.trace('tap', { act: 'already on its way' }); // its light is on: the answer comes, once
      this.tapAsk = text;
      this.reply.asked(this.now(), 'tap');
      if (this.director.playing === 1) this.director.hush?.(this.playing()); // the last answer or remark gives way to this one; a cue doesn't
    }
    const intent = lone ? 'hello' : understand(text);
    if (this.director.hushed && wantsBack(text)) return void this.onHush(false);
    if (!this.notes && wantsUpdate(text) && this.onUpdate()) return;
    if (intent === 'quiet') {
      if (by !== 'mic') this.trace('heard', { by, text, intent });
      this.starter.heard(text, this.now());
      return void this.onHush(true);
    }
    if (by !== 'mic') {
      this.trace('heard', { by, text, intent });
      this.starter.heard(text, this.now());
      if (intent !== 'unwell' && !this.notes && this.aboutNote(text)) return;
      if (intent !== 'unwell' && (this.notes || (opensNote(text) && !this.aboutCheck(text)))) return this.notes ? this.addNote(text) : this.openNote(text);
      const did = intent === 'unwell' ? null : this.setting(text, { onPurpose: true });
      if (did) return void this.note('talk-asked', { intent: 'setting' });
      if (intent !== 'unwell' && this.quizHeard(text)) return;
    }
    if (intent === 'unwell') {
      this.unwellAt = this.now();
      this.closeNote({ quietly: true });
    }
    if (intent && (canAnswer(intent, facts) || !this.getKey())) {
      this.note('talk-asked', { intent }); // the kind of question, never the words
      return this.say(() => answer(intent, this.facts()), { urgent: intent === 'unwell' });
    }
    if (facts.hot) return this.say(() => hotLine(this.facts()));
    const key = this.getKey();
    if (!key || (this.asking && by !== 'tap')) return;
    if (this.asking && this.turn.said) this.aside(this.turn.said); // the tap comes first; what was being asked goes along with it
    if (this.spend.calls >= MAX_CALLS) return this.say(() => AT_CEILING);
    await this.claude(key, text, facts);
  }

  /**
   * The open mic heard this. Most of it isn't for the coach: judge() decides on the phone, and what it lets
   * through to Claude has its own ceiling and gap, and says nothing when Claude finds it wasn't for the coach.
   * @param {string} line @param {number} [confidence] @param {boolean} [overCoach] the coach was speaking too, so its own
   *   words may be in the line; the rest is the rider's (two-voices.js)
   * @param {{grew: number, final: number|null, passed: number}} [when] when it was said and passed on (talk-listen.js)
   * @returns {Promise<{act: string, intent?: string}|undefined>} what was done, so the page can close the mic on "stop listening"
   */
  async heard(line, confidence, overCoach = false, when = undefined) {
    const facts = this.live ? this.facts() : null;
    if (!facts) return undefined;
    this.offerOver();
    this.unread = false;
    this.trailing = TRAILS_OFF.test(normal(line));
    if (!this.asking && !this.pending) this.began(when);
    const asked = this.starter.waiting(this.now()); // an answer often uses the question's own words, so then only a long copy is an echo
    const mine = overCoach && !this.quiz.open ? this.mine(line, asked) : line;
    const echo = this.quiz.open ? this.quizEcho(line) : overCoach ? !mine : asked ? this.echo.isCopy(line) : this.echo.isEcho(line);
    const now0 = this.now();
    let text = mine || line;
    // "I feel", a gasp, "faint": two lines to the phone, one to anybody else
    const both = `${now0 - this.lastLine.at < GASP_MS ? this.lastLine.text : ''} ${text}`;
    if (!echo && !(confidence > 0 && confidence < MIN_CONFIDENCE) && !understand(text) && understand(both) === 'unwell') text = both.trim();
    if (!echo) this.lastLine = { text: understand(text) === 'unwell' ? '' : text, at: now0 }; // answered already, so it colours nothing after it
    let j = judge(text, confidence, { echo, sinceCoachMs: this.echo.since(), skips: this.skips, engaged: this.skips === 0 && this.history.some((h) => h.said) });
    let goesOn = false; // it is the rest of what they just asked
    const lone = !echo && LONE_HELLO.test(normal(text)) && this.history.some((h) => h.said);
    if (lone) j = { act: 'answer', intent: 'hello', why: 'asked whether anybody is there' };
    const cutIn = Boolean(this.cut && this.cut.at >= this.talkFrom) || text !== line; // said over the coach: it stopped for this, or its words are in the line too
    const kept = (act, why) => {
      if (!ANSWERED.has(act)) this.lag = null; // nothing will be said to this one
      if ((ANSWERED.has(act) && (act !== 'merge' || goesOn)) || act === 'note') this.reply.asked(when?.grew ?? this.now(), 'voice');
      this.trace('heard', { by: 'mic', text, confidence: round(confidence), overCoach, cutIn, openMs: when?.openMs, early: when?.early, act, intent: j.intent, why, ...(text !== line && { whole: line }) });
    };
    const words = normal(text).split(' ').filter(Boolean).length;
    const tapped = !echo && words > 0 && this.now() - this.tappedAt < TAPPED_LINE_MS; // they tapped to say this, so it is meant for the coach
    if (tapped) this.tappedAt = -Infinity;
    if (j.intent === 'unwell') this.quiz.close('other', this.now());
    if (echo && this.filing?.open && isScrap(text)) { // our own hint has these words in it
      const ours = normal(HOW).includes(normal(text));
      kept('note', ours ? 'held back: the rider or our own echo' : 'scrapped the note');
      if (ours) this.filing.holdBack('scrap that, over our own line');
      else this.aboutNote(text);
      return { act: 'note' };
    }
    // the coach has just said "say update", so the word alone counts as an echo only while it is still talking
    if (!(echo && overCoach) && !this.notes && wantsUpdate(text) && !(confidence > 0 && confidence < MIN_CONFIDENCE) && this.onUpdate()) {
      kept('update', 'put the newer version in');
      return { act: 'update' };
    }
    if (!echo && this.director.hushed && wantsBack(text) && !(confidence > 0 && confidence < MIN_CONFIDENCE)) {
      kept('hush', 'asked for the voice back');
      this.closeNote({ quietly: true });
      this.onHush(false);
      return { act: 'hush' };
    }
    if (!echo && words && j.intent !== 'unwell') {
      if (this.notes) {
        kept('note', 'written down');
        this.addNote(text);
        return { act: 'note' };
      }
      const filed = this.aboutNote(text, { confidence });
      if (filed) {
        kept('note', filed);
        return { act: 'note' };
      }
      if (asksNoted(text)) {
        kept('answer', 'asked about the notes');
        this.sayNoted();
        return { act: 'answer' };
      }
      const more = this.noted.n && this.now() - this.noted.at < NOTE_MORE_MS && !understand(text) && addsMore(text);
      if ((more || opensNote(text)) && !this.aboutCheck(text)) {
        kept('note', more ? 'more for the notes' : 'feedback: writing it down');
        this.wrongCuts = 0;
        this.openNote(text, { more: Boolean(more) });
        return { act: 'note' };
      }
      const did = this.setting(text, { confidence });
      if (did) {
        this.quiz.close('other', this.now());
        kept('setting', did);
        return { act: 'setting' };
      }
      const waiting = Boolean(this.quiz.open);
      const quizzed = this.quizHeard(text, { confidence });
      if (waiting && !quizzed && j.act === 'ignore' && !(confidence > 0 && confidence < MIN_CONFIDENCE)) j = { act: 'claude' }; // something for the coach, said while it was listening
      if (quizzed) {
        kept(quizzed, 'about the questions of this ride');
        return { act: quizzed };
      }
    }
    const number = asked && /^\d+$/.test(normal(text)) && !(confidence > 0 && confidence < MIN_CONFIDENCE); // "7", to "from one to ten"
    const clear = (number || isDialogue(text, confidence)) && !echo;
    if (clear && words >= 3) this.starter.scraps = []; // whole lines are getting through, so nothing is wrong with the hearing
    if (asked && clear && isLater(text)) {
      this.starter.later(this.now());
      kept('later', 'no questions for a while');
      this.say(() => 'Okay.');
      return { act: 'later' };
    }
    if (asked === 'cheer' && clear && isYes(text)) {
      this.starter.heard(text, this.now());
      kept('ignore', 'a short yes, nothing to add');
      return { act: 'ignore' };
    }
    if (tapped && j.act !== 'answer' && !this.asking && isDialogue(text)) {
      kept('claude', 'tapped to talk');
      await this.said(text, 'mic');
      return { act: 'claude' };
    }
    goesOn = this.asking && this.alone && clear; // the rest of what they just asked, with nobody else talking
    if (goesOn && j.act === 'ignore') j = { act: 'claude' };
    const reply = Boolean(asked) && clear && this.starter.asked.tries < ANSWER_TRIES;
    if (reply && j.act === 'ignore') j = { act: 'claude' };
    if (reply && j.act === 'claude') this.starter.asked.tries += 1;
    if (j.act === 'ignore') {
      if (!echo && words < 3) this.starter.scrap(this.now());
      if (clear) this.aside(text);
      if (!echo) this.others = true;
      kept('ignore', j.why);
      this.notMine(); // an echo that stopped it is a wrong stop too
      return j;
    }
    if (j.act === 'answer' && (canAnswer(j.intent, facts) || !this.getKey())) {
      kept('answer', 'answered from the ride');
      this.heeded();
      this.starter.heard(text, this.now());
      this.said(text, 'mic', { lone });
      return j;
    }
    const key = this.getKey();
    if (this.asking) {
      this.more = [this.more, text].filter(Boolean).join(' '); // still talking: this belongs with what was just said
      const { turn } = this;
      if (goesOn && !turn.starting && turn.again < MOST_AGAIN && !this.patient() && this.spend.calls < MAX_CALLS) { // the answer on its way is to half of it: don't wait for that one
        kept('merge', 'went on: asked again with all of it');
        if (when && this.lag) Object.assign(this.lag, { from: when.grew, final: when.final, heard: when.passed, thinkMs: 0 });
        await this.claude(key, `${turn.said} ${this.more}`, facts, turn.open, turn.again + 1);
        return j;
      }
      if (!goesOn) this.others = true;
      kept('merge', 'came while Claude was thinking');
      return j;
    }
    const held = !key ? 'no key' : this.director.hushed && !NAMED.test(normal(text)) ? 'hushed, and not said to the coach by name' : facts.hot ? 'near max heart rate' : this.spend.open >= MAX_OPEN || this.spend.calls >= MAX_CALLS ? 'the ceiling on calls' // openAt: the last line that wasn't for the coach
      : !reply && !OWN_ASK.test(normal(text)) && this.now() - this.openAt < OPEN_GAP_MS ? "too soon after a line that wasn't for the coach" : null;
    kept(held ? 'ignore' : 'claude', held ? `ignored: ${held}` : reply ? "asked Claude: may be the answer to the coach's question" : 'asked Claude');
    if (held) {
      this.aside(text);
      return { act: 'ignore' };
    }
    this.spend.open += 1;
    await this.claude(key, text, facts, true);
    return j;
  }

  /**
   * The rider's part of a line heard over the coach. A word or two left over is more likely the coach's, garbled, unless it
   * is something they would say then. @param {string} line @param {*} asked a question of the coach's is waiting @returns {string}
   */
  mine(line, asked) {
    const text = this.echo.rider(line);
    if (text === line || normal(text).split(' ').length >= 3) return text;
    return asked || this.filing?.open || understand(text) || STOP_WORDS.test(normal(text)) ? text : '';
  }

  /** Passed over, but kept: it goes along with the next question, so the coach knows what was said. @param {string} text */
  aside(text) {
    this.asides = [...this.asides, { text, at: this.now() }].slice(-ASIDES);
  }

  /** That was for the coach: the next words may stop it again. */
  heeded() {
    this.cut = null;
    this.wrongCuts = 0;
  }

  /** Ask Claude and speak the reply, unless the moment has changed. again: how often this has been asked, growing */
  async claude(key, said, facts, open = false, again = 0, starting = false) {
    const ride = this.ride;
    const turn = this.turn = { said, open, again, starting };
    this.more = null;
    if (!again) this.alone = !this.asides.some((a) => this.now() - a.at < ASIDE_NOTE_MS);
    this.asking = true;
    this.spend.calls += 1;
    if (this.stretch.from !== this.talkFrom) this.stretch = { from: this.talkFrom, calls: 0 };
    this.stretch.calls += 1;
    if (!open) this.show('Thinking…', 'thinking');
    const aside = this.asides.filter((a) => this.now() - a.at < ASIDE_MS).map((a) => a.text);
    this.trace('ask', { text: said, open, starting, aside: aside.length || null, ride: factsLine(facts) });
    const from = this.now();
    const r = await this.ask(key, askRequest({ said, facts, history: this.history, open, starting, aside, unheard: this.reply.owed?.text })).catch(() => ({ error: 'offline' }));
    if (ride && this.ride === ride) this.trace('reply', { late: this.turn !== turn, ms: this.now() - from, text: r.text, error: r.error, status: r.status, tokensIn: r.usage?.input_tokens, tokensOut: r.usage?.output_tokens });
    if (ride && this.ride === ride) this.spend.usd += costUsd(r.usage);
    if (this.turn === turn && this.lag) Object.assign(this.lag, { thinkMs: this.lag.thinkMs + this.now() - from, claude: true, asks: again + 1 });
    if (ride && this.ride === ride && !starting) await this.heardOut(turn); // never over them, and never an answer to half of it
    if (!ride || this.ride !== ride || this.turn !== turn) return; // the rider went on, and all of it was asked again
    this.asking = false;
    this.note('talk-claude', { ok: Boolean(r.text), error: r.error ?? null, tokensIn: r.usage?.input_tokens ?? null, tokensOut: r.usage?.output_tokens ?? null });
    if (this.notes) return void (said && this.notes.before.push([said, this.more].filter(Boolean).join(' '))); // a note began meanwhile, and this led up to it: no answer over it
    if (open && !starting && /^\W*feedback\W*$/i.test(r.text ?? '')) {
      this.heeded();
      this.openNote([said, this.more].filter(Boolean).join(' '));
      return;
    }
    if (starting && this.more) return this.claude(key, this.more, this.facts() ?? facts, true, 1); // the rider spoke first after all
    if (this.more && again < MOST_AGAIN && this.spend.calls < MAX_CALLS) {
      // the rider went on after a pause: answer the whole thought once, not half of it over them
      return this.claude(key, `${said} ${this.more}`, this.facts() ?? facts, open, again + 1);
    }
    if (this.more) this.aside(this.more); // not lost: it goes along with the next question
    if (r.text) this.cutOff = false;
    if (open && r.error && !starting && (CALLED.test(normal(said)) || OWN_ASK.test(normal(said)) || understand(said))) { // most likely his question: silence would read as a dead microphone
      const aloud = !this.cutOff && CALLED.test(normal(said)); // a class says "can I" too, so without the coach's name it is only written
      if (aloud) this.cutOff = true;
      this.starter.heard(said, this.now());
      this.heeded();
      this.aside(said);
      const why = WHY[r.error] ?? WHY.busy;
      if (aloud) return this.say(() => why, { state: 'error', once: true });
      this.lag = null;
      this.reply.none('no answer');
      return void this.show(why, 'error');
    }
    if (open && (r.error || /^\W*skip\b/i.test(r.text))) {
      this.openAt = this.now();
      this.lag = null;
      if (starting) return this.starter.nothing(this.now());
      this.skips += 1; // not for the coach, or trouble nobody asked about: say nothing
      this.reply.none(r.error ? 'no answer' : 'not for the coach');
      this.aside(said);
      return this.notMine();
    }
    this.skips = 0;
    if (starting) return this.open({ kind: 'follow', text: r.text });
    this.starter.heard(said, this.now());
    this.heeded();
    if (r.error) return this.say(() => WHY[r.error] ?? WHY.busy, { state: 'error' });
    this.history = [...this.history, { said: [...aside, said].join('. '), reply: r.text }].slice(-KEEP);
    this.asides = this.asides.filter((a) => !aside.includes(a.text));
    if (open && /^\W*noted\b/i.test(r.text)) { // heard and kept; nothing worth saying
      this.lag = null;
      return void this.reply.none('noted');
    }
    this.say(() => hotLine(this.facts()) || r.text); // near max now: easing off is the answer
  }

  /**
   * Speak first, when it's time (talk-starter.js). The page calls this every couple of seconds while the
   * microphone is really listening: a question nobody can answer is only noise.
   * @param {{talking?: boolean}} [o] talking: words are coming in right now
   */
  tick({ talking = false } = {}) {
    const facts = this.live ? this.facts() : null;
    if (!facts || this.now() < this.readUntil || this.reply.owed || this.quiz.open || this.filing?.open || this.notes || this.asking || this.pending || this.busy() || this.now() < this.director.until || this.director.spokeWithin?.(8000)) return;
    const q = this.quiz.next(facts, this.now(), { quietMs: this.now() - this.starter.talkedAt, hushed: Boolean(this.director.hushed) });
    if (q?.id === 'try') return void (!talking && this.offer(q, facts));
    if (q) return void ((!talking || this.now() - (this.quizDue ??= this.now()) > 10000) && this.askQuiz(q, facts));
    this.quizDue = null;
    if (this.quiz.holds(this.now()) || this.director.hushed) return; // hushed, only the ride's few questions come, to tap; no chat
    const what = this.starter.next(facts, this.now());
    if (!what) return void (this.dueAt = null);
    this.dueAt ??= this.now();
    if (talking && this.now() - this.dueAt < 20000) return; // wait for a gap, but a class may never leave one
    if (what.text) return this.open(what);
    const key = this.getKey();
    if (!key || this.spend.open >= MAX_OPEN || this.spend.calls >= MAX_CALLS) return this.starter.nothing(this.now());
    this.spend.open += 1;
    return this.claude(key, '', facts, true, 0, true);
  }

  /** Every second of the ride, microphone or not (quiz.js): where it is, and whether a question has waited long enough. */
  watch() {
    const facts = this.live ? this.facts() : null;
    if (!facts) return;
    const now = this.now();
    this.quiz.watch(facts, this.starter.effortOf(facts, now), now, now - this.riderAt < 1000);
    if (this.quiz.silenced && this.starter.notBefore !== Infinity) this.starter.later(Infinity); // the road, or no more questions: after a Resume too
    const { open } = this.quiz;
    if (!open) return;
    if (this.director.line !== this.quizLine) this.quiz.cueCame(open.ended === null && now - 1000 < open.until, now);
    if (!this.quiz.open) return void this.show('', 'thinking'); // cut off: its answers go too
    const over = this.quiz.tick(now, facts);
    if (over === 'answered') this.gotIt(open);
    else if (over) this.show('', 'thinking');
  }

  /** Something new to try, said once; nothing to answer. If the rider does it, the question comes after (checks.js). */
  offer(q, facts) {
    const now = this.now();
    if (!this.director.answer(q.text)) return;
    this.settings?.leave();
    this.starter.talkedAt = Math.max(now, this.director.until);
    this.echo.said(q.text);
    this.trace('opened', { kind: 'try', text: q.text });
    this.show(q.show, 'answer');
    this.offerSaid = { text: q.text, until: this.director.until + OFFER_TAIL_MS };
    this.quiz.checks.offered(q.check, now, this.quiz.moment(facts, now));
  }

  /** The offer has been said: its own words, from the rider, are him doing it and not an echo. */
  offerOver() {
    if (!this.offerSaid || this.now() < this.offerSaid.until) return;
    this.echo.forget(this.offerSaid.text);
    this.offerSaid = null;
  }

  /**
   * An answer to "how did it go" that has the word feedback in it, and is no new note: "the feedback was fine".
   * A line that starts with "feedback" is one, unless it is about leaving feedback and says how that went.
   */
  aboutCheck(text) {
    const { open } = this.quiz;
    if (open?.id !== 'check') return false;
    const n = normal(text);
    return !/^((ok|okay|hey|coach|so) )*(feedback|log|note|take|make|report)\b/.test(n) || (open.check === 'note' && n.split(' ').length <= 8 && verdictSaid(text) !== null);
  }

  /** One of the ride's questions: said once, with its answers to tap as soon as it has been said. */
  askQuiz(q, facts) {
    const now = this.now();
    const mute = Boolean(this.director.hushed); // the rider wants it quiet: shown, to tap, and not said
    if (!mute && !this.director.answer(q.text)) return;
    this.quizDue = null;
    this.quizLine = this.director.line; // the question itself; shown and not said, whatever was said last
    this.settings?.leave();
    this.quiz.asked(q, facts, now, mute ? now + READ_MS : this.director.until, mute);
    this.starter.opened = true; // this was the opening question
    this.starter.used.add('feel');
    this.starter.talkedAt = Math.max(now, this.director.until);
    if (!mute) this.echo.said(q.text);
    this.trace('opened', { kind: 'quiz', text: q.text });
    this.show(q.text, 'answer', { answers: q.answers.map((a) => a.text), short: q.short, opens: q.id !== 'open' && q.kind !== 'why' });
  }

  /** Has a question of the coach's gone by with no answer? Then silence may be a phone that can't hear (mic-watch.js). */
  unanswered() { return this.starter.missed > 0 || this.quiz.results.some((r) => r.result === 'missed'); }

  /**
   * Something said or tapped while a question waits, or "no more questions" at any time.
   * @param {string} text @param {{confidence?: number, tap?: boolean}} [o] @returns {string|null} what it was, or null: not about the questions
   */
  quizHeard(text, { confidence, tap = false } = {}) {
    const now = this.now();
    const { open } = this.quiz;
    if (endsQuiz(text)) {
      this.quiz.skip(now, { all: true });
      this.starter.later(Infinity);
      this.say(() => NO_MORE);
      this.heeded();
      return 'quiz-off';
    }
    if (!open) return null;
    if (isSkip(text) || isLater(text)) {
      this.quiz.skip(now);
      this.starter.later(now);
      this.show('', 'thinking');
      if (!tap) this.director.tone?.('tick');
      return 'quiz-skip';
    }
    if (!tap && (understand(text) || (open.kind !== 'why' && forTheCoach(text, { readable: this.quiz.readable(text, this.facts()) })))) { // he wants something instead: that comes first
      this.quiz.close('other', now);
      return null;
    }
    if (this.quiz.heard(text, { confidence, f: this.facts(), now, tap }) !== 'taken') return 'quiz-heard';
    this.gotIt(open, { tap });
    return 'quiz-answer';
  }

  /** An answer is in: a tick, and what was understood, never whether it was right. @param {object} q @param {{tap?: boolean}} [o] */
  gotIt(q, { tap = false } = {}) {
    this.heeded();
    this.starter.talkedAt = this.now();
    if (!tap) this.director.tone?.('tick');
    const said = q.id === 'check' ? null : this.quiz.results.at(-1).said;
    if (q.id === 'place') {
      if (said === 'road') this.starter.later(Infinity);
      return this.say(() => (said === 'road' ? ON_ROAD : ON_TRAINER));
    }
    return this.show(q.id === 'effort' ? `Got it: ${said} out of 10.` : 'Got it.', 'answer', { brief: true });
  }

  /**
   * Is this the question itself, back through the microphone? An answer uses its words too ("ten", "on the trainer"), so once it
   * has been said only a long copy or its tail counts. @param {string} text @param {{part?: boolean}} [o] part: words still coming in
   */
  quizEcho(text, { part = false } = {}) {
    const { open } = this.quiz;
    const now = this.now();
    const end = open.ended ?? open.until;
    const other = this.director.line && this.director.line.text !== open.text && now < this.director.until + 900; // one of its own lines came after it
    if (now < end || other) return this.echo.isOwn(text);
    const [n, asked] = [normal(text), normal(open.text)];
    return this.echo.isCopy(text) || (now - end < 2500 && n.split(' ').length >= 3 && (part ? asked.includes(n) : asked.endsWith(n)));
  }

  /** What the questions showed, for the finish screen. @returns {string[]} */
  quizSaid() { return [...quizLines(this.quiz), ...(this.quiz.checks?.said() ?? [])]; }

  /** Say something nobody asked for: once, now or not at all. @param {{kind: string, text: string, id?: string}} what */
  open(what) {
    if (!this.live || this.facts()?.hot || this.busy() || !this.director.answer(what.text)) return;
    this.settings?.leave();
    const now = this.now();
    this.dueAt = null;
    this.show(what.text, 'answer');
    this.trace('opened', { kind: what.kind, text: what.text, effort: this.starter.effort, quietMs: now - this.starter.talkedAt });
    this.starter.said(what, now, this.director.until);
    this.echo.said(what.text);
    this.history = [...this.history, { said: '', reply: what.text }].slice(-KEEP);
  }

  /**
   * Speak when the coach is not speaking; give up on the voice when that takes too long. The line is worked out as
   * it plays, so the numbers are current, and it shows on screen too, in case the voice can't be heard.
   * @param {() => string} line @param {{urgent?: boolean, state?: 'answer'|'error', setting?: boolean}} [o] urgent: cut in now;
   *   reply: he asked for it; again: it was cut off before he heard it; once: not worth saying again if a cue cuts it off; by: what he used, to light; setting: about a setting, so the next words may be too; after: called once, true when it has played to its end, false if it was cut short or never played
   */
  say(line, { urgent = false, state = 'answer', setting = false, after = null, reply = true, again = false, once = false, by } = {}) {
    if (!setting) this.settings?.leave();
    this.unsaid('a newer answer'); // the newest question wins
    this.after = after;
    const since = this.now();
    const behind = {}; // what it waited for, in ms, for the report
    const attempt = () => {
      if (!this.live) return;
      const text = line();
      if (text !== this.pending) this.show(text, state); // once: shown again, a question folded away the answers just opened
      this.pending = text;
      const polite = !urgent && this.now() - since < (this.others ? OTHERS_MS : this.wrongCuts >= WRONG_CUTS ? POLITE_MS : ANSWER_WAIT_MS) && (this.midLine() || Boolean(this.director.held)); // a step that waited for the rider goes first
      this.turnedDown = null; // the voice may say no at once, while it is being handed the line
      if (urgent ? this.director.say(text, 'step', { urgent }) : !polite && !this.busy() && this.director.answer(text)) {
        this.pending = null;
        this.answeredAt = this.now();
        this.voiced = this.lag && { ...this.lag, text, saidAt: this.now(), others: this.others };
        this.lag = null;
        this.toTheEnd(text);
        if (reply) {
          this.reply.given(text, { by, again: again || once || Boolean(after) || urgent }); // whoever gave the line says it again itself (note-filing.js)
          this.gave = { text, line };
          this.guard(line);
        }
        this.trace('spoke', { text, again, waitedMs: this.now() - since, behind: Object.keys(behind).length ? behind : null });
        if (/\?\s*$/.test(text)) this.starter.said({ kind: 'reply' }, this.now(), this.director.until); // the coach asked back
        this.echo.said(text);
        if (reply && this.turnedDown === text) this.voiceless(text);
        return;
      }
      const what = this.midLine() ? 'rider' : this.director.held ? 'step' : 'voice';
      behind[what] = (behind[what] ?? 0) + LOOK_MS;
      if (this.now() - since < (what === 'rider' ? ANSWER_WAIT_MS : OWED_MS)) this.waiting = this.setTimer(attempt, LOOK_MS);
      else {
        this.unsaid('the coach was speaking for too long');
        if (!reply) return;
        this.reply.none('no answer');
        this.toRead(text, state); // nobody will say it now, so it is there to read
      }
    };
    attempt();
  }

  /** What the coach is at, for the one light that says so (talk-reply.js signal). */
  doing() {
    return { asking: this.asking && !this.turn?.starting, waiting: Boolean(this.pending), speaking: this.busy(), writing: Boolean(this.notes || this.filing?.open?.making) };
  }

  /** Was he heard, and is an answer coming? @returns {{sign: 'working'|'answering'|'noted'|null, by: 'voice'|'tap'}} */
  signal() { return this.live ? this.reply.signal(this.doing()) : { sign: null, by: 'voice' }; }

  /** Drop the answer still waiting for its turn, if any. @param {string} why for the report */
  unsaid(why) {
    this.clearTimer(this.waiting);
    if (this.pending) this.trace('unspoken', { text: this.pending, why });
    this.pending = null;
    this.told(false);
  }

  /** What he asked is on the screen and not said, so nothing of the coach's own takes its place while he reads. @param {string} text @param {string} [state] */
  toRead(text, state = 'answer') {
    this.readUntil = this.now() + TO_READ_MS;
    this.show(text, state, { mute: true });
  }

  /** The phone's voice never got this out. An answer he asked for is then on the screen to read, and not owed as well. @param {string} text */
  voiceless(text) {
    const { reply, gave } = this;
    this.turnedDown = text;
    if (!this.live || gave?.text !== text) return;
    this.gave = null;
    reply.giving = reply.owed = null;
    reply.over({ at: this.now() });
    this.trace('unspoken', { text, why: 'the voice failed, so it is shown' });
    this.toRead(gave.line()); // as it is now: a time left has moved on
  }

  /** A cue of the coach's own may cut in on an answer. Cut off before he got anything out of it, he hears it after the cue (repay). @param {() => string} line how to work it out */
  guard(line) {
    const { director, reply } = this;
    const { giving } = reply;
    const said = director.line;
    const look = () => {
      if (!this.live || reply.giving !== giving) return; // his own words or a tap stopped it, or it was said
      if (said?.cut || director.line !== said) {
        if (director.hushed || this.facts()?.hot) return;
        if (reply.cut(giving.text)) this.repay(this.now(), line);
        else if (giving.again && giving.cut) this.toRead(line()); // cut off twice: not said a third time, but there to read
        return;
      }
      if (this.now() < director.until || this.playing()) this.setTimer(look, LOOK_MS);
    };
    this.setTimer(look, LOOK_MS);
  }

  /** Tell whoever gave this line whether it was heard to its end: the voice may run over the estimate, or be cut short. @param {string} text */
  toTheEnd(text) {
    const { after, director } = this;
    if (!after) return;
    this.after = null;
    this.telling = text;
    const { line, until } = director;
    const look = () => {
      const cut = line?.cut || director.line !== line; // another line took over while the voice ran late
      if (!cut && this.playing()) return void this.setTimer(look, 300);
      if (this.telling === text) this.telling = null;
      after(!cut);
    };
    this.setTimer(look, Math.max(0, until - this.now()));
  }

  /** Let whoever gave the line know, once. @param {boolean} said */
  told(said) {
    const { after } = this;
    this.after = null;
    after?.(said);
  }
}

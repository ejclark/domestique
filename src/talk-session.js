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
import { Filing, isKeep, isScrap, HOW, KEPT, SCRAPPED } from './note-filing.js';
import { wantsBack } from './hush.js';
import { askRequest, factsLine, costUsd, WHY, KEEP } from './talk-claude.js';

/** An answer that can't be spoken within this is about a moment that has passed; it stays on screen only. */
export const ANSWER_WAIT_MS = 8000;
/** Calls to Claude in one ride: a ceiling on cost, wide enough for a conversation. */
export const MAX_CALLS = 160;
/** Of those, calls the open mic may start by itself. */
export const MAX_OPEN = 120;
/** After a line that wasn't for the coach, the open mic waits this long before asking Claude about another. */
export const OPEN_GAP_MS = 8000;
/** After the coach's question the next few lines are taken as the answer, a class talking over it included. */
const ANSWER_TRIES = 3;
/** The rider is still talking this long after words last came in. */
export const TALK_GAP_MS = 1500;
/** Talk with no longer gap than this is one stretch; a stretch longer than CLASS_MS is a class, so cues stop waiting. */
const STRETCH_GAP_MS = 4000;
export const CLASS_MS = 20000;
/** An answer waits this long for the rider to stop; the coach's own voice, up to ANSWER_WAIT_MS. */
export const POLITE_MS = 4000;
/** This many times in a row stopped by words that weren't for the coach: it's a class, so it finishes its lines again. */
const WRONG_CUTS = 2;
/** Words that stop the coach at once, alone. */
const STOP_WORDS = /^(coach |domestique )?(stop|wait|quiet|hold on|hang on|one sec\w*|feedback|hey|pause)\b/;
/** Hushed, only a line that names the coach is worth a call to Claude: the rider reads that answer, a class's nobody. */
const NAMED = /\b(coach|domestique)\b/;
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
   *   settings: the few settings open to voice (voice-settings.js), or none; outbox: feedback on its way out (send-note.js); without one a note stays in the report
   *   hushed: has the rider hushed the voice (hush.js)? Lines then show and aren't said; onHush: they said to, or to come back
   *   busy: is the phone's voice really still playing? playing: the same, to stop it; by the director's estimate when
   *   not given. note: the ride's event log, never the words. trace: the
   *   rider's own report (talk-log.js), with the words, kept on this phone
   */
  constructor({ director, facts, getKey, ask, settings = null, outbox = null, hushed = () => false, onHush = () => {}, show = () => {}, busy = () => false, playing, note = () => {}, trace = () => {}, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (h) => clearTimeout(h) }) {
    Object.assign(this, { director, facts, getKey, ask, settings, hushed, onHush, show, busy, note, trace, now, setTimer, clearTimer });
    this.playing = playing ?? (() => now() < director.until);
    this.live = false;
    this.echo = new EchoGuard({ now });
    this.starter = new Starter();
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
    if (!this.hushed() || !this.filing?.open || this.filing.open.heard) return false;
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
  busyLegs() { return Boolean(this.facts()?.hot) || this.starter.effort === 'hard'; }

  /** A new ride: nothing carried over from the last one. */
  start() {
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
    this.cut = null; // the line the rider's words stopped: { text, at }
    this.wrongCuts = 0;
    this.notes = null;
    this.noted = { n: 0, at: -Infinity, text: '' };
    this.unwellAt = -Infinity; // they said they feel faint, or have chest pain
    this.starter.start(this.now());
    this.settings?.start();
    this.filing?.start();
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
   * @param {string} text
   */
  words(text) {
    if (!this.live || !normal(text) || this.echo.isOwn(text)) return;
    const now = this.now();
    if (now - this.riderAt > STRETCH_GAP_MS) this.talkFrom = now;
    this.riderAt = now;
    const words = normal(text).split(' ').length;
    if (this.hushed() || this.wrongCuts >= WRONG_CUTS || (words < 3 && !STOP_WORDS.test(normal(text))) || this.facts()?.hot) return;
    const line = this.director.hush?.(this.playing());
    if (!line) return;
    this.cut = { text: line, at: now };
    this.trace('stopped', { text: line, why: 'you started talking' });
  }

  /** Should the coach hold its cues? Never near max heart rate. */
  riderTalking() {
    if (!this.live || this.facts()?.hot) return false;
    if (this.notes) return true;
    const now = this.now();
    return now - this.riderAt < TALK_GAP_MS && now - this.talkFrom < CLASS_MS;
  }

  /** The line that stopped the coach wasn't for it after all: say it again, once. */
  notMine() {
    const { cut } = this;
    this.cut = null;
    if (!cut) return;
    this.wrongCuts += 1;
    if (this.telling === cut.text) return; // whoever gave that line hears it was cut, and says it again
    if (this.now() - cut.at < ANSWER_WAIT_MS && !this.pending && !this.director.held) this.say(() => cut.text);
  }

  /** Start writing down. @param {string} text the first line, or '' @param {{more?: boolean}} [o] more: adding to the last one,
   * so a tick says it is kept and not another "Got it" */
  openNote(text, { more = false } = {}) {
    const now = this.now();
    this.unsaid('taking notes');
    this.director.hush?.(this.playing());
    this.cut = null;
    this.more = null;
    const before = this.asides.filter((a) => now - a.at < ASIDE_NOTE_MS).map((a) => a.text);
    this.asides = [];
    this.notes = new Note({ at: now, ride: factsLine(this.facts()), before });
    this.notes.more = more;
    this.director.tone?.('tick');
    this.show(TAKING, 'thinking');
    this.addNote(text);
    const look = () => {
      if (!this.notes) return;
      if (this.notes.over(this.now(), this.riderAt)) this.closeNote();
      else this.noteTimer = this.setTimer(look, 500);
    };
    this.noteTimer = this.setTimer(look, 500);
  }

  /** "Scrap that" while still talking: none of it is kept. */
  scrapNote() {
    this.clearTimer(this.noteTimer);
    this.notes = null;
    this.starter.heard('', this.now());
    if (!this.filing?.open || !this.aboutNote('scrap that')) this.say(() => SCRAPPED);
  }

  addNote(text) {
    if (isScrap(text)) return this.scrapNote();
    if (text) this.notes.add(text, this.now());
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
    if (this.filing && !empty && this.hushed() && !quietly) { // it goes public only once they have heard it read back, so this one waits for a look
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
    if (quietly) return void this.filing.outbox.add(words, { state: 'review' });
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
  async said(text, by = 'button') {
    const facts = this.live && text?.trim() ? this.facts() : null;
    if (!facts) return;
    const intent = understand(text);
    if (this.hushed() && wantsBack(text)) return void this.onHush(false);
    if (intent === 'quiet') {
      if (by !== 'mic') this.trace('heard', { by, text, intent });
      this.starter.heard(text, this.now());
      return void this.onHush(true);
    }
    if (by !== 'mic') {
      this.trace('heard', { by, text, intent });
      this.starter.heard(text, this.now());
      if (intent !== 'unwell' && !this.notes && this.aboutNote(text)) return;
      if (intent !== 'unwell' && (this.notes || opensNote(text))) return this.notes ? this.addNote(text) : this.openNote(text);
      const did = intent === 'unwell' ? null : this.setting(text, { onPurpose: true });
      if (did) return void this.note('talk-asked', { intent: 'setting' });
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
    if (!key || this.asking) return;
    if (this.spend.calls >= MAX_CALLS) return this.say(() => AT_CEILING);
    await this.claude(key, text, facts);
  }

  /**
   * The open mic heard this. Most of it isn't for the coach: judge() decides on the phone, and what it lets
   * through to Claude has its own ceiling and gap, and says nothing when Claude finds it wasn't for the coach.
   * @param {string} text @param {number} [confidence] @param {boolean} [overCoach] the coach was speaking too, so a line
   *   that is mostly its words is its own voice coming back; anything else is the rider's, all of it
   * @returns {Promise<{act: string, intent?: string}|undefined>} what was done, so the page can close the mic on "stop listening"
   */
  async heard(text, confidence, overCoach = false) {
    const facts = this.live ? this.facts() : null;
    if (!facts) return undefined;
    const asked = this.starter.waiting(this.now()); // an answer often uses the question's own words, so then only a long copy is an echo
    const echo = overCoach ? this.echo.isOwn(text) : asked ? this.echo.isCopy(text) : this.echo.isEcho(text);
    let j = judge(text, confidence, { echo, sinceCoachMs: this.echo.since(), skips: this.skips, engaged: this.skips === 0 && this.history.some((h) => h.said) });
    const kept = (act, why) => this.trace('heard', { by: 'mic', text, confidence: round(confidence), overCoach, act, intent: j.intent, why });
    const words = normal(text).split(' ').filter(Boolean).length;
    if (echo && this.filing?.open && isScrap(text)) { // our own hint has these words in it
      const ours = normal(HOW).includes(normal(text));
      kept('note', ours ? 'held back: the rider or our own echo' : 'scrapped the note');
      if (ours) this.filing.holdBack('scrap that, over our own line');
      else this.aboutNote(text);
      return { act: 'note' };
    }
    if (!echo && this.hushed() && wantsBack(text) && !(confidence > 0 && confidence < MIN_CONFIDENCE)) {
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
      if (more || opensNote(text)) {
        kept('note', more ? 'more for the notes' : 'feedback: writing it down');
        this.wrongCuts = 0;
        this.openNote(text, { more: Boolean(more) });
        return { act: 'note' };
      }
      const did = this.setting(text, { confidence });
      if (did) {
        kept('setting', did);
        return { act: 'setting' };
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
    const reply = Boolean(asked) && clear && this.starter.asked.tries < ANSWER_TRIES;
    if (reply && j.act === 'ignore') j = { act: 'claude' };
    if (reply && j.act === 'claude') this.starter.asked.tries += 1;
    if (j.act === 'ignore') {
      if (!echo && words < 3) this.starter.scrap(this.now());
      if (clear) this.aside(text);
      kept('ignore', j.why);
      if (!echo) this.notMine();
      return j;
    }
    if (j.act === 'answer' && (canAnswer(j.intent, facts) || !this.getKey())) {
      kept('answer', 'answered from the ride');
      this.heeded();
      this.starter.heard(text, this.now());
      this.said(text, 'mic');
      return j;
    }
    const key = this.getKey();
    if (this.asking) {
      this.more = text; // still talking: this belongs with what was just said
      kept('merge', 'came while Claude was thinking');
      return j;
    }
    const held = !key ? 'no key' : this.hushed() && !NAMED.test(normal(text)) ? 'hushed, and not said to the coach by name' : facts.hot ? 'near max heart rate' : this.spend.open >= MAX_OPEN || this.spend.calls >= MAX_CALLS ? 'the ceiling on calls' // openAt: the last line that wasn't for the coach
      : !reply && this.now() - this.openAt < OPEN_GAP_MS ? "too soon after a line that wasn't for the coach" : null;
    kept(held ? 'ignore' : 'claude', held ? `ignored: ${held}` : reply ? "asked Claude: may be the answer to the coach's question" : 'asked Claude');
    if (held) {
      this.aside(text);
      return { act: 'ignore' };
    }
    this.spend.open += 1;
    await this.claude(key, text, facts, true);
    return j;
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

  /** Ask Claude and speak the reply, unless the moment has changed. */
  async claude(key, said, facts, open = false, again = false, starting = false) {
    const ride = this.ride;
    this.more = null;
    this.asking = true;
    this.spend.calls += 1;
    if (!open) this.show('Thinking…', 'thinking');
    const aside = this.asides.filter((a) => this.now() - a.at < ASIDE_MS).map((a) => a.text);
    this.trace('ask', { text: said, open, starting, aside: aside.length || null, ride: factsLine(facts) });
    const from = this.now();
    const r = await this.ask(key, askRequest({ said, facts, history: this.history, open, starting, aside })).catch(() => ({ error: 'offline' }));
    if (ride && this.ride === ride) this.trace('reply', { ms: this.now() - from, text: r.text, error: r.error, status: r.status, tokensIn: r.usage?.input_tokens, tokensOut: r.usage?.output_tokens });
    if (!ride || this.ride !== ride) return;
    this.asking = false;
    this.spend.usd += costUsd(r.usage);
    this.note('talk-claude', { ok: Boolean(r.text), error: r.error ?? null, tokensIn: r.usage?.input_tokens ?? null, tokensOut: r.usage?.output_tokens ?? null });
    if (this.notes) return void (said && this.notes.before.push(said)); // a note began meanwhile, and this led up to it: no answer over it
    if (open && !starting && /^\W*feedback\W*$/i.test(r.text ?? '')) {
      this.heeded();
      this.openNote([said, this.more].filter(Boolean).join(' '));
      return;
    }
    if (open && this.more && !again && this.spend.calls < MAX_CALLS) {
      // the rider went on after a pause: answer the whole thought once, not half of it over them
      return this.claude(key, `${said} ${this.more}`, this.facts() ?? facts, true, true);
    }
    if (starting && this.more) return this.claude(key, this.more, this.facts() ?? facts, true, true); // the rider spoke first after all
    if (open && (r.error || /^\W*skip\b/i.test(r.text))) {
      this.openAt = this.now();
      if (starting) return this.starter.nothing(this.now());
      this.skips += 1; // not for the coach, or trouble nobody asked about: say nothing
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
    if (open && /^\W*noted\b/i.test(r.text)) return; // heard and kept; nothing worth saying
    this.say(() => hotLine(this.facts()) || r.text); // near max now: easing off is the answer
  }

  /**
   * Speak first, when it's time (talk-starter.js). The page calls this every couple of seconds while the
   * microphone is really listening: a question nobody can answer is only noise.
   * @param {{talking?: boolean}} [o] talking: words are coming in right now
   */
  tick({ talking = false } = {}) {
    const facts = this.live ? this.facts() : null;
    if (!facts || this.hushed() || this.notes || this.asking || this.pending || this.busy() || this.now() < this.director.until || this.director.spokeWithin?.(8000)) return;
    const what = this.starter.next(facts, this.now());
    if (!what) return void (this.dueAt = null);
    this.dueAt ??= this.now();
    if (talking && this.now() - this.dueAt < 20000) return; // wait for a gap, but a class may never leave one
    if (what.text) return this.open(what);
    const key = this.getKey();
    if (!key || this.spend.open >= MAX_OPEN || this.spend.calls >= MAX_CALLS) return this.starter.nothing(this.now());
    this.spend.open += 1;
    return this.claude(key, '', facts, true, true, true);
  }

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
   *   setting: about a setting, so the next words may be too; after: called once, true when it has played to its end, false if it was cut short or never played
   */
  say(line, { urgent = false, state = 'answer', setting = false, after = null } = {}) {
    if (!setting) this.settings?.leave();
    this.unsaid('a newer answer'); // the newest question wins
    this.after = after;
    const since = this.now();
    const attempt = () => {
      if (!this.live) return;
      const text = line();
      if (text !== this.pending) this.show(text, state); // once: shown again, a question folded away the answers just opened
      this.pending = text;
      const polite = !urgent && this.now() - since < POLITE_MS && this.riderTalking();
      if (urgent ? this.director.say(text, 'step', { urgent }) : !polite && !this.busy() && this.director.answer(text)) {
        this.pending = null;
        this.toTheEnd(text);
        this.trace('spoke', { text, waitedMs: this.now() - since });
        if (/\?\s*$/.test(text)) this.starter.said({ kind: 'reply' }, this.now(), this.director.until); // the coach asked back
        return this.echo.said(text);
      }
      if (this.now() - since < ANSWER_WAIT_MS) this.waiting = this.setTimer(attempt, 400);
      else this.unsaid('the coach was speaking for too long');
    };
    attempt();
  }

  /** Drop the answer still waiting for its turn, if any. @param {string} why for the report */
  unsaid(why) {
    this.clearTimer(this.waiting);
    if (this.pending) this.trace('unspoken', { text: this.pending, why });
    this.pending = null;
    this.told(false);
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

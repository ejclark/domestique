/**
 * One ride's conversation: takes what the rider said, answers from the ride or asks Claude, and speaks when the
 * coach is not already speaking (ADR 0036). Safety first: the coach's own cues cut in on an answer, answers wait
 * for the coach, and near max heart rate there is no chat, only easing off.
 */
import { understand, answer, hotLine, judge, canAnswer, isDialogue, normal, EchoGuard, MIN_CONFIDENCE } from './talk.js';
import { Starter, isLater, isYes } from './talk-starter.js';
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
export const AT_CEILING = `That was ${MAX_CALLS} questions to Claude this ride, so I'll stick to your numbers now.`;

const round = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);

export class Talk {
  /**
   * @param {{director: object, facts: () => object|null, getKey: () => string|null, ask: (key: string, req: object) => Promise<object>,
   *   show?: (text: string, state: 'thinking'|'answer'|'error') => void, busy?: () => boolean,
   *   note?: (type: string, detail?: object) => void, trace?: (type: string, detail?: object) => void, now?: () => number, setTimer?: Function, clearTimer?: Function}} o
   *   busy: is the phone's voice really still playing? note: the ride's event log, never the words. trace: the
   *   rider's own report (talk-log.js), with the words, kept on this phone
   */
  constructor({ director, facts, getKey, ask, show = () => {}, busy = () => false, note = () => {}, trace = () => {}, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (h) => clearTimeout(h) }) {
    Object.assign(this, { director, facts, getKey, ask, show, busy, note, trace, now, setTimer, clearTimer });
    this.live = false;
    this.echo = new EchoGuard({ now });
    this.starter = new Starter();
    this.spend = { calls: 0, open: 0, usd: 0 };
  }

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
    this.starter.start(this.now());
  }

  stop() {
    this.unsaid('the ride ended');
    this.live = false;
    this.ride = null;
  }

  /** The rider said this, on purpose. @param {string} text @param {'button'|'tap'|'mic'} [by] mic: heard() has it in the report */
  async said(text, by = 'button') {
    const facts = this.live && text?.trim() ? this.facts() : null;
    if (!facts) return;
    const intent = understand(text);
    if (by !== 'mic') {
      this.trace('heard', { by, text, intent });
      this.starter.heard(text, this.now());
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
   * @param {string} text @param {number} [confidence] @param {boolean} [overCoach] the coach was speaking too
   * @returns {Promise<{act: string, intent?: string}|undefined>} what was done, so the page can close the mic on "quiet"
   */
  async heard(text, confidence, overCoach = false) {
    const facts = this.live ? this.facts() : null;
    if (!facts) return undefined;
    const asked = this.starter.waiting(this.now()); // an answer often uses the question's own words, so then only a long copy is an echo
    const echo = asked ? this.echo.isCopy(text) : this.echo.isEcho(text);
    let j = judge(text, confidence, { overCoach, echo, sinceCoachMs: this.echo.since(), skips: this.skips });
    const kept = (act, why) => this.trace('heard', { by: 'mic', text, confidence: round(confidence), overCoach, act, intent: j.intent, why });
    const number = asked && /^\d+$/.test(normal(text)) && !(confidence > 0 && confidence < MIN_CONFIDENCE); // "7", to "from one to ten"
    const clear = (number || isDialogue(text, confidence)) && !overCoach && !echo;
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
      if (!clear || normal(text).split(' ').length < 3) this.starter.scrap(this.now());
      kept('ignore', j.why);
      return j;
    }
    if (j.act === 'answer' && (canAnswer(j.intent, facts) || !this.getKey())) {
      kept('answer', 'answered from the ride');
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
    const held = !key ? 'no key' : facts.hot ? 'near max heart rate' : this.spend.open >= MAX_OPEN || this.spend.calls >= MAX_CALLS ? 'the ceiling on calls' // openAt: the last line that wasn't for the coach
      : !reply && this.now() - this.openAt < OPEN_GAP_MS ? "too soon after a line that wasn't for the coach" : null;
    kept(held ? 'ignore' : 'claude', held ? `ignored: ${held}` : reply ? "asked Claude: may be the answer to the coach's question" : 'asked Claude');
    if (held) return { act: 'ignore' };
    this.spend.open += 1;
    await this.claude(key, text, facts, true);
    return j;
  }

  /** Ask Claude and speak the reply, unless the moment has changed. */
  async claude(key, said, facts, open = false, again = false, starting = false) {
    const ride = this.ride;
    this.more = null;
    this.asking = true;
    this.spend.calls += 1;
    if (!open) this.show('Thinking…', 'thinking');
    this.trace('ask', { text: said, open, starting, ride: factsLine(facts) });
    const from = this.now();
    const r = await this.ask(key, askRequest({ said, facts, history: this.history, open, starting })).catch(() => ({ error: 'offline' }));
    if (ride && this.ride === ride) this.trace('reply', { ms: this.now() - from, text: r.text, error: r.error, status: r.status, tokensIn: r.usage?.input_tokens, tokensOut: r.usage?.output_tokens });
    if (!ride || this.ride !== ride) return;
    this.asking = false;
    this.spend.usd += costUsd(r.usage);
    this.note('talk-claude', { ok: Boolean(r.text), error: r.error ?? null, tokensIn: r.usage?.input_tokens ?? null, tokensOut: r.usage?.output_tokens ?? null });
    if (open && this.more && !again && this.spend.calls < MAX_CALLS) {
      // the rider went on after a pause: answer the whole thought once, not half of it over them
      return this.claude(key, `${said} ${this.more}`, this.facts() ?? facts, true, true);
    }
    if (starting && this.more) return this.claude(key, this.more, this.facts() ?? facts, true, true); // the rider spoke first after all
    if (open && (r.error || /^\W*skip\b/i.test(r.text))) {
      this.openAt = this.now();
      if (starting) return this.starter.nothing(this.now());
      this.skips += 1; // not for the coach, or trouble nobody asked about: say nothing
      return;
    }
    this.skips = 0;
    if (starting) return this.open({ kind: 'follow', text: r.text });
    this.starter.heard(said, this.now());
    if (r.error) return this.say(() => WHY[r.error] ?? WHY.busy, { state: 'error' });
    this.history = [...this.history, { said, reply: r.text }].slice(-KEEP);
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
    if (!facts || this.asking || this.pending || this.busy() || this.now() < this.director.until || this.director.spokeWithin?.(8000)) return;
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
   * @param {() => string} line @param {{urgent?: boolean, state?: 'answer'|'error'}} [o] urgent: cut in now
   */
  say(line, { urgent = false, state = 'answer' } = {}) {
    this.unsaid('a newer answer'); // the newest question wins
    const since = this.now();
    const attempt = () => {
      if (!this.live) return;
      const text = line();
      this.show(text, state);
      this.pending = text;
      if (urgent ? this.director.say(text, 'step') : !this.busy() && this.director.answer(text)) {
        this.pending = null;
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
  }
}

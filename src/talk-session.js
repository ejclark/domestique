/**
 * One ride's conversation: takes what the rider said, answers from the ride or asks Claude, and speaks when the
 * coach is not already speaking (ADR 0036). Safety first: the coach's own cues cut in on an answer, answers wait
 * for the coach, and near max heart rate there is no chat, only easing off.
 */
import { understand, answer, hotLine } from './talk.js';
import { askRequest, costUsd, WHY } from './talk-claude.js';

/** An answer that can't be spoken within this is about a moment that has passed; it stays on screen only. */
export const ANSWER_WAIT_MS = 8000;
/** Calls to Claude in one ride: a ceiling on cost. */
export const MAX_CALLS = 60;
export const AT_CEILING = `That was ${MAX_CALLS} questions to Claude this ride, so I'll stick to your numbers now.`;

export class Talk {
  /**
   * @param {{director: object, facts: () => object|null, getKey: () => string|null, ask: (key: string, req: object) => Promise<object>,
   *   show?: (text: string, state: 'thinking'|'answer'|'error') => void, busy?: () => boolean,
   *   note?: (type: string, detail?: object) => void, now?: () => number, setTimer?: Function, clearTimer?: Function}} o
   *   busy: is the phone's voice really still playing?
   */
  constructor({ director, facts, getKey, ask, show = () => {}, busy = () => false, note = () => {}, now = () => Date.now(), setTimer = (f, ms) => setTimeout(f, ms), clearTimer = (h) => clearTimeout(h) }) {
    Object.assign(this, { director, facts, getKey, ask, show, busy, note, now, setTimer, clearTimer });
    this.live = false;
    this.spend = { calls: 0, usd: 0 };
  }

  /** A new ride: nothing carried over from the last one. */
  start() {
    this.live = true;
    this.history = [];
    this.asking = false;
    this.ride = {}; // a late reply from the last ride is not this ride's
    this.spend = { calls: 0, usd: 0 };
  }

  stop() {
    this.live = false;
    this.ride = null;
    this.clearTimer(this.waiting);
  }

  /** The rider said this, on purpose. @param {string} text */
  async said(text) {
    const facts = this.live && text?.trim() ? this.facts() : null;
    if (!facts) return;
    const intent = understand(text);
    if (intent) {
      this.note('talk-asked', { intent }); // the kind of question, never the words
      return this.say(() => answer(intent, this.facts()), { urgent: intent === 'unwell' });
    }
    if (facts.hot) return this.say(() => hotLine(this.facts()));
    const key = this.getKey();
    if (!key || this.asking) return;
    if (this.spend.calls >= MAX_CALLS) return this.say(() => AT_CEILING);
    await this.claude(key, text, facts);
  }

  /** Ask Claude and speak the reply, unless the moment has changed. */
  async claude(key, said, facts) {
    const ride = this.ride;
    this.asking = true;
    this.spend.calls += 1;
    this.show('Thinking…', 'thinking');
    const r = await this.ask(key, askRequest({ said, facts, history: this.history })).catch(() => ({ error: 'offline' }));
    if (!ride || this.ride !== ride) return;
    this.asking = false;
    this.spend.usd += costUsd(r.usage);
    this.note('talk-claude', { ok: Boolean(r.text), error: r.error ?? null, tokensIn: r.usage?.input_tokens ?? null, tokensOut: r.usage?.output_tokens ?? null });
    if (r.error) return this.say(() => WHY[r.error] ?? WHY.busy, { state: 'error' });
    this.history = [...this.history, { said, reply: r.text }].slice(-3);
    this.say(() => hotLine(this.facts()) || r.text); // near max now: easing off is the answer
  }

  /**
   * Speak when the coach is not speaking; give up on the voice when that takes too long. The line is worked out as
   * it plays, so the numbers are current, and it shows on screen too, in case the voice can't be heard.
   * @param {() => string} line @param {{urgent?: boolean, state?: 'answer'|'error'}} [o] urgent: cut in now
   */
  say(line, { urgent = false, state = 'answer' } = {}) {
    this.clearTimer(this.waiting); // the newest question wins
    const since = this.now();
    const attempt = () => {
      if (!this.live) return;
      const text = line();
      this.show(text, state);
      if (urgent ? this.director.say(text, 'step') : !this.busy() && this.director.answer(text)) return;
      if (this.now() - since < ANSWER_WAIT_MS) this.waiting = this.setTimer(attempt, 400);
    };
    attempt();
  }
}

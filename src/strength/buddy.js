/**
 * The gym buddy (ADR 0038): walks the lifter through a workout with no hands, keeps quiet while they lift, and
 * talks between sets once their breath is back. Pure rules on an injected clock; buddy-ui.js gives it the
 * microphone, the voice and the screen.
 *
 * What the first voice ride taught (Dec 21: 18 of 34 lines thrown away, and the rider gave up after 6 minutes):
 *   - the lifter can always talk over it: the buddy stops mid-word, and only its own echo is taken out (buddy-echo.js)
 *   - nothing said is dropped: every line is in the report, and lines nobody answered go to Claude with the next one
 *   - it waits: a thought ends at a real pause, pieces are joined, and a reply that comes back late is held and merged
 *   - the rest clock waits too: no set starts over someone who is talking or still loading a bar
 * Pain, dizziness and a stuck rep come before all of it (buddy-safety.js).
 */
import { PAIR_MOVE } from './planner.js';
import { normal, isDialogue } from '../talk.js';
import { costUsd, WHY, KEEP } from '../talk-claude.js';
import { parseHeard, isFeedback, isFeedbackEnd } from './heard.js';
import { danger } from './buddy-safety.js';
import { buddyRequest, readBuddy, situation } from './buddy-claude.js';
import { weightLine } from './buddy-plan.js';
import { commands } from './buddy-commands.js';
import { hurt } from './buddy-hurt.js';
import * as W from './buddy-words.js';
import { Limits, limitAnswer, plainAnswer } from './limits-live.js';
import { push } from './drill.js';
import { speechMs } from '../director.js';

/** A talk line has already settled for 0.6 s in talk-listen.js; this much more quiet and the thought is over. */
export const TURN_MS = 800;
/** Words that never became a finished line are taken as they stand after this: Android can end a session mid-sentence. */
export const PARTIAL_MS = 3000;
/** Feedback gets longer pauses: people stop to think. Going on soon after "Got it" adds to the same piece. */
export const FEEDBACK_MS = 4000;
export const FEEDBACK_MORE_MS = 12000;
/** Let them breathe before asking how it went. */
export const BREATH_MS = 12000;
export const LAST_BREATH_MS = 8000;
/** A quiet lifter gets one easy opener this long after the question, on every other long rest. */
export const OPENER_MS = 15000;
/** The clock keeps this much rest in hand while they talk or set up, for at most this long in one rest. */
export const HOLD_SEC = 12;
export const HOLD_MAX_MS = 180000;
export const GATE_MAX_MS = 240000;
export const GATE_NUDGE_MS = 60000;
/** A set this long most likely ended without a "done". */
export const LONG_SET_MS = 120000;
/** After the workout, quiet for this long closes the microphone. */
export const WRAP_MS = 15000;
/** Calls to Claude in one workout: a ceiling on cost. */
export const MAX_CALLS = 120;
/** A rest shorter than this has no room for a question. */
const LONG_REST = 60;
/** Mid-set, this many words is talk, so they aren't lifting. */
const TALK_WORDS = 8;

const wordsIn = (t) => normal(t).split(' ').filter(Boolean).length;
/** In place of anything about what hurts before the workout: the report can be shared, and that answer stays on the phone (hurt-ask.js). */
const OWN = '(what hurts: kept out of the report)';
const DIRECT = /\b(buddy|coach|domestique)\b|^(what|whats|how|hows|should|can|could|is|am|do|does|which|where|why) /;

export class Buddy {
  /**
   * @param {{session: import('./session.js').Session, name: string, kit: object,
   *   voice: {say: (t: string, urgent?: boolean) => void, cut: () => void, active: () => boolean},
   *   echo: import('./buddy-echo.js').Echo, log: import('./buddy-log.js').BuddyLog,
   *   getKey: () => string|null, ask: (key: string, body: object) => Promise<object>,
   *   play: (events: object[]) => void, onStart: () => void, onStop?: () => void, preflight?: string, now?: () => number}} o
   *   play: hand session events to the page, which gives them back through events(); onStart: they said ready; onStop: the talk after the workout is over;
   *   preflight: one thing to do before the first lift, said first; limits: what is a lot for them today (limits-live.js);
   *   hurt: the question before the first lift, while it is open (hurt-ask.js)
   */
  constructor({ session, name, kit, voice, echo, log, getKey, ask, play, onStart, onStop = () => {}, preflight = '', limits = null, hurt = null, now = () => Date.now() }) {
    Object.assign(this, { session, name, kit, voice, echo, log, getKey, ask, play, onStart, onStop, preflight, now });
    this.limits = limits ?? new Limits({ session, kit, workout: { items: session.steps } });
    this.hurt = hurt;
    this.canHear = false;
    this.wasDeaf = false;
    this.hint = ''; // the words we last told them to say: just those are an answer, not our echo
    this.turn = null; // what they're saying: { kind: 'talk'|'feedback', texts, at, noted, applied }
    this.wordsAt = -Infinity;
    this.partial = null; // { text, over }: words still coming in
    this.rescued = null; // a partial already acted on, in case its finished line turns up after all
    this.asking = null; // { said, at }: Claude is thinking
    this.kept = null; // a reply that came back while they were talking
    this.queue = []; // lines waiting for a gap
    this.saying = null; // the line being spoken
    this.history = [];
    this.aside = []; // said mid-set, still unanswered
    this.raised = session.raised;
    this.seen = new Set(); // lifts already set up
    this.loads = {}; // the last load announced per lift
    this.rest = null;
    this.setAt = 0;
    this.paused = null; // { why: 'unwell'|'pain'|'dropped', ex }
    this.confirm = null;
    this.hush = false;
    this.wantUnit = null; // a number that could be pounds or reps, asked about
    this.calm = false; // something hurt, or they felt unwell: no more push today (drill.js)
    this.mode = 'lift'; // then 'wrap', then 'off'
    this.asked = 0;
    this.openers = 0;
    this.last = { heard: '', said: '' };
    this.lastFeedback = null;
    this.spend = { calls: 0, usd: 0 };
    this.told = new Set(); // troubles said aloud once
  }

  /* ---------- the workout, as it happens ---------- */

  /** The workout is on screen; nothing starts until they say ready. */
  intro() {
    const first = this.session.step;
    this.loads[first.ex] = first.weight;
    if (this.hurt?.open) this.ownWords(this.hurt.line());
    else this.cue(() => W.introLine(first, this.kit, this.preflight));
    if (!this.getKey()) this.cue(() => W.NO_KEY_LINE);
  }

  /** The next line of the question about what hurts: said, and never written down. */
  ownWords(text) {
    this.queue = this.queue.filter((q) => !q.own);
    if (text) this.queue.push({ line: () => text, kind: 'reply', own: true, ok: () => Boolean(this.hurt?.open) });
  }

  /** That question is answered, by voice or by tap: on with the first lift, as the day now has it. @param {boolean} go they also said they are ready */
  hurtDone(go = false) {
    this.queue = this.queue.filter((q) => !q.own);
    const first = this.session.step;
    this.loads = { [first.ex]: first.weight };
    if (go) return void this.onStart();
    this.cue(() => W.introLine(first, this.kit, this.preflight));
  }

  /**
   * Back in a workout the page closed on: where it stands, and nothing starts before they say ready.
   * @param {{why: string, ex: string}|null} [paused] it was paused because something hurt: it still is
   * @param {boolean} [calm] something hurt earlier: still no push
   */
  again(paused = null, calm = false) {
    this.calm = calm || Boolean(paused);
    const s = this.session;
    if (s.phase === 'checkin') return this.events([{ type: 'ask-last', step: s.step }]);
    if (s.phase === 'set') {
      this.events([{ type: 'go', step: s.step }]);
      this.queue = [];
      return this.cue(() => `${W.againLine(s.step, this.kit)} Say done when you finish.`);
    }
    this.events([{ type: 'rest-start', step: s.step, next: s.next, sec: s.restSec, ask: false, move: true }]);
    this.rest.gate = true; // the microphone isn't open yet; if it never opens, mic() lets the clock run
    this.queue = [];
    this.paused = paused;
    if (paused) return this.cue(() => "Still paused. Say carry on when you're ready, or finish up.");
    this.cue(() => `${W.restLine({ sec: s.restSec, next: s.next, kit: this.kit, move: true, gate: true, changed: true })} Say ready when you're set.`);
  }

  /** Session events (session.js), after the page has chimed and buzzed them. @param {object[]} evs */
  events(evs) {
    for (const ev of evs) this.event(ev);
    this.log.sets(this.session.log);
  }

  /** A few words of push for a moment, or nothing: told to be quiet, or it is not the day for it. @param {keyof typeof import('./drill.js').PUSH} when */
  push(when) {
    return this.hush || this.calm ? '' : push(when, this.session.log.length);
  }

  /** The set ended while its own call was still being said: that line is history now. */
  over() {
    if (this.saying?.kind !== 'cue' || !this.voice.active()) return;
    this.saying = null;
    this.voice.cut();
  }

  event(ev) {
    const t = this.now();
    if (ev.type === 'set-start' || ev.type === 'go') {
      const step = ev.step;
      const told = this.rest?.headed === this.session.i; // the ten-second call already gave the set
      this.queue = [];
      this.rest = null;
      this.setAt = t;
      this.nudged = false;
      this.seen.add(step.ex);
      this.log.add('set', { lift: step.name, set: step.set, of: step.of, kind: step.kind, reps: step.reps, weight: step.weight });
      if (ev.type === 'set-start') this.cue(() => `${W.setLine(step)} ${W.stopLine(step)} Say done when you finish.`);
      else this.cue(() => (told ? this.push(step.kind === 'work' && step.set === step.of && step.of > 1 ? 'last' : 'go').replace(/^(?!Go)/, 'Go! ').trim() : `Go. ${W.setLine(step)} ${W.stopLine(step)}`));
    } else if (ev.type === 'rest-start') {
      this.over();
      const { next, step, sec } = ev;
      const gate = this.canHear && !this.seen.has(next.ex);
      const changed = this.loads[next.ex] !== next.weight;
      this.loads[next.ex] = next.weight;
      this.rest = { at: t, sec, gate, ex: next.ex, headed: sec < LONG_REST / 2 && !gate ? this.session.i + 1 : null, held: 0, heldAt: t, work: step.kind === 'work', long: sec >= LONG_REST, askAt: step.kind === 'work' && sec >= LONG_REST ? t + BREATH_MS : null };
      this.queue = [];
      this.cue(() => `${sec > 20 ? this.push('rest') : ''} ` + W.restLine({ sec, next: this.session.next ?? next, kit: this.kit, move: next.ex !== step.ex, gate, changed }));
    } else if (ev.type === 'rest-call') {
      if (!this.rest?.gate && t - this.wordsAt > 8000 && !this.saying && !this.queue.length) this.cue(() => `${ev.sec} seconds. ${this.push('soon')}`);
    } else if (ev.type === 'heads-up') {
      const again = this.rest?.headed === this.session.i + 1;
      if (this.rest) this.rest.headed = this.session.i + 1;
      this.queue = this.queue.filter((q) => q.kind !== 'cue');
      const changed = this.loads[ev.next.ex] !== ev.next.weight; // picked on the screen since the rest began (next-load.js)
      this.loads[ev.next.ex] = ev.next.weight;
      if (!again || !this.rest?.gate) this.cue(() => (again ? `${ev.sec} seconds.` : W.headsUpLine({ sec: ev.sec, next: ev.next, gate: this.rest?.gate, move: ev.next.ex !== this.session.step.ex, load: changed ? W.loadSay(ev.next, this.kit) : '', push: this.push('ready') })));
    } else if (ev.type === 'ask-last') {
      this.over();
      this.rest = { at: t, sec: 0, gate: false, held: 0, heldAt: t, work: true, long: true, last: true, askAt: t + LAST_BREATH_MS };
      this.queue = [];
      this.cue(() => W.LAST_LINE);
    } else if (ev.type === 'rest-added') this.reply('Take your time.');
    else if (ev.type === 'undone') {
      this.rest = null;
      this.queue = [];
      this.setAt = t;
      this.reply('Back to it.');
    } else if (ev.type === 'lift-back') {
      const { ex } = ev.next;
      if (this.rest) Object.assign(this.rest, { gate: this.canHear && !this.seen.has(ex), ex, headed: null });
      this.queue = [];
      this.reply(`It's back. ${W.liftName(ev.next)} is next.`);
    } else if (ev.type === 'finished') this.wrap();
  }

  /** The microphone opened or failed (talk-listen.js states). @param {string} s */
  mic(s) {
    this.canHear = s === 'listening' || (this.canHear && s === 'offline');
    if (s === 'listening') return;
    if (['blocked', 'no-mic', 'unsupported'].includes(s)) {
      if (this.rest) this.rest.gate = false; // nobody can say ready to a dead microphone
      if (!this.wasDeaf && this.mode === 'lift') this.cue(() => W.DEAF_LINE);
      this.wasDeaf = true;
    }
  }

  /* ---------- listening ---------- */

  /** Are they talking right now, or so lately that the thought may go on? */
  talking(t = this.now()) {
    return Boolean(this.turn || this.partial) || t - this.wordsAt < TURN_MS;
  }

  /** Words coming in, not finished yet: their voice wins, so the buddy stops. @param {string} text */
  words(text) {
    const over = this.voice.active();
    const mine = this.echo.strip(text, { over });
    if (!mine || !isDialogue(mine)) return;
    this.wordsAt = this.now();
    this.partial = { text, over: over || Boolean(this.partial?.over) };
    if (this.session.phase === 'set' && ['stuck', 'unwell'].includes(danger(mine, { lifting: true }))) {
      this.heard(text, null, over); // no waiting for the end of the sentence
      this.rescued = { text, at: this.now() };
      return;
    }
    if (!over || this.saying?.kind === 'safety' || this.echo.likely(text)) return;
    const cut = this.saying;
    this.saying = null;
    this.voice.cut();
    this.log.add('cut', { text: cut?.own ? OWN : cut?.text });
    if (cut?.kind === 'cue' && !cut.again) this.queue.unshift({ ...cut, again: true }); // the load still matters once they've finished
  }

  /**
   * One finished line from the microphone.
   * @param {string} text @param {number} [confidence] @param {boolean} [over] the buddy was speaking during it
   */
  heard(text, confidence, over = false) {
    if (this.mode === 'off') return;
    const t = this.now();
    this.partial = null;
    const mine = this.unheard(this.echo.strip(text, { over }) || ((over && (this.answers(text) || this.early(text, t))) || (this.limits.open && plainAnswer(text, this.limits.open)) || (this.hint && normal(text) === normal(this.hint)) ? text : ''), t);
    const { phase } = this.session; // before anything it sets off
    const keep = (act, extra) => this.log.add('heard', { text, mine: mine === text ? null : mine, conf: Number.isFinite(confidence) ? Math.round(confidence * 100) / 100 : null, over, phase, act, ...extra });
    if (!mine) return keep('echo');
    const lifting = phase === 'set';
    const risk = danger(mine, { lifting });
    if (this.hurt?.open && risk !== 'unwell') { // before the first lift: about to say what hurts, not hurt just now
      this.log.add('heard', { text: OWN, phase, act: 'asked' });
      this.wordsAt = -Infinity;
      if (over) this.voice.cut();
      this.ownWords(this.hurt.hear(mine));
      return;
    }
    // telling us about the app, on their feet: "it's a pain" is a figure of speech there, feeling faint never is
    if (risk && (risk === 'unwell' || lifting || this.turn?.kind !== 'feedback')) {
      keep(risk);
      return this.danger(risk, mine);
    }
    if (!isDialogue(mine, confidence)) return keep('noise');
    this.wordsAt = t;
    this.last.heard = mine;
    if (this.paused && this.pausedAnswer(mine)) return keep('answer');
    const answer = this.limits.open && this.turn?.kind !== 'feedback' ? limitAnswer(mine, this.limits.open) : null;
    if (answer) {
      this.wordsAt = -Infinity;
      if (over) this.voice.cut();
      this.reply(this.limits.take(answer));
      return keep(`limit ${answer}`);
    }

    if (this.turn?.kind === 'feedback') {
      keep('feedback');
      this.turn.texts.push(mine);
      if (isFeedbackEnd(mine)) this.endTurn();
      return;
    }
    if (this.rest) this.rest.talked = true;
    if (this.mode === 'wrap' && this.wrapAnswer(mine)) return keep('end');
    if (isFeedback(mine) || this.mode === 'wrap') {
      keep('feedback');
      return this.startFeedback(mine);
    }
    let cmd = parseHeard(mine);
    if (this.turn && cmd) {
      if (['ready', 'skip', 'done'].includes(cmd.type)) this.endTurn(); // "that was heavy ... okay, ready": both count
      else cmd = null;
    }
    if (cmd && this.command(cmd, mine)) {
      this.wordsAt = -Infinity; // handled: no pause to wait out
      if (over) this.voice.cut();
      return keep(cmd.type);
    }
    if (this.lastFeedback && t - this.lastFeedback.at < FEEDBACK_MORE_MS * (this.lastFeedback.bare ? 2 : 1) && !cmd) {
      keep('feedback');
      return this.startFeedback(mine, true);
    }
    if (this.session.phase === 'set' && !this.turn && wordsIn(mine) < TALK_WORDS && !DIRECT.test(normal(mine))) {
      this.aside = [...this.aside, mine].slice(-6);
      return keep('aside');
    }
    keep('talk');
    this.add(mine);
  }

  /** Our own "say ready" and their "ready" look the same; on its own, while a command is due, it is theirs. */
  answers(text) {
    const type = parseHeard(text)?.type;
    return ['ready', 'skip', 'more', 'resume'].includes(type) || (type === 'done' && this.session.phase === 'set' && this.now() - this.setAt > 8000);
  }

  /** Said over our own question, with a word from it, before we had got that far: theirs. */
  early(text, t) {
    if (!(this.limits.open || this.hurt?.open) || !this.saying) return false;
    const at = this.echo.firstAt(text);
    return at !== null && t - this.saying.at < 0.8 * at * speechMs(this.saying.text);
  }

  /** What is new in a line whose beginning was already acted on. */
  unheard(text, t) {
    const r = this.rescued;
    this.rescued = null;
    if (!r || t - r.at > 10000 || !normal(text).startsWith(normal(r.text))) return text;
    return text.split(/\s+/).slice(r.text.split(/\s+/).length).join(' ');
  }

  /** More of what they're saying. */
  add(text) {
    this.turn ??= { kind: 'talk', texts: [], notes: [] };
    this.turn.texts.push(text);
    this.wordsAt = this.now();
  }

  startFeedback(text, more = false) {
    const old = more ? this.lastFeedback : null;
    this.voice.cut();
    this.saying = null;
    this.queue = this.queue.filter((q) => q.kind === 'cue');
    this.turn = { kind: 'feedback', texts: [...(this.turn?.texts ?? []), text], notes: [], id: old?.id, before: old?.text, where: old?.where ?? this.where() };
    this.lastFeedback = null;
    this.wordsAt = this.now();
  }

  /** The moment, in words, for a piece of feedback. */
  where() {
    const s = this.session;
    if (this.mode === 'wrap') return 'after the workout';
    if (s.phase === 'ready') return 'before the first set';
    const st = s.step;
    return `${s.phase === 'set' ? 'during' : 'after'} ${st.name}, ${st.kind === 'warmup' ? 'warm-up' : 'set'} ${st.set} of ${st.of}`;
  }

  /** They have stopped: act on the whole thought at once. */
  endTurn() {
    const turn = this.turn;
    this.turn = null;
    this.wordsAt = -Infinity;
    const said = turn.texts.join(' ');
    if (turn.kind === 'feedback') {
      const text = [turn.before, said].filter(Boolean).join(' ');
      const id = this.log.feedback(text, { where: turn.where, id: turn.id ?? null });
      const bare = wordsIn(text) <= 2; // only the word itself: they're about to say it
      this.lastFeedback = { id, text, where: turn.where, at: this.now(), bare };
      this.remember(said, 'Got it.');
      if (this.rest) this.rest.askAt = null;
      return void this.reply(turn.before ? 'Added.' : bare ? "Go ahead, I'm writing." : 'Got it.');
    }
    if (this.kept?.said === said) return void this.deliver(said, this.kept.reply, turn.notes);
    this.talk(said, turn.notes);
  }

  /** Answer talk: Claude when there is a key, a few words when there isn't. */
  talk(said, notes = []) {
    this.kept = null;
    if (this.rest) this.rest.askAt = null;
    const key = this.getKey();
    if (key && !this.hush && this.spend.calls < MAX_CALLS) return void this.claude(key, said, notes);
    if (key && !this.hush) this.once('ceiling', "That's my limit on chat for today. I'll still run the sets.");
    else if (!notes.length && !this.hush) this.reply(this.unchanged(said) ?? 'Got it.');
  }

  async claude(key, said, notes) {
    const token = {};
    this.token = token;
    this.asking = { said, at: this.now() };
    this.spend.calls += 1;
    const row = this.lastWork();
    const now = situation({ name: this.name, view: this.session.view(this.now()), log: this.session.log, kit: this.kit, weight: weightLine(this.session, row, this.kit, this.raised), state: this.stateLine(), aside: this.aside, notes });
    this.log.add('ask', { text: said, notes: notes.join('; ') });
    const from = this.now();
    const lifting = this.session.phase === 'set';
    const r = await this.ask(key, buddyRequest({ said, situation: now, history: this.history })).catch(() => ({ error: 'offline' }));
    this.spend.usd += costUsd(r.usage);
    this.log.add('reply', { ms: this.now() - from, text: r.text, error: r.error, status: r.status, tokensIn: r.usage?.input_tokens, tokensOut: r.usage?.output_tokens });
    if (this.token !== token || this.mode === 'off') return;
    this.asking = null;
    if (this.mode === 'wrap') return;
    const reply = r.text ? readBuddy(r.text) : null;
    const error = reply ? null : r.error ?? 'busy';
    if (this.talking() && this.turn?.kind !== 'feedback') {
      // they went on: hold this reply, and answer the whole thought once
      this.kept = { said, reply: { reply, error } };
      this.turn = { kind: 'talk', texts: [said, ...(this.turn?.texts ?? [])], notes: [...notes, ...(this.turn?.notes ?? [])] };
      return;
    }
    this.deliver(said, { reply, error }, notes, !lifting && this.session.phase === 'set');
  }

  /** Do what the answer's fields may do, then say its words. late: the next set has started, so say nothing. */
  deliver(said, { reply, error }, notes = [], late = false) {
    this.kept = null;
    if (!reply) {
      if (wordsIn(said) >= TALK_WORDS) this.log.feedback(said, { where: this.where() }); // it might have been: keep it where it will be read
      if (error === 'key' || error === 'limit' || error === 'cap') return void this.once(error, `${WHY[error]} I'll keep running the sets.`);
      return void (late || this.reply(notes.length ? 'Got it.' : 'I lost signal there, but I kept what you said.'));
    }
    this.aside = [];
    for (const s of reply.sets) this.session.fix(s.n - 1, { reps: s.reps, rir: s.left === null ? null : Math.min(4, s.left) });
    const limit = reply.sets.some((s) => s.left !== null) ? this.limits.follow(this.lastWork()) : null;
    if (reply.sets.length) this.log.sets(this.session.log);
    let words = reply.say;
    if (reply.feedback) this.log.feedback(said, { where: this.where() });
    if (limit) words = limit;
    else if (reply.weight !== 'same') words = this.changeWeight(reply.weight, words) ?? words;
    if (reply.act === 'more') this.session.addRest(30, this.now());
    if (reply.act === 'skip') this.skipLift(this.paused?.ex ?? this.session.next?.ex);
    if (reply.act === 'resume' && this.paused && this.paused.why !== 'unwell') this.paused = null;
    if (reply.act === 'done' && this.session.phase === 'set') this.play(this.session.done(this.now()));
    this.remember(said, words);
    if (words && !late) this.reply(words);
  }

  remember(said, reply) {
    this.history = [...this.history, { said, reply }].slice(-KEEP);
  }

  /* ---------- speaking ---------- */

  /** A line of the walk-through: waits for a gap, and is dropped once its moment has passed. */
  cue(line) {
    const at = `${this.session.i}${this.session.phase}`;
    this.queue.push({ line, kind: 'cue', ok: () => at === `${this.session.i}${this.session.phase}` });
  }

  /** An answer: the newest wins. */
  reply(text) {
    const ours = Boolean(this.limits.open); // a question about the weight they just asked for comes before a load cut short: that load is what it settles
    this.queue = [...this.queue.filter((q) => q.kind !== 'reply' && !(ours && q.again)), { line: () => text, kind: 'reply', ok: () => true }];
  }

  once(id, text) {
    if (this.told.has(id)) return;
    this.told.add(id);
    this.reply(text);
  }

  /** Now, over anything. */
  urgent(text) {
    this.queue = [];
    this.voice.cut();
    this.speak({ kind: 'safety', text }, true);
  }

  speak(item, urgent = false) {
    this.saying = { ...item, at: this.now() };
    this.last.said = item.text;
    this.echo.said(item.text);
    this.log.add('spoke', { kind: item.kind, text: item.own ? OWN : item.text });
    this.voice.say(item.text, urgent);
  }

  /** Ask how it went, or open an easy subject, when it's time. */
  start(t) {
    const r = this.rest;
    if (!r || this.hush || this.paused || !this.canHear || this.queue.length || this.asking || this.talking(t)) return;
    if (r.askAt !== null && t >= r.askAt && t - this.wordsAt > 3000) {
      r.askAt = null;
      const two = this.session.log.at(-1)?.kind === 'work' && this.session.step.pair === 'B' && this.session.log.at(-2)?.rir == null && this.session.log.at(-2)?.kind === 'work';
      r.askedAt = t;
      if (this.session.pending === null && !two) return; // already told us
      const text = W.howLine(this.asked, two);
      this.asked += 1;
      this.queue.push({ kind: 'ask', line: () => text, ok: () => this.session.phase !== 'set' });
      this.remember('', text);
    } else if (r.askedAt && !r.opened && !r.last && !r.talked && t - r.askedAt > OPENER_MS && this.asked % 2 === 0 && this.openers < W.OPENERS.length && this.session.view(t).restLeftSec > 25) {
      r.opened = true;
      const text = W.OPENERS[this.openers];
      this.openers += 1;
      this.queue.push({ kind: 'ask', line: () => text, ok: () => this.session.phase !== 'set' });
      this.remember('', text);
    }
  }

  /** Every quarter second. */
  tick() {
    if (this.mode === 'off') return;
    const t = this.now();
    const speaking = this.voice.active();
    if (!speaking) this.saying = null;
    if (this.partial && t - this.wordsAt >= PARTIAL_MS) {
      const { text, over } = this.partial;
      this.heard(text, null, over);
      this.rescued = { text, at: t };
    }
    if (this.turn && !this.partial && t - this.wordsAt >= (this.turn.kind !== 'feedback' ? TURN_MS : !this.turn.before && wordsIn(this.turn.texts.join(' ')) <= 2 ? 2 * TURN_MS : FEEDBACK_MS)) this.endTurn();
    this.start(t);
    this.keepClock(t, speaking);
    if (this.session.phase === 'set' && !this.nudged && t - this.setAt > LONG_SET_MS && t - this.wordsAt > 10000) {
      this.nudged = true;
      this.reply(`${this.push('back')} Say done when that set's finished.`);
    }
    if (!speaking && !this.talking(t)) {
      this.queue = this.queue.filter((q) => q.ok());
      const q = this.queue.shift();
      if (q) return this.speak({ ...q, text: q.line().replace(/\s+/g, ' ').trim() });
    }
    if (this.idle(t)) this.close(t);
    else {
      if (this.rest) this.rest.quietAt = null;
      if (!this.leaving) this.wrapAt = t;
    }
  }

  idle(t) {
    return !this.voice.active() && !this.queue.length && !this.talking(t) && !this.asking;
  }

  /** Nothing starts over them: the rest waits while they talk, set up, or are hurt. */
  keepClock(t, speaking) {
    const r = this.rest;
    if (!r || this.session.phase !== 'rest') return;
    const busy = this.talking(t) || this.asking || (speaking && this.saying?.kind !== 'cue') || this.queue.some((q) => q.kind !== 'cue');
    const waiting = r.gate && t - r.at < r.sec * 1000 + GATE_MAX_MS;
    const low = this.session.view(t).restLeftSec <= HOLD_SEC;
    if (low && (busy || waiting)) r.held += t - r.heldAt;
    r.heldAt = t;
    r.waiting = Boolean(this.paused || (low && (waiting || busy)));
    if (this.paused) return this.session.hold(t, HOLD_SEC);
    if (speaking) this.session.hold(t, 4); // our own call finishes before the last three seconds
    if (waiting) {
      // the ten-second call comes once, then the clock stands until they say ready
      this.session.hold(t, r.headed === this.session.i + 1 || r.sec <= PAIR_MOVE ? HOLD_SEC - 3 : 0);
      if (!r.nudged && r.held > GATE_NUDGE_MS && !busy) {
        r.nudged = true;
        this.reply(`${this.push('wait') || 'No rush.'} Say ready when you're set.`);
      }
      return;
    }
    if (busy && (r.held < HOLD_MAX_MS || this.turn?.kind === 'feedback')) this.session.hold(t, HOLD_SEC);
  }

  /* ---------- the end ---------- */

  /** After the last word about the last set, finish; after the workout, one more chance to say what should change. */
  close(t) {
    if (this.mode === 'wrap') {
      if (t - this.wrapAt > WRAP_MS) this.stop();
      return;
    }
    const r = this.rest;
    if (this.session.phase !== 'checkin' || !r?.last || this.paused) return;
    r.quietAt ??= t;
    if (t - r.quietAt > (r.talked || this.session.pending === null ? 5000 : 30000)) this.play(this.session.finish(t));
  }

  wrap() {
    this.mode = 'wrap';
    this.queue = [];
    this.turn = this.turn?.kind === 'feedback' ? this.turn : null;
    this.asking = null;
    this.token = null;
    this.wrapAt = this.now();
  }

  /** The summary is on screen. @param {string} line the spoken wrap-up */
  finished(line) {
    this.queue.push({ kind: 'reply', line: () => (this.canHear ? `${line} ${W.WRAP_LINE}` : line), ok: () => true });
  }

  /** After the workout: "nope" ends it. @returns {boolean} handled */
  wrapAnswer(text) {
    const n = normal(text);
    if (!/^(no|nope|nah|nothing|im good|im done|were done|all good|thats (it|all)|thanks|thank you|bye|see you|no (thanks|im good|thats it))( (thanks|thank you|bye|buddy))*$/.test(n)) return false;
    this.reply('Later.');
    this.leaving = true;
    this.wrapAt = -Infinity;
    this.wordsAt = -Infinity;
    return true;
  }

  stop() {
    if (this.mode === 'off') return;
    if (this.turn?.kind === 'feedback') this.endTurn(); // the tap that ends it must not eat the words
    else if (this.turn && this.turn.texts.length) this.log.feedback(this.turn.texts.join(' '), { where: this.where() });
    this.turn = null;
    this.mode = 'off';
    this.queue = [];
    this.log.sets(this.session.log);
    this.log.end({ calls: this.spend.calls, usd: Math.round(this.spend.usd * 1e4) / 1e4 });
    this.onStop();
  }

  /** What the screen shows. */
  view() {
    const t = this.now();
    const f = this.turn?.kind === 'feedback';
    return {
      state: this.mode === 'off' ? 'off' : f ? 'feedback' : this.voice.active() ? 'talking' : this.talking(t) ? 'hearing' : this.asking ? 'thinking' : 'listening',
      words: f ? wordsIn([this.turn.before, ...this.turn.texts].filter(Boolean).join(' ')) : 0,
      heard: f ? this.turn.texts.at(-1) : this.last.heard,
      said: this.last.said,
      calm: this.calm,
      gate: Boolean(this.rest?.gate) && this.session.phase === 'rest',
      waiting: Boolean(this.rest?.waiting) && this.session.phase === 'rest',
      paused: this.paused?.why ?? null,
      wrap: this.mode === 'wrap',
    };
  }
}

Object.assign(Buddy.prototype, commands, hurt);

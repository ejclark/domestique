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
import { PAIR_MOVE, checksGuess } from './planner.js';
import { MIN_CONFIDENCE, normal, isDialogue } from '../talk.js';
import { costUsd, WHY, KEEP } from '../talk-claude.js';
import { OUT_OF_SIGHT, GOES_UNDER, GET_DOWN, UP_LINE, FOLLOW_LINE, COUNT_IN_LINE, LONGER_LINE } from './out-of-sight.js';
import { putsDown, DOWN_FIRST, DOWN_SAY, DOWN_MS, STUCK_SAY } from './put-down.js';
import { parseHeard, isFeedback, isFeedbackEnd, isNote, liftOnly, askedBack, moreLeft, startsLight, thatsAll, usualIn, usualNumber } from './heard.js';
import { aboutApp, danger, hitThem, mayBeDanger } from './buddy-safety.js';
import { NAME_MS, afterName, alarm } from './buddy-name.js';
import { HALF, room, roomLine } from './room.js';
import { STOP, wholeLine, yesNo } from './plain-talk.js';
import { PRIVATE_LINE, isPrivate } from './private.js';
import { speechMs } from '../director.js';
import { readBuddy, situation } from './buddy-claude.js';
import { weightLine } from './buddy-plan.js';
import { commands } from './buddy-commands.js';
import { hurt } from './buddy-hurt.js';
import { asks } from './buddy-asks.js';
import { note } from './note.js';
import { tried } from './step-back.js';
import { torn } from './torn.js';
import { aboutScreen, callIn, saysSo } from './stays.js';
import { plainHurt } from './hurt.js';
import * as W from './buddy-words.js';
import { turned } from './words.js';
import { benchChange } from './bench-set.js';
import { finds, goesOn } from './next-load.js';
import { beats } from './last-time.js';
import { paceOf } from './count.js';
import { setMs } from './session.js';
import { landMs } from './land.js';
import { Limits, limitAnswer, plainAnswer } from './limits-live.js';
import { Deaf } from './deaf.js';
import { ASK_LINE, hardIn } from './finish/hard.js';
import { WORDS, notCountedIn } from './not-counted.js';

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
/** A set is never over this soon after it began: a "done" then was meant for the one before (chaos seed 20068: a set nobody did was saved). */
export const TOO_SOON_MS = 8000;
/** A quiet lifter gets one easy opener this long after the question, on every other long rest. */
/** The clock keeps this much rest in hand while they talk or set up, for at most this long in one rest. */
export const HOLD_SEC = 12;
/** The microphone goes on moving this long after the last sound that came in as words, and says it left a line alone for this long (ms, our own numbers). */
const SOUND_MS = 900;
const PASSED_MS = 5000;
/** Room for the set's own line before the first rep. */
const SET_LINE_MS = 6000;
export const HOLD_MAX_MS = 180000;
export const GATE_NUDGE_MS = 60000;
/** A set most likely ended without a "done" after twice the time its reps need, and no sooner or later than these. */
export const LONG_SET_MS = 180000;
export const SHORT_NUDGE_MS = 75000;
/** After the coach's own question, a bare answer needs no name for this long: a phone call can hold a stray "two", so not longer. */
export const ANSWER_MS = 8000;
/** The microphone closes and opens again by itself, and what is said in between is lost. A line that begins this soon after it opened may have lost its first word, ms (our own number). */
const CUT_MS = 1500;
/**
 * "End workout" with its "end" lost: "workout" and nothing else. In a real workout it was let go as somebody else's word during the count into a set.
 * Only this one is made whole: it asks before it ends anything, so being wrong costs a "no". @param {string} text @param {number} since ms from the microphone opening to the line
 */
const wholeEnd = (text, since) => (since >= 0 && since < CUT_MS && /^(the |my |this )?workout$/.test(normal(text)) ? 'end workout' : text);
/** "End the workout here?" waits this long for a bare yes. */
const ENDING_MS = 30000;
/** "Once more" stays up this long after a "ready" that wasn't taken. */
const AGAIN_MS = 6000;
/** After the workout, quiet for this long closes the microphone. */
export const WRAP_MS = 15000;
/** Calls to Claude in one workout: a ceiling on cost. */
export const MAX_CALLS = 120;
/** What a stray word can set off (ownPiece). */
const ACTS = ['ready', 'skip', 'nextset', 'more', 'resume', 'done', 'finish', 'again', 'undo', 'skiplift'];
/** A lift and its weight, to know what has already been said. */
const loadOf = (step) => `${step.ex} ${step.weight}`;
/** A rest shorter than this has no room for a question. */
const LONG_REST = 60;
/** Mid-set, this many words is talk, so they aren't lifting. */
const TALK_WORDS = 8;

const wordsIn = (t) => normal(t).split(' ').filter(Boolean).length;
/** In place of anything about what hurts before the workout: the report can be shared, and that answer stays on the phone (hurt-ask.js). */
const OWN = '(what hurts: kept out of the report)';
const DIRECT = /\b(buddy|coach|domestique)\b|^(what|whats|how|hows|should|can|could|is|am|do|does|which|where|why) /;
/** A question about how a lift is done that no note answers, with no one else to ask. */
const NO_NOTE = "I don't have a checked answer to that. I kept your question.";

export class Buddy {
  /**
   * @param {{session: import('./session.js').Session, name: string, kit: object,
   *   voice: {say: (t: string, urgent?: boolean) => void, cut: () => void, active: () => boolean},
   *   echo: import('./buddy-echo.js').Echo, log: import('./buddy-log.js').BuddyLog,
   *   getKey: () => string|null, ask: (key: string, turn: import('./mind.js').Turn) => Promise<import('./mind.js').Answer>,
   *   play: (events: object[]) => void, onStart: () => void, onStop?: () => void, preflight?: string, room?: boolean, now?: () => number}} o
   *   play: hand session events to the page, which gives them back through events(); onStart: they said ready; onStop: the talk after the workout is over;
   *   count, pace, teach, swap: what a word may do to the page (main.js hooks); counting: the figure counts the reps, so it stays quiet as a set starts;
   *   guide: the guidelines a lift is still taught (teach.js), in place of its usual cues, or null; fresh: is this lift still taught
   *   lastTime: the same set last time, or null (last-time.js)
   *   handsUp: a set just over left the weights up over them (put-down.js); tellHurt: that a word stops a set when it hurts, '' when they know
   *   technique: { asks, answer }: a question about how a lift is done, answered from the app's own notes (ask-lift.js), or null; turned: is the 3D lifter turned from his own side now (look-round.js)
   *   limits: what is a lot for them today (limits-live.js); hurt: the question before the first lift, while it is open (hurt-ask.js)
   *   preflight: one thing to do before the first lift, said first; room: others may be heard too, so each line is weighed (room.js)
   */
  constructor({ session, name, kit, voice, echo, log, getKey, ask, play, onStart, onStop = () => {}, preflight = '', limits = null, hurt = null, room = false, now = () => Date.now(), count = () => false, pace = () => false, teach = () => false, swap = () => null, leave = () => false, counting = () => false, guide = () => null, fresh = () => false, lastTime = () => null, handsUp = () => false, tellHurt = () => '', technique = null, turned = () => false, check = null }) {
    Object.assign(this, { session, name, kit, voice, echo, log, getKey, ask, play, onStart, onStop, preflight, room, now, count, pace, teach, swap, leave, counting, guide, fresh, lastTime, handsUp, tellHurt, technique, turned, check });
    this.hurtLine = ''; // said once, in front of the first lift
    this.checking = false; // the one question before a first workout is up
    this.limits = limits ?? new Limits({ session, kit, workout: { items: session.steps } });
    this.hurt = hurt;
    this.hearing = null; // { text, at }: words of an answer to a question before the first set, as they come in; for the screen alone
    this.others = []; // other talk heard lately: when, and how many words
    this.wonder = null; // { cmd, text, until }: was that for me?
    this.wonderedAt = null;
    this.toldWords = new Set(); // words the coach has taught out loud
    this.lineAt = null; // the line coming in began then
    this.earAt = -Infinity; // the microphone's own session opened then
    this.missedAt = -Infinity; // "ready" was heard, and not taken for theirs
    this.calledAt = -Infinity; // by name alone: what comes next is for the coach
    this.canHear = false;
    this.ear = ''; // 'off': turned off by a tap, 'lost': blocked or gone, '': neither
    this.wasDeaf = false;
    this.deaf = new Deaf(); // on, and hearing nothing
    this.hint = ''; // the words we last told them to say: just those are an answer, not our echo
    this.turn = null; // what they're saying: { kind: 'talk'|'feedback', texts, at, noted, applied }
    this.wordsAt = -Infinity;
    this.partial = null; // { text, over }: words still coming in
    this.rescued = null; // a partial already acted on, in case its finished line turns up after all
    this.asking = null; // { said, at }: Claude is thinking
    this.kept = null; // a reply that came back while they were talking
    this.queue = []; // lines waiting for a gap
    this.saying = null; // the line being spoken
    this.saidUp = false; // to say ready standing
    this.lapsed = null; // a question about pain that is over, and might still be answered
    this.saidStuck = false; // the way out from under a press
    this.history = [];
    this.aside = []; // said mid-set, still unanswered
    this.raised = session.raised;
    this.seen = new Set(); // lifts already set up
    this.loads = {}; // the last load announced per lift
    this.rest = null;
    this.setAt = 0;
    this.paused = null; // { why: 'unwell'|'pain'|'torn'|'dropped', ex }
    this.confirm = null;
    this.ending = 0; // "End the workout here?" was asked then
    this.tank = null; // "How many more could you have done?" was asked then, and about which sets (buddy-asks.js)
    this.lastSaid = null; // the kind of number they gave last ('reps', 'rir', 'weight', 'used'), for "I mean ten"
    this.wantReps = false; // a number now is how many were done
    this.fewer = false; // they said the set was cut short: a small number can be the count
    this.hurried = false; // because the last set came too soon (rushed)
    this.owed = false; // and the page loaded again before that was answered
    this.lastKept = ''; // the number nobody gave, as it was said (leftAt)
    this.bye = null; // the goodbye, until it is said (goodbye)
    this.askedCount = false; // and it was for a count of reps
    this.inAll = false; // asked a second time, in words with one meaning (twoWays): 'soon', then 'asked'
    this.askedAt = -Infinity; // the coach's own question ended about here (answering)
    this.hush = false;
    this.wantUnit = null; // a number that could be pounds or reps, asked about
    this.calm = false; // something hurt, or they felt unwell: no more push today (drill.js)
    this.mode = 'lift'; // then 'wrap', then 'off'
    this.asked = 0;
    this.last = { heard: '', said: '', saidIsNewer: false };
    this.answer = null; // { text, set }: the coach's last answer, up to be read until the next answer or the next set (view)
    this.lastFeedback = null;
    this.spend = { calls: 0, usd: 0 };
    this.cutShort = false; // the set just done was over long before its reps could be
    this.doubt = null; // the set whose "done" came before its first rep, asked about once
    this.doubtAt = -Infinity;
    this.through = null; // the set the count has gone through: "done" is never too soon there
    this.backIn = null; // the set they said wasn't done after all
    this.beaten = new Set(); // lifts whose better set has been said
    this.told = new Set(); // troubles said aloud once
  }

  /* ---------- the workout, as it happens ---------- */

  /** The workout is on screen; nothing starts until they say ready. */
  intro() {
    const first = this.session.step;
    this.loads[first.ex] = first.weight;
    if (this.hurt?.open) return this.ownWords(this.hurt.line()); // a question, and then quiet: anything after it would talk over the answer
    this.opening();
    this.noKey();
  }

  /** Said once, and never over a question. */
  noKey() {
    if (this.getKey() || this.toldKey || this.checking) return;
    this.toldKey = true;
    this.cue(() => W.NO_KEY_LINE);
  }

  /** What they usually lift, once, before a first workout; else the first lift. */
  opening() {
    const first = this.session.step;
    const before = `${this.preflight} ${this.hurtLine}`.trim();
    this.hurtLine = '';
    if (this.check?.asks) {
      this.checking = true;
      this.reply(`${before} ${W.CHECK_LINE}`.trim());
    } else this.cue(() => `${W.introLine(first, this.kit, before, this.guide(first, true), this.bench())}`, { ahead: true });
  }

  /**
   * New numbers on the dials: once for each, to look that the plates are locked, in the first thing said that is about the lift ahead, or
   * in the answer that changed the weight. Never in a question.
   */
  locksToo(q, text) {
    const s = this.session;
    const about = s.phase === 'rest' ? s.next : s.phase === 'ready' ? s.step : null;
    const which = q.own || q.asks || /\?$/.test(text) || !text ? '' : turned(s.log, about, this.kit);
    if (!which || which === this.toldLock) return text;
    const here = this.toldLock?.split(' ')[0] === String(s.log.length); // this rest has said it, for another weight
    if (!q.ahead && !here && !text.endsWith(W.READY)) return text;
    this.toldLock = which;
    return W.withLock(text, about.weight);
  }

  /**
   * Asked for "ready" before the first lift that goes over them: standing, because the figure is lying down by then. Once a workout, and
   * once more where that was a warm-up: with the first heavy press comes the way out of a rep that won't go up, while the lift is still taught.
   */
  upFirst(text) {
    const s = this.session;
    const about = s.phase === 'rest' ? s.next : s.phase === 'ready' ? s.step : null;
    if (!text.endsWith(W.READY) || !GOES_UNDER.has(about?.ex)) return text;
    const heavy = about.kind === 'work', stuck = heavy && !this.saidStuck && putsDown(about.ex) && this.fresh(about.ex);
    if (this.saidUp === 'heavy' && !stuck || this.saidUp && !heavy) return text;
    this.saidUp = heavy ? 'heavy' : 'light';
    if (stuck) this.saidStuck = true;
    return `${text.slice(0, -W.READY.length)}${stuck ? `${STUCK_SAY} ` : ''}${UP_LINE} ${W.READY}`;
  }

  /** Which number the bench goes on for the set that comes, when that is not how it stands. */
  bench() {
    const { steps, i, phase } = this.session;
    return benchChange(steps, phase === 'rest' ? i + 1 : i)?.say ?? '';
  }

  /** The next line of the question about what hurts: said, and never written down. */
  ownWords(text) {
    this.unask();
    if (text) this.queue.push({ line: () => text, kind: 'reply', own: true, ok: () => Boolean(this.hurt?.open) });
  }

  /** Its question is answered: it isn't asked any further. */
  unask() {
    this.queue = this.queue.filter((q) => !q.own);
    this.hearing = null;
    if (!this.saying?.own || !this.voice.active()) return;
    this.saying = null;
    this.voice.cut();
  }

  /** That question is answered, by voice or by tap: on with the first lift, as the day now has it. @param {boolean} go they also said they are ready */
  hurtDone(go = false) {
    this.unask();
    const first = this.session.step;
    this.loads = { [first.ex]: first.weight };
    if (go && !this.check?.asks) return void this.onStart();
    this.hurtLine = this.canHear ? this.tellHurt() : '';
    this.opening();
    this.noKey();
  }

  /**
   * Back in a workout the page closed on: where it stands, and nothing starts before they say ready.
   * @param {{why: string, ex: string}|null} [paused] it was paused because something hurt: it still is
   * @param {boolean} [calm] something hurt earlier: still no push
   * @param {{gate: boolean, answer?: string}|null} [brief] the page only loaded again: the rest goes on as it was, the coach's last answer still up
   */
  again(paused = null, calm = false, brief = null) {
    this.calm = calm || Boolean(paused);
    const s = this.session;
    this.owed = s.quick; // "did you get them all?": once it hears
    if (s.stillFrom !== null) return this.stillAgain(paused, brief);
    if (s.phase === 'checkin') return this.events([{ type: 'ask-last', step: s.step }]);
    if (s.phase === 'set') {
      this.events([{ type: 'go', step: s.step }]);
      this.queue = [];
      return this.cue(() => `${W.againLine(s.step, this.kit, this.guide(s.step, false))} ${this.sayDone()}`);
    }
    this.events([{ type: 'rest-start', step: s.step, next: s.next, sec: s.restSec, ask: false, move: true }]);
    Object.assign(this.rest, { gate: true, land: 0, due: false }); // gate: the microphone isn't open yet; if it never opens, mic() lets the clock run. Nobody is landing: the line below is the rest's own
    this.queue = [];
    this.paused = paused;
    if (paused) return this.cue(() => W.STILL_LINE);
    for (const r of s.log) this.seen.add(r.ex); // set up already
    if (brief) {
      this.rest.gate = brief.gate;
      if (brief.gate) s.hold(this.now(), HOLD_SEC); // the rest may be as good as over: then its last call comes once more, and the clock stands at it
      if (brief.answer) this.answer = { text: brief.answer, set: null };
      return this.cue(() => (brief.gate ? `Updated. ${W.READY}` : 'Updated. Your rest is still running.'));
    }
    this.cue(() => `${W.restLine({ sec: s.restSec, next: s.next, kit: this.kit, move: true, gate: true, changed: true, bench: this.bench() })} ${W.READY}`, { ahead: true });
  }

  /** The page only loaded again, and the workout stood still before: it still does, and says how to go on. */
  stillAgain(paused, brief) {
    const s = this.session;
    if (s.phase === 'set') this.events([{ type: 'go', step: s.step }]);
    else if (s.phase === 'checkin') this.events([{ type: 'ask-last', step: s.step }]);
    else this.events([{ type: 'rest-start', step: s.step, next: s.next, sec: s.restSec, ask: false, move: true }]);
    for (const r of s.log) this.seen.add(r.ex); // set up already
    if (s.phase === 'rest' && brief) this.rest.gate = brief.gate;
    this.paused = paused;
    this.events([{ type: 'still', step: s.step, asked: s.asked }]);
  }

  /** Session events (session.js), after the page has chimed and buzzed them. @param {object[]} evs */
  events(evs) {
    for (const ev of evs) this.event(ev);
    this.log.sets(this.session.log);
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
      this.ache = null;
      this.helped = false; // begun by tap
      const step = ev.step;
      const r = this.rest;
      const told = r?.headed === this.session.i; // the ten-second call already gave the set
      const now = r?.due && (r.move || r.changed) ? W.nowLine(step, this.kit, r.changed) : ''; // the rest was over before they had landed: what it had to say is this
      this.queue = [];
      if (this.hurried) this.leftAt(); // the last set's question is over with it
      this.rest = null;
      this.setAt = t;
      this.nudged = false;
      this.wantReps = false;
      this.seen.add(step.ex);
      this.log.add('set', { lift: step.name, set: step.set, of: step.of, kind: step.kind, reps: step.reps, weight: step.weight });
      const cue = this.guide(step, false); // null: the lift's own form cue
      const go = this.counting() ? '' : 'Go.'; // the figure's 3, 2, 1 says go
      const follow = this.follows(step) + (goesOn(step) && this.counting() && putsDown(step.ex) && !this.session.log.some((r) => putsDown(r.ex)) ? ` ${DOWN_FIRST}` : '');
      const from = () => (r ? Math.min(r.at + r.land, t + Math.max(0, (this.session.getIn?.(step) ?? 0) * 1000 - SET_LINE_MS)) : 0); // said while the figure gets in, before it moves
      if (ev.type === 'set-start') this.cue(() => `${now} ${W.setLine(step, cue)} ${this.stops(step)}${this.saidDone ? '' : ` ${this.sayDone()}`}${follow}`, { from });
      else this.cue(() => `${told ? W.goLine(step, go, cue) : `${go} ${now} ${W.setLine(step, cue)} ${this.stops(step)}`}${follow}`, { from });
    } else if (ev.type === 'rest-start') {
      this.over();
      this.cutShort = this.wasShort(ev.step);
      const { next, step, sec } = ev;
      const first = this.waits && !this.seen.has(next.ex);
      const dial = this.redial(next); // hands on the dials: nothing starts over that either
      const gate = first || Boolean(dial);
      const changed = this.loads[next.ex] !== next.weight;
      this.loads[next.ex] = next.weight;
      this.rest = { at: t, sec, gate, dial, ex: next.ex, told: '', headed: null, due: true, changed: gate || changed, move: next.ex !== step.ex, land: landMs(step), held: 0, heldAt: t, work: step.kind === 'work', long: sec >= LONG_REST, askAt: step.kind === 'work' && !step.quiet && sec >= LONG_REST / 2 ? t + Math.max(BREATH_MS, landMs(step)) : null }; // silence means it went to plan (ADR 0077)
      this.queue = [];
      const down = this.handsUp(step) ? DOWN_SAY : '';
      if (down) this.rest.up = t + DOWN_MS;
      this.saidDone = true;
      this.fewer = this.inAll = false;
      this.wantReps = Boolean(step.open); // the count of an open last set is the one thing asked for
      const said = W.downLine(step, next, this.kit);
      const { rest } = this;
      const early = step.kind === 'warmup' && next.kind === 'work' && next.ex === step.ex && this.cutShort ? ` ${W.WARM_SHORT}` : '';
      this.cue(() => `${W.landLine({ sec, down, said })}${early}`); // all they can use while they land (land.js)
      this.cue(() => {
        if (!rest.due) return ''; // told already, as an answer
        rest.due = false;
        if (gate || changed) rest.told = loadOf(next);
        if (sec < LONG_REST / 2 && !gate) rest.headed = this.session.i + 1;
        return W.restLine({ sec, from: step, next: this.session.next ?? next, kit: this.kit, move: next.ex !== step.ex, gate: first, dial: Boolean(dial), changed, guide: this.guide(this.session.next ?? next, true), bench: this.bench(), beat: this.overLast(this.session.log.at(-1), step), said });
      }, { ahead: true, from: () => rest.at + rest.land });
      this.rushed();
    } else if (ev.type === 'rest-call') {
      // the clock on the screen says it: the next word is the ten-second call
    } else if (ev.type === 'heads-up') {
      if (this.rest?.due && t < this.rest.at + this.rest.land) return; // still landing: the rest's own line comes when that is over
      const again = this.rest?.headed === this.session.i + 1;
      if (this.rest) Object.assign(this.rest, { headed: this.session.i + 1, due: false });
      this.queue = this.queue.filter((q) => q.kind !== 'cue');
      this.loads[ev.next.ex] = ev.next.weight;
      const known = this.known(ev.next);
      if (!again) this.saidOpen ||= Boolean(ev.next.open);
      if (!again || !this.rest?.gate) this.cue(() => (again ? `${ev.sec} seconds.` : W.headsUpLine({ from: this.session.step, next: known, gate: this.rest?.gate, told: this.rest?.told === loadOf(ev.next) })), { ahead: true });
    } else if (ev.type === 'ask-last') {
      this.over();
      this.cutShort = this.wasShort(ev.step);
      this.rest = { at: t, sec: 0, gate: false, held: 0, heldAt: t, work: true, long: true, last: true, askAt: t + LAST_BREATH_MS };
      this.queue = [];
      this.fewer = this.inAll = false;
      this.wantReps = Boolean(ev.step.open);
      const down = this.handsUp(ev.step) ? `${DOWN_SAY} ` : '';
      if (down) this.rest.up = t + DOWN_MS;
      this.cue(() => `${down}${this.overLast(this.session.log.at(-1), ev.step) || W.LAST_LINE}`);
      this.rushed();
    } else if (ev.type === 'still') {
      this.queue = [];
      this.answer = null;
      if (this.rest && !ev.asked) this.rest.gate = this.waits; // whoever comes back says when
      if (this.turn?.note) return; // it has just said go ahead
      if (ev.hurt) return; // the question is on its way
      if (ev.asked) this.reply(W.PAUSED_LINE);
      else if (!this.paused) this.cue(() => W.STILL_LINE);
    } else if (ev.type === 'on') {
      Object.assign(this, { queue: [], setAt: t, nudged: false });
      this.reply(this.onLine ?? 'Carrying on.', { passing: true });
      this.onLine = null;
    } else if (ev.type === 'back') {
      this.queue = [];
      Object.assign(this, { setAt: t, nudged: false, wantReps: false });
      this.reply(W.againLine(ev.step, this.kit, this.guide(ev.step, false)), { passing: true });
    } else if (ev.type === 'rest-added') this.reply('30 more seconds.', { passing: true });
    else if (ev.type === 'rest-back') { // it had begun too soon: they say when
      const { next, step, sec } = ev;
      this.queue = [];
      this.rest = { at: t, sec, gate: this.waits, dial: null, ex: next.ex, told: '', headed: null, due: false, changed: false, move: next.ex !== step.ex, land: 0, held: 0, heldAt: t, work: step.kind === 'work', long: false, askAt: null };
      this.reply('Back to the rest.', { passing: true });
    } else if (ev.type === 'ready-back') {
      Object.assign(this, { rest: null, queue: [], wantReps: false });
      this.reply('Back to the start.', { passing: true });
    } else if (ev.type === 'put-back') this.reply('Undone.', { passing: true });
    else if (ev.type === 'undone') {
      this.backIn = this.session.i;
      this.rest = null;
      this.queue = [];
      this.setAt = t;
      this.wantReps = false;
      this.reply('Back to the set.', { passing: true });
    } else if (ev.type === 'lift-back') {
      const { ex } = ev.next;
      if (this.rest) Object.assign(this.rest, { gate: this.waits && !this.seen.has(ex), ex, headed: null, due: false });
      this.queue = [];
      this.reply(`${W.liftName(ev.next)} is back.`);
    } else if (ev.type === 'finished') this.wrap();
  }

  /** "Stop with 1 or 2 left" is one fact about the whole workout for someone who chose it: said with the first set, not with every lift. */
  known(step) {
    return (step.open ? this.saidOpen : step.assume && this.saidStop) ? { ...step, known: true } : step;
  }

  /** A lift whose count is spoken, because the screen is out of sight: the first time what the count is for, then only what the quiet before it is for (two readers of three, Dec 25). Where they stood till now, that they get down first. */
  follows(step) {
    if (!this.counting() || !OUT_OF_SIGHT.has(step.ex)) return '';
    const down = GET_DOWN[step.ex], why = !this.saidFollow ? FOLLOW_LINE : down && this.fresh(step.ex) ? `${COUNT_IN_LINE} ${LONGER_LINE}` : COUNT_IN_LINE;
    this.saidFollow = true;
    return ` ${down ? `${down} ` : ''}${why}`;
  }

  stops(step) {
    const line = W.stopLine(this.known(step));
    if (step.open) this.saidOpen = true;
    else if (line && step.assume) this.saidStop = true;
    return line;
  }

  /**
   * What to say of a set that beat the same one last time, once a lift; '' for nothing. Only reps that are known: told, or counted
   * to the end before they said done. Silence, a count that ran on without them and a guessed weight prove nothing.
   */
  overLast(row, step = this.session.step) {
    if (row?.kind !== 'work' || step?.ex !== row.ex || step.guess || this.calm || this.ache != null || this.hush || this.beaten.has(row.ex)) return '';
    const counted = row.by === 'count' && !row.byCount && !row.open && !row.unsure && !this.session.quick && this.session.reached?.(0) >= row.reps * (step.side ? 2 : 1);
    const beat = (row.toldReps || counted) && beats(row, this.lastTime(step));
    if (!beat) return '';
    this.beaten.add(row.ex);
    return W.beatLine(beat, step);
  }

  /** The weight the hands still have to set for a lift done before, or 0: its last set was at another one. */
  redial(next) {
    const did = this.session.log.findLast((r) => r.ex === next?.ex);
    return this.waits && did && next.load !== 'body' && did.weight !== next.weight ? next.weight : 0;
  }

  /** The set came too soon for its reps (session.js, quick): asked about, never refused, and not aloud when nobody can answer. */
  rushed() {
    if (!this.canHear || !this.session.quick) return;
    this.wantReps = true;
    this.hurried = true;
    this.askedAll = false;
    this.ending = 0;
    this.guessed = Boolean(this.session.step.guess && !this.session.step.told); // nobody knows this weight yet: they may well stop short
    this.confirm = () => { this.settled(true); };
    if (this.rest?.askAt) this.rest.askAt = Math.max(this.rest.askAt, this.now() + 2 * BREATH_MS); // after this question's turn, not after the landing as well
    this.askAll();
  }

  /** "Did you get them all?", unless it waits to be said already. */
  askAll() {
    this.quickBy = this.now() + 2 * BREATH_MS;
    if (!this.session.quick || this.queue.some((q) => q.all)) return;
    const open = () => this.session.quick && !this.fewer; // a "no" said over it has answered it
    this.queue.push({ kind: 'ask', all: true, line: () => W.QUICK_LINE, ok: open, open, from: () => this.rest?.up ?? 0 }); // not while they are still on their way up with the weights
  }

  /** Answered, by voice or on the screen, or let go by: a number is what was left in the tank again. */
  settled(yes = false) {
    this.session.sure(yes);
    this.hurried = this.wantReps = false;
    if (!this.ending) this.confirm = null;
  }

  /** The workout isn't ending after all, by a "no" or no answer: a "yes" from here is never about that, and what was asked before it is asked again. */
  goesOn() {
    this.ending = 0;
    this.confirm = this.hurried ? () => { this.settled(true); } : null;
    if (this.hurried) this.askAll();
  }

  /** The last set, while nobody has said how many it was: for the rest after it the line on the screen asks, and a yes, a no or a number still puts it right. */
  openRow() {
    const row = this.session.log.at(-1);
    return this.session.phase === 'rest' && row?.unsure ? row : null;
  }

  /** What a "yes" does once that question has gone from the screen. null: something else is open, or nothing is. */
  lateYes() {
    return this.openRow() && !this.limits.open && !this.paused && !this.fewer && this.wantUnit == null ? () => { this.session.vouch(); this.log.sets(this.session.log); } : null;
  }

  /**
   * Nobody answered "did you get them all?". Under half by the count is no slow finish: that number is kept, and said. After a
   * "no" the plan's number is known to be wrong, so the count's own goes in however far it got; with no count nobody knows. Who
   * told how many were left spoke of a finished set, but at a guessed weight they may have stopped there. Who has said yes today
   * to a set done as fast is quicker than the count: silence is no reason to take reps away. Nor to call them done: the row says "10?" until somebody has said.
   */
  leftAt() {
    const { got, log } = this.session;
    const row = log.at(-1);
    const { fewer } = this;
    this.settled();
    if (!fewer && (this.session.couldBeAll() || (row.rir != null && !this.guessed))) return; // the number stays, and so does its question mark
    if (got === null || row.toldReps || got >= row.reps || (fewer ? !got && !this.counting() : !got || got * 2 >= row.reps)) return;
    Object.assign(row, { reps: Math.max(1, got), byCount: true });
    this.log.sets(log);
    this.lastKept = `I'll put ${row.reps} rep${row.reps === 1 ? '' : 's'} for that set.`; // a bare number could be the weight, or what was left
    this.reply(this.lastKept, { passing: true });
  }

  /** "How many did you get?" has just been asked: the next lift and the clock wait that long for the number, so it isn't said into our own words. */
  owes(t) {
    return this.wantReps && this.askedCount && t - this.askedAt <= ANSWER_MS;
  }

  /** "Ready" with rest still to run, before a lift that waits for them: set up, not rested. Said again, it starts. @returns {boolean} handled */
  setUp() {
    const left = this.session.view(this.now()).toGoSec;
    if (this.session.phase !== 'rest' || !this.rest?.gate || left <= HOLD_SEC) return false;
    this.helped = false;
    Object.assign(this.rest, { gate: false, land: 0 }); // up and about: whatever still waited for them to land can come now
    this.session.times.ready = this.now(); // kept with the set to come, as when "ready" starts it
    this.reply(`${Math.round(left / 5) * 5} seconds left. Say ready again to go now.`, { passing: true });
    return true;
  }

  /**
   * Is there an answer to wait for before a set? A word, or, with the microphone turned off by a tap, "I'm ready" on the screen. Not with one that broke: nobody was
   * told to press. But after "help" or "I'm stuck" always: no set begins over somebody who called for help.
   */
  get waits() {
    return this.canHear || this.ear === 'off' || Boolean(this.helped || this.rest?.tapped);
  }

  /** The microphone broke, or hears nothing: a rest that waited for a word goes on by its clock. Not after "help", and not one they turned the microphone off in. */
  letGo() {
    if (this.rest && !this.helped && !this.rest.tapped) this.rest.gate = false;
  }

  /** Nothing is heard now, so what the coach asks for is pressed. */
  get byTap() {
    return this.ear !== '' || Boolean(this.deaf.why);
  }

  /** The microphone opened or failed (talk-listen.js states), or a tap turned it off: 'off'. @param {string} s */
  mic(s) {
    if (s === 'listening') this.earAt = this.now(); // every session of it, also the next one a moment after the last
    if (this.rest?.gate && (s === 'off' || this.ear === 'off')) this.rest.tapped = true; // it waits for "I'm ready" now, also when the microphone doesn't come back
    this.ear = s === 'listening' ? '' : s === 'off' ? 'off' : ['blocked', 'no-mic', 'unsupported'].includes(s) ? 'lost' : this.ear;
    this.deaf.mic(s, this.now());
    this.canHear = !this.deaf.why && (s === 'listening' || (this.canHear && s === 'offline'));
    if (this.canHear && this.owed) { // asked as the page went, or never
      this.owed = false;
      if (this.rest) this.rushed();
    }
    if (s === 'listening') return;
    if (this.ear === 'lost') {
      this.letGo(); // nobody can say ready to a dead microphone
      if (!this.wasDeaf && this.mode === 'lift') this.cue(() => W.DEAF_LINE);
      this.wasDeaf = true;
    }
  }

  /** A word came in, whoever's: the microphone works. */
  hearsAgain() {
    if (this.deaf.why) this.canHear = true;
    this.deaf.heard();
  }

  /** On, and hearing nothing: said once, and nothing waits for a word any more. */
  listensInVain(t, speaking) {
    if (this.ear === 'off') return; // it doesn't listen: they turned it off
    const was = this.deaf.why;
    const line = this.deaf.tick(t, { speaking, waiting: this.session.phase === 'ready' });
    if (was && !this.deaf.why) this.canHear = true;
    if (!this.deaf.why) return;
    this.canHear = false;
    this.letGo();
    if (line) this.reply(line, { passing: true });
  }

  /** What ends a set, for who can be heard and who can't. */
  sayDone() {
    return this.byTap ? 'Press Done.' : 'Say done.';
  }

  /* ---------- listening ---------- */

  /** Are they talking right now, or so lately that the thought may go on? */
  talking(t = this.now()) {
    return Boolean(this.turn || this.partial) || t - this.wordsAt < TURN_MS;
  }

  /** Words coming in, not finished yet: their voice wins, so the buddy stops. @param {string} text */
  words(text) {
    this.hearsAgain();
    const over = this.voice.active();
    const t = this.now();
    if (this.lineAt === null || t - this.lineSeen > PARTIAL_MS) this.lineAt = t;
    this.lineSeen = t;
    const mine = this.echo.strip(text, { over });
    if (mine && !(this.room && this.ownVoice(text, over, t, this.lineAt))) this.soundAt = t; // their voice, whoever it is meant for: the microphone moves with it (mic-look.js)
    if (this.turn?.note) this.wordsAt = t;
    if (!mine || !isDialogue(mine) || (this.room && this.ownVoice(text, over, t, this.lineAt))) return;
    if ((this.hurt?.open || this.checking) && (this.forMe(mine) || (this.room && !this.busy(t)) || this.answering(mine, this.now()))) this.hearing = { text: afterName(mine) || mine, at: this.now() };
    if (!this.forMe(mine)) {
      this.partial = null; // it began like something for the coach, and went on as something else
      if (this.session.phase === 'set' && alarm(mine, { lifting: true }) === 'unwell') {
        this.heard(text, null, over);
        this.rescued = { text, at: this.now() };
      } // "it got stuck" may go on "when it loaded": that waits for the whole line
      return;
    }
    this.wordsAt = this.now();
    this.partial = { text, over: over || Boolean(this.partial?.over) };
    if (this.session.phase === 'set' && ['stuck', 'unwell'].includes((this.room ? alarm : danger)(mine, { lifting: true }))) {
      this.heard(text, null, over); // no waiting for the end of the sentence
      this.rescued = { text, at: this.now() };
      return;
    }
    if (!over || this.saying?.kind === 'safety' || this.echo.likely(text)) return;
    this.cutOff();
  }

  /** Stops for them. The load still matters once they have finished (on the laptop it is on the screen, big), and so does a question they did not answer: each comes once more. */
  cutOff() {
    const cut = this.saying;
    this.saying = null;
    this.voice.cut();
    if (!cut) return;
    this.log.add('cut', { text: cut.own ? OWN : cut.text });
    if (cut.again) return;
    if (cut.kind === 'cue' && !this.room) this.queue.unshift({ ...cut, again: true });
    if (cut.open) this.queue.push({ ...cut, kind: 'ask', again: true, ok: () => cut.ok() && cut.open() });
    if (this.hurried) this.quickBy = Math.max(this.quickBy, this.now() + 2 * BREATH_MS);
  }

  /**
   * A command that is only a piece of what the coach is saying, out of its own speakers: "go" out of "say go easy".
   * A word it offers whole ("say ready") can be theirs. The cost of being wrong is saying it again; the other way, a set starts to an empty room.
   */
  ownPiece(text, over) {
    const line = normal(this.saying?.text ?? this.last.said ?? '');
    const n = normal(text);
    if (!(over || this.echo.lately(text)) || !` ${line} `.includes(` ${n} `)) return false;
    const word = normal(afterName(text) || text);
    if (!ACTS.includes(parseHeard(word)?.type)) return false;
    return !this.offered(word);
  }

  /** Did its last line teach these very words, whole ("say ready", "say not sure")? */
  offered(word) {
    const line = (this.saying?.text ?? this.last.said ?? '').toLowerCase().replace(/['’]/g, ''); // as normal() writes "that's all"
    return Boolean(word) && new RegExp(`\\bsay “?${word}(”|[.,!?]|$| (to|again|for|when|if|or|first)\\b)|“${word}”`).test(line);
  }

  /**
   * One finished line from the microphone.
   * @param {string} text @param {number} [confidence] @param {boolean} [over] the buddy was speaking during it
   */
  heard(text, confidence, over = false) {
    if (this.mode === 'off') return;
    this.hearsAgain();
    const t = this.now();
    text = wholeEnd(text, (this.lineAt ?? t - 330 * wordsIn(text)) - this.earAt);
    this.partial = null;
    this.hearing = null;
    const { rescued } = this;
    if (rescued && this.session.phase !== 'set' && hitThem(text)) this.helped = true; // acted on at "I dropped it on", before the foot
    let mine = this.unheard(this.echo.strip(text, { over }) || ((over && (this.answers(text) || this.early(text, t))) || (this.limits.open && plainAnswer(text, this.limits.open)) || (this.hint && normal(text) === normal(this.hint)) ? text : ''), t);
    const { phase } = this.session; // before anything it sets off
    const seen = this.lineAt !== null; // it is known when the line began
    const from = this.lineAt ?? t - 330 * wordsIn(text);
    this.lineAt = null;
    const echo = this.room ? this.ownVoice(text, over, t, from, seen) : this.ownPiece(text, over);
    if (this.room && !echo) {
      this.rescued = rescued;
      mine = this.unheard(this.echo.strip(text), t);
    }
    const keep = (act, extra) => this.log.add('heard', { text, mine: mine === text ? null : mine, conf: Number.isFinite(confidence) ? Math.round(confidence * 100) / 100 : null, over, phase, act, ...extra });
    if (echo) {
      this.missed(text, t);
      return keep('echo'); // its own words from the speakers; theirs come before it has said them, or after it
    }
    if (!mine) return keep('echo');
    this.soundAt = t;
    const call = callIn(mine);
    if (call && (this.turn?.kind === 'feedback' || call !== mine)) {
      mine = call;
      if (this.turn?.note) this.dropNote(); else if (this.turn?.kind === 'feedback') this.endTurn(); // what was in it is kept: from here it is a line like any other
    }
    const lifting = phase === 'set' && !this.turn?.note; // with a note open they stand beside the weight, and tell what was a pain about the app
    let hint = null; // what the line says, where the room had to be weighed
    let unsure = false; // only taken for talk: what its answer would change waits for a yes
    let theirs = null; // pain or a stuck weight, and they said it was them
    let named = !this.room && afterName(mine) !== null; // "coach" right before it: then even a number goes (private.js)
    const waits = this.onlyAnswer(mine, t, confidence) ?? this.fineFirst(mine);
    if (waits?.act) return this.room && waits.act !== 'not hurt' ? this.log.add('heard', { act: waits.act }) : keep(waits.act);
    if (waits) {
      keep(waits.risk);
      return this.danger(waits.risk, waits.text ?? mine, { asked: true });
    }
    if (this.room) {
      const said = this.forCoach(mine, t);
      if (!said) {
        this.passed = { at: t, busy: this.busy(t) }; // the screen says so (mic-look.js), or they talk to nobody and never know
        return this.log.add('heard', { act: 'not for the coach' }); // someone else's talk: not even kept
      }
      if (said.act === 'name') return keep('name');
      if (said.act === 'let go') this.passed = { at: t, busy: this.busy(t) };
      if (said.act) return this.log.add('heard', { act: said.act }); // asked whose it was: the words are kept only once they say it was theirs
      ({ text: mine, cmd: hint, risk: theirs = null, unsure = false, named = false } = said);
      if (hint?.type === 'answer') {
        keep('answer');
        return this.deliver(mine, hint.answer, hint.notes);
      }
    }
    if (!this.room && this.mode !== 'wrap' && !this.hurt?.open && !this.paused) { // on the phone every line is theirs: words that only may be pain are asked about just the same
      const settled = this.wonder?.cmd?.risk || this.aches() || this.lapsed ? this.settledBy(mine, t) : null;
      if (settled && this.hit && (settled === 'no' || settled.risk)) this.helped = this.hit = false; // nothing hurt; or it did, and then it is paused for that
      if (settled === 'no') return keep('not hurt');
      if (settled?.act) return keep(settled.act);
      theirs = settled?.risk ?? null;
      const maybe = theirs || danger(mine, { lifting, alone: true }) ? null : lifting ? this.mayBeHurt(mine, { alone: true }) : mayBeDanger(mine, { lifting, alone: true });
      if (maybe) return keep(this.askIfHurt(maybe, mine, t, true).act);
    }
    const risk = theirs ?? danger(mine, { lifting, alone: !this.room });
    if (this.hurt?.open && risk !== 'unwell' && this.hurt.mine?.(mine) !== false) { // before the first lift: about to say what hurts, not hurt just now
      this.log.add('heard', { text: OWN, phase, act: 'asked' });
      this.wordsAt = -Infinity;
      if (over) this.voice.cut();
      this.ownWords(this.hurt.hear(mine));
      return;
    }
    // telling us about the app, on their feet: "it's a pain" is a figure of speech there, feeling faint never is
    if (risk && (risk === 'unwell' || lifting || this.turn?.kind !== 'feedback' || torn(mine))) {
      keep(risk);
      return this.danger(risk, mine, { asked: Boolean(theirs) });
    }
    if (this.turn?.note) {
      this.last = { ...this.last, heard: mine, heardAt: t, saidIsNewer: false };
      return keep(this.inNote(mine));
    }
    if (!isDialogue(mine, confidence) && !STOP.test(normal(mine)) && !(/^\d$/.test(normal(mine)) && !(confidence > 0 && confidence < MIN_CONFIDENCE))) return keep('noise'); // "2" is how Chrome may write "two"
    this.wordsAt = t;
    this.last = { ...this.last, heard: mine, heardAt: t, saidIsNewer: false };
    const still = this.session.stillFrom !== null;
    const at = this.moment();
    if (this.paused && (!this.room || hint || this.aboutPain(mine)) && this.pausedAnswer(mine, hint?.type)) {
      if (still) this.session.carryOn(t); // its own answer has just been given
      return keep('answer');
    }
    if (still && this.backAgain(mine, hint?.type)) return keep('resume');
    if (!still) this.session.alive(t);
    const answer = this.limits.open && this.turn?.kind !== 'feedback' && (!this.room || !hint || ['yes', 'no', 'weight', 'number', 'unclear', 'heavier', 'lighter', 'log', 'back', 'undo'].includes(hint.type)) ? limitAnswer(mine, this.limits.open) : null;
    if (answer) {
      this.wordsAt = -Infinity;
      if (over) this.voice.cut();
      this.reply(this.limits.take(answer));
      return keep(`limit ${answer}`);
    }

    if (this.turn?.kind === 'feedback') {
      keep('feedback');
      this.turn.texts.push(mine);
      this.keepSaid();
      if (isFeedbackEnd(mine)) this.endTurn();
      return;
    }
    if (this.rest) this.rest.talked = true;
    if (this.mode === 'wrap' && this.wrapAnswer(mine)) return keep('end');
    if (this.mode === 'lift' && isNote(mine) && !this.turn) {
      keep('note');
      return this.startNote(mine);
    }
    if (isFeedback(mine) || this.mode === 'wrap' || (this.toldWhy(t) && !hint && !parseHeard(mine))) {
      const by = saysSo(mine) ? 'feedback' : isFeedback(mine) || this.mode === 'wrap' ? 'unsure' : 'why'; // "the feedback on the merger" and what is said after a workout may be to anybody
      this.askedWhy = null;
      keep('feedback');
      if (this.askWhy(mine, t)) return;
      return this.startFeedback(mine, false, by);
    }
    const left = this.tankOf().length === 1 ? moreLeft(mine) : null; // 0 to 4 are commands by themselves
    if (left && left.n > 4 && (left.named || !this.tank.quiet)) {
      this.wordsAt = -Infinity;
      tried(this.session, () => this.hadMore(left.n));
      return keep('left');
    }
    if (phase === 'ready' && this.checked(mine)) return keep('check');
    let cmd = hint ?? (this.room ? null : parseHeard(mine) ?? wholeLine(mine, at));
    if (!this.room && cmd && !parseHeard(mine) && this.tooSoon(cmd, mine, t)) cmd = null;
    if (this.turn && cmd) {
      if (['ready', 'skip', 'done'].includes(cmd.type)) this.endTurn(); // "that was heavy ... okay, ready": both count
      else cmd = null;
    }
    if (cmd && this.command(cmd, mine)) {
      this.wordsAt = -Infinity; // handled: no pause to wait out
      if (over) this.cutOff();
      return keep(cmd.type);
    }
    if (this.lastFeedback && !(this.room && this.busy(t)) && t - this.lastFeedback.at < FEEDBACK_MORE_MS * (this.lastFeedback.bare ? 2 : 1) && !cmd) {
      keep('feedback');
      return this.startFeedback(mine, true);
    }
    if (this.askWhy(mine, t)) return keep('feedback');
    if (!named && isPrivate(mine)) { // nor kept: the record leaves with a tap
      if (!this.room) this.reply(PRIVATE_LINE);
      return this.log.add('heard', { act: 'private' });
    }
    const told = this.session.phase !== 'set' && !this.turn && this.technique?.asks(mine) ? this.technique.answer(mine) ?? (this.getKey() ? null : NO_NOTE) : null; // the rest is when he asks
    if (told) {
      this.wordsAt = -Infinity;
      if (over) this.cutOff();
      keep('technique', { note: told === NO_NOTE ? 'none' : 'found' });
      return this.reply(told);
    }
    if (this.session.phase === 'set' && !this.turn && wordsIn(mine) < TALK_WORDS && !DIRECT.test(normal(mine))) {
      this.aside = [...this.aside, mine].slice(-6);
      if (aboutApp(mine) || aboutScreen(mine)) this.log.feedback(mine, { where: this.where() }); // said to it without "note" or "feedback": kept as one
      return keep('aside');
    }
    keep('talk');
    this.add(mine, unsure, named);
  }

  /** Is this line for the coach, going by what has come in of it? Always, where nobody else is heard. */
  forMe(text, t = this.now()) {
    return !this.room || t - this.calledAt < NAME_MS || afterName(text) !== null || (this.wondering() && yesNo(text) !== null) || this.whoFor(text, t).to === 'coach';
  }

  /** Only an answer, just after the coach's own question: "two", "about three left", "yes". On a call it would come with more around it. */
  answering(text, t) {
    if (this.check?.asks && this.session.phase === 'ready' && !this.hurt?.open && usualIn(text)) return true; // nobody says a lift and its pounds by accident; one more may follow after a breath
    if (this.checking && !this.hurt?.open && (liftOnly(text) || askedBack(text))) return true;
    if (this.tankOf().length === 1) { const left = moreLeft(text); if (left && (left.named || (left.n > 4 && !this.tank.quiet))) return true; }
    if (this.checking && !this.hurt?.open && (startsLight(text) || (this.usual && thatsAll(text)) || usualNumber(text) || parseHeard(text)?.type === 'same')) return true; // the question names no lift, and people leave it out
    if (normal(text).split(' ').length > 4) return false;
    if (this.hurt?.open) return this.hurt.plain?.(text) ?? plainHurt(text); // alone on the screen, however long they think
    if (this.ending && t - this.ending < ENDING_MS && ['yes', 'no'].includes(parseHeard(text)?.type)) return true;
    if (this.openRow() && !(this.room && this.busy(t)) && (this.room ? yesNo(text) : parseHeard(text)?.type) === 'yes') return true; // "Last set 10? reps" asks on the screen all rest long
    if (this.doubt === this.session.i && t - this.doubtAt < 2 * ANSWER_MS && this.session.phase === 'set' && parseHeard(text)?.type === 'done') return true; // "Tell me again"
    if (t - this.askedAt > ANSWER_MS) return false;
    if (this.limits.open && ((plainAnswer(text, this.limits.open) && !(this.room && /^(is|it|thats|you|we|he|she|they)\b/.test(normal(text)))) || (limitAnswer(text, this.limits.open) === 'no' && (!this.room || yesNo(text) === 'no')))) return true;
    const cmd = this.room ? this.readsAs(text) : parseHeard(text); // whole lines only, where others talk
    if (this.wantReps && !this.askedCount && !this.fewer) return ['yes', 'no'].includes(cmd?.type) || Boolean(cmd?.fix && cmd.n != null); // a stray number may say how hard it was, never how many: that takes a "no" first, or with it
    return cmd?.type === 'number' || (cmd?.type === 'log' && (cmd.rir != null || this.wantReps));
  }

  /** Is a set on that they can have finished? One they went back to may be nearly over. */
  setCanEnd(t = this.now()) {
    return this.session.phase === 'set' && (this.backIn === this.session.i || this.through === this.session.i || t - (this.session.setAt ?? this.setAt) > TOO_SOON_MS);
  }

  /** Not even two thirds of the time those reps take: "one" to "how many did you get" is then one rep, not one left. */
  wasShort(step) {
    const { setAt, clocked, getIn } = this.session;
    return Boolean(clocked && setAt) && this.now() - setAt < getIn(step) * 1000 + (setMs(step) * 2) / 3;
  }

  /** No time yet for one rep by the count: whoever started ahead of it says so once more (chaos seed 20068, "done" over our own "Go"). */
  hardlyBegun(t = this.now()) {
    const { phase, i, step, setAt } = this.session;
    if (phase !== 'set' || [this.doubt, this.backIn, this.through].includes(i) || !this.counting()) return false;
    const { rep, getIn } = paceOf(step);
    return t - (setAt ?? this.setAt) < (getIn + rep) * 1000;
  }

  /** "Ready", said over its own "say ready": it may have been either, so nothing starts, and the screen says to say it once more. */
  missed(text, t) {
    if (parseHeard(afterName(text) ?? text)?.type === 'ready') this.missedAt = t;
  }

  /** Our own "say ready" and their "ready" look the same; on its own, while a command is due, it is theirs. */
  answers(text) {
    const type = parseHeard(text)?.type;
    return ['ready', 'skip', 'more', 'resume'].includes(type) || (type === 'done' && this.setCanEnd());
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
  add(text, unsure = false, named = false) {
    this.turn ??= { kind: 'talk', texts: [], notes: [], unsure };
    if (!named) this.turn.loose = [...(this.turn.loose ?? []), text]; // said without its name
    this.turn.unsure &&= unsure;
    this.turn.texts.push(text);
    this.wordsAt = this.now();
  }

  startFeedback(text, more = false, by = 'unsure') {
    const old = more ? this.lastFeedback : null;
    this.voice.cut();
    this.saying = null;
    this.queue = this.queue.filter((q) => q.kind === 'cue');
    this.turn = { kind: 'feedback', texts: [...(this.turn?.texts ?? []), text], notes: [], id: old?.id, before: old?.text, where: old?.where ?? this.where(), by };
    this.lastFeedback = null;
    this.wordsAt = this.now();
    this.keepSaid();
  }

  /** What they have said of it so far, written down: a page that loads again before "Got it" loses none of it. */
  keepSaid() {
    const { turn } = this;
    turn.id = this.log.feedback([turn.before, ...turn.texts].filter(Boolean).join(' '), { where: turn.where, id: turn.id ?? null, by: turn.by });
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
    let { texts } = turn;
    let said = texts.join(' ');
    if (turn.kind === 'feedback') {
      const text = [turn.before, said].filter(Boolean).join(' ');
      const id = this.log.feedback(text, { where: turn.where, id: turn.id ?? null, by: turn.by });
      const bare = wordsIn(text) <= 2; // only the word itself: they're about to say it
      this.lastFeedback = { id, text, where: turn.where, at: this.now(), bare };
      this.remember(said, 'Got it.');
      if (this.rest) this.rest.askAt = null;
      return void this.reply(turn.before ? 'Added.' : bare ? 'Go ahead.' : 'Got it.');
    }
    if (turn.loose && isPrivate(turn.loose.join(' '))) { // a number said in two breaths
      this.log.add('heard', { act: 'private' });
      texts = texts.filter((x) => !turn.loose.includes(x));
      said = texts.join(' ');
      if (!said) return;
    }
    if (this.kept?.said === said) return void this.deliver(said, this.kept.reply, turn.notes);
    this.talk(said, turn.notes, turn.unsure, { ...turn, texts });
  }

  /** Answer talk: Claude when there is a key, a few words when there isn't. */
  talk(said, notes = [], unsure = false, parts = {}) {
    this.kept = null;
    if (this.rest) this.rest.askAt = null;
    const key = this.getKey();
    if (key && !this.hush && this.spend.calls < MAX_CALLS) return void this.claude(key, said, notes, unsure, parts);
    if (key && !this.hush) this.once('ceiling', "That's my limit on chat for today. I'll still run the sets.");
    else if (!notes.length && !this.hush) this.reply(this.unchanged(said) ?? 'Got it.');
  }

  async claude(key, said, notes, unsure = false, { texts = [said], loose = [] } = {}) {
    const token = {};
    this.token = token;
    this.asking = { said, at: this.now() };
    this.spend.calls += 1;
    const row = this.lastWork();
    const aside = this.aside.filter((x) => !isPrivate(x));
    const now = situation({ name: this.name, view: this.session.view(this.now()), log: this.session.log, kit: this.kit, weight: weightLine(this.session, row, this.kit, this.raised), state: this.stateLine(), aside, notes });
    this.log.add('ask', { text: said, notes: notes.join('; ') });
    const from = this.now();
    const lifting = this.session.phase === 'set';
    const r = await this.ask(key, { said, situation: now, history: this.history }).catch(() => ({ error: 'offline' }));
    this.spend.usd += costUsd(r.usage);
    this.log.add('reply', { ms: this.now() - from, by: r.by, parts: r.parts, text: r.text, error: r.error, status: r.status, tokensIn: r.usage?.input_tokens, tokensOut: r.usage?.output_tokens });
    if (this.token !== token || this.mode === 'off') return;
    this.asking = null;
    if (this.mode === 'wrap') return;
    const reply = r.text ? readBuddy(r.text) : null;
    const error = reply ? null : r.error ?? 'busy';
    const { why } = r;
    if (this.talking() && this.turn?.kind !== 'feedback') {
      // they went on: hold this reply, and answer the whole thought once
      this.kept = { said, reply: { reply, error, why, unsure } };
      this.turn = { loose: [...loose, ...(this.turn?.loose ?? [])], unsure: unsure && (this.turn?.unsure ?? true), kind: 'talk', texts: [...texts, ...(this.turn?.texts ?? [])], notes: [...notes, ...(this.turn?.notes ?? [])] };
      return;
    }
    this.deliver(said, { reply, error, why, unsure }, notes, !lifting && this.session.phase === 'set');
  }

  /** Do what the answer's fields may do, then say its words. late: the next set has started, so say nothing. */
  deliver(said, { reply, error, why, unsure = false }, notes = [], late = false) {
    this.kept = null;
    if (this.room && this.hold(said, { reply, error, why, unsure }, notes)) return;
    if (!reply) {
      if (wordsIn(said) >= TALK_WORDS) this.log.feedback(said, { where: this.where() }); // it might have been: keep it where it will be read
      if (why && this.told.has(error)) return void this.reply(why); // asked again: silence would look like a coach that didn't hear
      if (why || error === 'key' || error === 'limit' || error === 'cap') return void this.once(error, `${why ?? WHY[error]} I'll keep running the sets.`);
      return void (late || this.reply(notes.length ? 'Got it.' : 'No signal. I kept what you said.'));
    }
    this.aside = [];
    const closing = reply.act === 'done' && this.setCanEnd() && (!this.room || this.setIsDue(this.now(), HALF));
    const now = reply.sets.filter((s) => closing && s.n > this.session.log.length); // the numbers of the set this ends: there is no row for them yet
    for (const s of reply.sets) this.session.fix(s.n - 1, { reps: s.reps, rir: s.left === null ? null : Math.min(4, s.left) });
    const limit = reply.sets.some((s) => s.left !== null) ? this.limits.follow(this.lastWork()) : null;
    if (reply.sets.length) this.log.sets(this.session.log);
    let words = reply.say;
    if (reply.feedback) this.log.feedback(said, { where: this.where(), by: 'coach' });
    if (limit) words = limit;
    else if (reply.weight !== 'same') words = this.changeWeight(reply.weight, words) ?? words;
    if (reply.act === 'more') this.session.addRest(30, this.now());
    if (reply.act === 'skip') this.skipLift(this.paused?.ex ?? this.session.next?.ex);
    if (reply.act === 'resume' && this.paused && !['unwell', 'torn'].includes(this.paused.why)) this.paused = null;
    if (closing) this.play(this.session.done(this.now()));
    if (now.length) {
      this.session.fix(this.session.log.length - 1, { reps: now[0].reps, rir: now[0].left === null ? null : Math.min(4, now[0].left) });
      this.log.sets(this.session.log);
    }
    this.remember(said, words);
    if (words && !late) this.reply(words);
  }

  /** What goes along with the next question. A line with a number or a code in it goes once at most, with "coach" before it. */
  remember(said, reply) {
    if (isPrivate(said)) return;
    this.history = [...this.history, { said, reply }].slice(-KEEP);
  }

  /* ---------- speaking ---------- */

  /** A line of the walk-through: waits for a gap, and is dropped once its moment has passed. from: not before then (land.js). @param {() => string} line @param {{ahead?: boolean, from?: () => number}} [o] */
  cue(line, o = {}) {
    const at = `${this.session.i}${this.session.phase}`;
    this.queue.push({ ...o, line, kind: 'cue', ok: () => at === `${this.session.i}${this.session.phase}` });
  }

  /** An answer: the newest wins. @param {string} text @param {{passing?: boolean, asks?: boolean}} [o] passing: the coach's own word, not an answer, so it doesn't stay up; whose: it only asks whose words those were, and the rest's clock runs on; asks: a bare answer to it counts (answering) */
  reply(text, { passing = false, asks = false, whose = false } = {}) {
    this.queue = [{ line: () => text, kind: 'reply', passing, asks, whose, ok: () => true, ...(asks && { open: () => this.wantReps }) }, ...this.queue.filter((q) => q.kind !== 'reply' && !(q.again && (this.limits.open || text.endsWith('?'))))]; // before a call they talked over, and nothing comes between a question and its answer
  }

  /** One thing the page has to say (behind, and the ways out): after what is being said, and once they have landed; it stays up like an answer. */
  tell(text) {
    this.queue.push({ kind: 'reply', from: () => (this.rest ? this.rest.at + this.rest.land : 0), line: () => text, ok: () => this.session.phase === 'rest' });
  }

  /** The last answer once more, by tap or by voice: they didn't catch it. @returns {boolean} false: nothing to say again */
  repeat() {
    if (this.answer) this.reply(this.answer.text);
    return Boolean(this.answer);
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

  /** The count, out loud on a lift where the screen is out of sight (out-of-sight.js): one word, now or not at all. Never over anyone, and it isn't an answer or a line to repeat. */
  beat(text) {
    const t = this.now();
    if (this.mode === 'off' || this.hush || this.paused || this.turn || this.asking || this.voice.active() || this.queue.length || this.talking(t) || this.session.phase !== 'set') return;
    this.echo.said(text);
    this.log.add('spoke', { kind: 'count', text });
    this.voice.say(text);
  }

  /** A side or the whole set is counted through: what to do with the weights now (out-of-sight.js sayAfter), once the number has been said. */
  after(lines) {
    if (this.mode === 'off' || this.hush || this.paused) return;
    const { i } = this.session;
    if (!this.session.step.side) this.through = i; // one arm counted through is only half
    for (const text of lines) this.queue.push({ kind: 'reply', passing: true, line: () => text, ok: () => this.session.phase === 'set' && this.session.i === i });
  }

  /** The count is through and nobody has said done. */
  countedOut() {
    if (this.nudged || this.session.stillFrom !== null || this.now() - this.wordsAt < 5000) return;
    this.nudged = true;
    this.through = this.session.i;
    this.reply(`That's ${this.session.step.reps}. ${this.saidDone && !this.deaf.why ? 'Through?' : this.sayDone()}`, { passing: true }); // once they know the word it isn't in ours: theirs, said over it, would pass for the echo
  }

  speak(item, urgent = false) {
    if (this.byTap) item = { ...item, text: item.text.replace(/\bSay ready\b/g, 'Press ready') }; // before the room's own words: "Tell me when you're set" is for one it hears
    if (this.room) item = { ...item, text: roomLine(item.text, this.toldWords) };
    this.saying = { ...item, at: this.now() };
    if (item.kind === 'ask' || item.asks) this.askedFrom = this.now();
    if (item.kind === 'reply' && !item.passing) this.repliedAt = this.now() + speechMs(item.text);
    this.last = { ...this.last, said: item.text, saidIsNewer: true };
    if (!item.own && ((item.kind === 'reply' && !item.passing) || item.kind === 'safety')) this.answer = { text: item.text, asked: this.last.heardAt > (this.answer?.at ?? 0) ? this.last.heard : '', at: this.now(), set: this.session.phase === 'set' ? this.session.i : null };
    this.echo.said(item.text);
    this.log.add('spoke', { kind: item.kind, text: item.own ? OWN : item.text });
    this.voice.say(item.text, urgent);
  }

  /** Ask how it went, or open an easy subject, when it's time. */
  start(t) {
    const r = this.rest;
    if (this.wonder) return; // one question at a time: a yes to "Was that for me?" is for that one
    if (this.whyDue && this.asksWhy(t)) return;
    if (!r || this.hush || this.paused || this.ending || this.hurt?.open || this.session.stillFrom !== null || !this.canHear || this.queue.length || this.asking || this.talking(t)) return;
    if (this.hurried && !this.owes(t) && t >= this.quickBy && t - this.wordsAt > 3000) { // no answer: what is kept is said, and no second question about that set comes on top of it
      this.leftAt();
      r.askAt = null; // how many it was comes before how hard it was, and nobody answered that
      return;
    }
    if (r.askAt !== null && t >= r.askAt && t - this.wordsAt > 3000) {
      r.askAt = null;
      const two = this.session.log.at(-1)?.kind === 'work' && this.session.step.pair === 'B' && this.session.log.at(-2)?.rir == null && this.session.log.at(-2)?.kind === 'work';
      if (this.session.pending === null && !two) return; // already told us
      const { step } = this.session;
      if (finds(step) || step.open) { // the count is what settles a guessed weight today, and an open set's next weight
        const row = this.session.log.at(-1);
        if (row?.toldReps) return; // the count on the screen stands only if this goes unanswered: it can't see when they stopped
        this.wantReps = true;
        this.queue.push({ kind: 'ask', asks: true, line: () => W.FIND_LINE, ok: () => this.session.phase !== 'set', open: () => this.wantReps });
        return;
      }
      if (step.quiet) return; // light on purpose: how much was left says nothing
      if (!checksGuess(step) && !two && (step.set !== 1 || (this.room && this.busy(t)))) return void (this.tank = { at: t, rows: [this.session.log.length - 1], quiet: true }); // out loud once a lift, on the screen after every set (Eric, Dec 27: he had five or ten more in him, and nothing asked)
      const text = W.howLine(this.asked, two);
      this.asked += 1;
      const last = this.session.log.length - 1;
      const tank = two ? [last - 1, last] : [last];
      this.queue.push({ kind: 'ask', tank, line: () => text, ok: () => this.session.phase !== 'set', open: () => !two && this.session.pending !== null });
      this.remember('', text);
    }
  }

  /** Every quarter second. */
  tick() {
    if (this.mode === 'off') return;
    const t = this.now();
    const speaking = this.voice.active();
    if (!speaking) this.saying = null;
    if (this.room) this.listenAround(t, speaking);
    else if (this.wonder?.cmd?.risk) this.wonderEnds(t, speaking);
    if (this.mode === 'lift') this.listensInVain(t, speaking);
    if (this.partial && t - this.wordsAt >= PARTIAL_MS) {
      const { text, over } = this.partial;
      this.heard(text, null, over);
      this.rescued = { text, at: t };
    }
    if (this.turn?.note) this.quietNote(t);
    else if (this.turn && !this.partial && t - this.wordsAt >= (this.turn.kind !== 'feedback' ? TURN_MS : !this.turn.before && wordsIn(this.turn.texts.join(' ')) <= 2 ? 2 * TURN_MS : FEEDBACK_MS)) this.endTurn();
    if (this.session.phase === 'set' && this.answer && this.answer.set !== this.session.i) this.answer = null; // the next set began
    if (this.answer && this.answer.set !== null && this.session.phase !== 'set' && !this.limits.open) this.answer = null; // said during a set, and that set is over
    if (speaking && (this.saying?.kind === 'ask' || this.saying?.asks || this.saying?.own || (this.saying?.kind === 'reply' && this.limits.open))) this.askedAt = t;
    if (speaking && this.saying) this.askedCount = Boolean(this.saying.asks);
    if (speaking && this.inAll && this.saying?.text === W.IN_ALL_LINE) this.inAll = 'asked';
    if (this.ending && t - this.ending >= ENDING_MS) this.goesOn();
    this.start(t);
    if (this.checking && this.usual) this.noMore(t);
    if (!this.session.asked) this.keepClock(t, speaking);
    if (this.session.phase === 'set' && !this.nudged && this.session.stillFrom === null && t - (this.session.setAt ?? this.setAt) > Math.min(LONG_SET_MS, Math.max(SHORT_NUDGE_MS, 2 * setMs(this.session.step))) && t - this.wordsAt > 10000) {
      this.nudged = true;
      this.reply(`Still going? ${this.sayDone()}`, { passing: true });
    }
    if (!speaking && !this.talking(t)) {
      this.queue = this.queue.filter((q) => q.ok());
      const [q] = this.queue.splice(this.queue.findIndex((x) => !(x.from?.() > t) && !((this.owes(t) || (this.ending && t - this.ending < ANSWER_MS)) && x.kind === 'cue')) >>> 0, 1); // from: not before then
      if (q?.all) this.askedAll = true; // on the screen from when it is heard: the way the weights come down has it until then
      if (q?.all) { // asked later, so the time to answer it runs from now, and the next question waits for it
        this.quickBy = Math.max(this.quickBy, t + 2 * BREATH_MS);
        if (this.rest?.askAt) this.rest.askAt = Math.max(this.rest.askAt, this.quickBy);
      }
      if (q?.tank) this.tank = { at: t, rows: q.tank }; // on the screen from when it is heard
      const text = q && this.upFirst(this.locksToo(q, q.line())).replace(/\s+/g, ' ').trim();
      if (text) return this.speak({ ...q, text });
    }
    if (this.idle(t) && !this.session.asked) this.close(t);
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
    const { next } = this.session;
    const dial = this.redial(next);
    if (dial !== r.dial) { // a weight picked, or put back, since the rest began
      r.dial = dial;
      r.gate = Boolean(dial) || (this.waits && !this.seen.has(next.ex));
    }
    if (this.helped) r.gate = true; // they called for help: the next set waits for them, also one of the same lift at the same weight
    const theirs = this.room && (this.busy(t) || this.wonder) ? Boolean(this.turn) : this.talking(t); // with others talking, words coming in hold nothing until they are known to be the lifter's
    const busy = theirs || this.asking || this.owes(t) || (speaking && this.saying?.kind !== 'cue' && !this.saying?.whose) || this.queue.some((q) => q.kind !== 'cue' && !q.whose); // "Was that for me?" is no talk with them: likely it was somebody else
    const waiting = r.gate; // for as long as it takes: a set that starts to an empty room is a wrong set
    const low = this.session.view(t).toGoSec <= HOLD_SEC;
    if (low && (busy || waiting)) r.held += t - r.heldAt;
    r.heldAt = t;
    r.waiting = Boolean(this.paused || (low && (waiting || busy)));
    if (this.paused) return this.session.hold(t, HOLD_SEC);
    if (speaking) this.session.hold(t, 4); // our own call finishes before the last three seconds
    if (waiting) {
      // the ten-second call comes once, then the clock stands until they say ready; a rest too short for that call stands from the start
      this.session.hold(t, r.headed === this.session.i + 1 || r.sec <= PAIR_MOVE || !this.session.callsAhead ? HOLD_SEC - 3 : 0);
      if (!r.nudged && r.held > GATE_NUDGE_MS && !busy) {
        r.nudged = true;
        this.reply(W.READY, { passing: true });
      }
      return;
    }
    if (busy && (r.held < HOLD_MAX_MS || this.turn?.kind === 'feedback')) this.session.hold(t, HOLD_SEC);
  }

  /* ---------- the end ---------- */

  /** After the last word about the last set, finish; after the workout, one more chance to say what should change. */
  close(t) {
    if (this.mode === 'wrap') {
      if (this.bye && (this.how?.rated?.() || t - this.wrapAt > WRAP_MS)) return this.reply(this.goodbye()); // answered by tap, or not at all
      if (t - this.wrapAt > WRAP_MS) this.stop();
      return;
    }
    const r = this.rest;
    if (this.session.phase !== 'checkin' || !r?.last || this.paused || this.hurt?.open) return;
    r.quietAt ??= t;
    if (t - r.quietAt > (r.talked || this.session.pending === null ? 5000 : this.session.step.assume || this.session.step.quiet ? 8000 : 15000)) this.play(this.session.finish(t));
  }

  wrap() {
    this.mode = 'wrap';
    this.ending = 0;
    this.confirm = null;
    this.queue = [];
    this.turn = this.turn?.kind === 'feedback' ? this.turn : null;
    this.asking = null;
    this.token = null;
    this.wrapAt = this.now();
  }

  /** The workout is ending, by voice or by tap: a question about its last set gets no answer any more. Before anything is saved; the wrap-up says it. */
  closing() {
    this.lastKept = '';
    if (this.hurried) this.leftAt();
  }

  /**
   * The summary is on screen. How hard it was is asked first and the goodbye is the last thing they hear: a question after it takes it back (Dec 26).
   * @param {string} line what has to be said before anything else @param {{rate: (n: number) => {kept: boolean}, rated: () => boolean, open?: () => object|null, fix?: (i: number, reps: number) => boolean, not?: (on: boolean) => Promise<boolean>}|null} [how] where "how hard was it" and the reps of a set nobody answered for go (finish/page.js); null: it isn't asked
   * @param {(() => string)|null} [bye] the goodbye, worked out as it is said: a workout that isn't counted changes what comes next
   */
  finished(line, how = null, bye = null) {
    this.how = how;
    this.bye = how && this.canHear ? bye : null;
    const all = [this.lastKept, line, this.bye ? '' : bye?.()].filter(Boolean).join(' ');
    if (this.lastKept) this.queue = this.queue.filter((q) => q.kind !== 'reply' || q.line() !== this.lastKept); // it is in the wrap-up: not twice
    this.lastKept = '';
    this.queue.push({ kind: 'reply', line: () => (this.canHear ? `${all} ${how ? ASK_LINE : W.WRAP_LINE}`.trim() : all), ok: () => true });
  }

  /** The goodbye, once; after that only its first words. */
  goodbye() {
    const { bye } = this;
    this.bye = null;
    return bye?.() || W.GOOD_WORK;
  }

  /** After the workout: how hard it was, then "nope" ends it. @returns {boolean} handled */
  wrapAnswer(text) {
    const not = this.how?.not ? notCountedIn(text) : null;
    if (not !== null) { // nobody asks for it
      this.how.not(not).then((ok) => this.reply(`${!ok ? WORDS.fault : not ? WORDS.kept : WORDS.back} ${ok && not && this.bye ? this.goodbye() : W.WRAP_LINE}`)); // how hard it was isn't asked of one that doesn't count: what comes next is said
      return true;
    }
    const said = parseHeard(text), open = this.how?.open?.();
    if (open && said?.type === 'log' && said.reps != null) { // "I got eight": a bare number says how hard it was
      this.reply(this.how.fix(open.i, said.reps) ? 'Got it.' : 'It isn\'t saved, there is no room.');
      return true;
    }
    const hard = this.how && hardIn(text);
    if (hard) {
      const { kept } = this.how.rate(hard);
      this.reply(`${hard}. ${kept ? '' : 'It isn\'t saved, there is no room. '}${this.goodbye()}`); // the screen goes on to ask what to change, and it is still heard
      return true;
    }
    const n = normal(text);
    if (!/^(no|nope|nah|nothing( else)?|im good|(im |all |were )?done|close|all good|thats (it|all|everything)|thanks|thank you|bye|see you|no (thanks|im good|thats it))( (thanks|thank you|bye|buddy))*$/.test(n)) return false;
    this.reply(this.bye ? this.goodbye() : 'Later.');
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
      usual: this.checking ? { told: this.usual ?? {} } : null, // "What do you usually lift?": asked, and what they have said so far
      hearing: this.hearing && t - this.hearing.at < PARTIAL_MS ? this.hearing.text : '',
      again: t - this.missedAt < AGAIN_MS,
      state: this.mode === 'off' ? 'off' : f ? 'feedback' : this.voice.active() ? 'talking' : this.talking(t) ? 'hearing' : this.asking ? 'thinking' : 'listening',
      words: f ? wordsIn([this.turn.before, ...this.turn.texts].filter(Boolean).join(' ')) : 0,
      heard: f ? this.turn.texts.at(-1) : this.last.heard,
      heardAt: this.last.heardAt ?? null, // a line that counted
      deaf: this.deaf.why,
      first: this.session.phase === 'ready',
      said: this.last.said,
      saidIsNewer: this.last.saidIsNewer,
      whose: this.wonder?.said && this.mode === 'lift' ? this.wonder.line : '', // "Was that for me?", out loud and not answered yet: in a set too
      answer: this.answer?.text ?? '',
      asked: this.answer?.asked ?? '',
      calm: this.calm,
      room: this.room,
      asks: this.wantReps && this.session.phase !== 'set', // still waiting for a count
      checking: Boolean(this.checking) && this.session.phase === 'ready', // "What do you usually lift?" is open: on the screen too
      inAll: Boolean(this.inAll) && this.wantReps && this.session.phase !== 'set',
      counting: this.wantReps && this.askedCount && this.session.phase !== 'set', // "How many did you get?": the screen asks the same
      all: this.hurried && !this.fewer && this.session.phase === 'rest', // "Did you get them all?": the screen asks that, not the next question too
      ask: this.openAsk(), // the same question on the screen, with its answers to tap
      setAsk: this.setAsk(),
      hurt: this.wonder?.holds ? this.wonder.cmd.risk : null, // stopped to ask whether that was pain
      ending: Boolean(this.ending),
      note: this.turn?.note ? this.turn.texts.join('. ') : null, // a note is open, and what is in it so far
      sounding: t - (this.soundAt ?? -Infinity) < SOUND_MS, // a voice is coming in, whoever it is for
      passed: this.passed && t - this.passed.at < PASSED_MS && !(this.last.heardAt > this.passed.at) ? (this.passed.busy ? 'others' : 'theirs') : null, // heard, and left alone
      over: this.nudged && this.canHear && !this.deaf.why && !this.paused && this.session.stillFrom === null && this.session.phase === 'set', // counted through and no word yet: the word that ends it is on the screen
      gate: Boolean(this.rest?.gate) && this.session.phase === 'rest',
      dial: Boolean(this.rest?.gate && this.rest.dial && this.seen.has(this.rest.ex)),
      byTap: this.byTap,
      waiting: Boolean(this.rest?.waiting) && this.session.phase === 'rest',
      paused: this.paused?.why ?? null,
      wrap: this.mode === 'wrap',
      rating: this.mode === 'wrap' && Boolean(this.how) && !this.how.rated?.(), // it has just asked how hard: the screen asks that too, and what to change only after
    };
  }
}

Object.assign(Buddy.prototype, commands, hurt, asks, note, room);

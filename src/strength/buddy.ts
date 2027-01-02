/**
 * The gym buddy (ADR 0038): walks the lifter through a workout with no hands, keeps quiet while they lift, and
 * talks between sets once their breath is back. Pure rules on an injected clock; buddy-ui.ts gives it the
 * microphone, the voice and the screen.
 *
 * What the first voice ride taught (Dec 21: 18 of 34 lines thrown away, and the rider gave up after 6 minutes):
 *   - the lifter can always talk over it: the buddy stops mid-word, and only its own echo is taken out (buddy-echo.ts)
 *   - nothing said is dropped: every line is in the report, and lines nobody answered go to Claude with the next one
 *   - it waits: a thought ends at a real pause, pieces are joined, and a reply that comes back late is held and merged
 *   - the rest clock waits too: no set starts over someone who is talking or still loading a bar
 */
import { PAIR_MOVE, checksGuess } from './planner.ts';
import { MIN_CONFIDENCE, normal, isDialogue } from '../talk.ts';
import { costUsd, WHY, KEEP } from '../talk-claude.ts';
import { OUT_OF_SIGHT, GOES_UNDER, GET_DOWN, UP_LINE, UNDER_LINE, FOLLOW_LINE, COUNT_IN_LINE, LONGER_LINE } from './out-of-sight.ts';
import { putsDown, DOWN_FIRST, DOWN_SAY, DOWN_MS, STUCK_SAY } from './put-down.ts';
import { fixTalk } from './fix-talk.ts';
import { lastWords, parseHeard, eachLeft, liftOnly, askedBack, startsLight, thatsAll, usualIn, usualNumber } from './heard.ts';
import { NAME_MS, afterName } from './buddy-name.ts';
import { HALF, room, roomLine } from './room.ts';
import { STOP, wholeLine, yesNo } from './plain-talk.ts';
import { PRIVATE_LINE, isPrivate } from '../private.ts';
import { speechMs } from '../director.ts';
import { readBuddy, situation } from './buddy-claude.ts';
import { weightLine } from './buddy-plan.ts';
import { commands } from './buddy-commands.ts';
import { REST_NOW, asks } from './buddy-asks.ts';
import { wayIn } from './ends.ts';
import { why } from './why.ts';
import { tried } from './step-back.ts';
import { aboutHealth, aboutThem } from '../stays.ts';
import { doubt } from './buddy-doubt.ts';
import { HIDDEN as OWN } from './buddy-log.ts'; // in place of anything about what hurts before the workout: that answer stays on the phone (hurt-ask.ts)
import { plainHurt } from './hurt.ts';
import { moveLine, moveNow, moveSays, movesOff, skipMove } from './between.ts';
import * as W from './buddy-words.ts';
import { LOCK_LINE, turned } from './words.ts';
import { benchChange } from './bench-set.ts';
import { asksReps, finds, goesOn } from './next-load.ts';
import { beats } from './last-time.ts';
import { paceOf } from './count.ts';
import { READY_SEC, setMs } from './session.ts';
import { landMs } from './land.ts';
import { Limits, limitAnswer, plainAnswer } from './limits-live.ts';
import { Deaf } from './deaf.ts';
import { gearCommands } from './buddy-gear.ts';
import { AFTER_GEAR, MORE_SEC, TALK_SEC, TALK_MAX_MS } from './rest-flow.ts';
import { dueWord, holdsOn, once } from './due-word.ts';
import { requests, wantsIn } from './wants.ts';
import { ASK_LINE, hardIn } from './finish/hard.ts';
import { WORDS, notCountedIn } from './not-counted.ts';

/** A talk line has already settled for 0.6 s in talk-listen.ts; this much more quiet and the thought is over. */
export const TURN_MS = 800;
/** Said with the coach's name on top of a thought, these are done at once: Claude's answer has no field for them, so there they were lost. */
const ORDERS = ['pause', 'back', 'undo', 'finish', 'repsby', 'poundsby', 'weight', 'used', 'more', 'skiplift', 'swap', 'lowers', 'gear', 'quiet'];
/** Words that never became a finished line are taken as they stand after this: Android can end a session mid-sentence. */
export const PARTIAL_MS = 3000;
/** An answer to what should change, or to what went wrong, gets longer pauses: people stop to think. */
export const TELLS_MS = 4000;
/** Let them breathe before asking how it went. */
export const BREATH_MS = 12000;
export const LAST_BREATH_MS = 8000;
/** A set is never over this soon after it began: a "done" then was meant for the one before (chaos seed 20068: a set nobody did was saved). */
export const TOO_SOON_MS = 8000;
/** A quiet lifter gets one easy opener this long after the question, on every other long rest. */
/** The clock keeps this much rest in hand while they talk or set up, for at most this long in one rest. */
export const HOLD_SEC = 12;
/** Words with no gap longer than this are one story, and one that has gone on this long is no remark: no set starts over it (ms, our own numbers). */
const STORY_GAP_MS = 3000;
const STORY_MS = 5000;
/** A rest that has waited this long for them to stop talking, or for a radio, says so once and stands until "ready" (our own number). */
const STORY_MAX_MS = 180000;
/** A line only for its own moment, like "Rest 75." or a set's first words, isn't said once it has had to wait this long for them to stop talking (ms, our own number). */
const FRESH_MS = 8000;
/** Asked at the end of a story and answered at once: they change nothing. */
const ONLY_TELLS = ['again', 'repeat', 'timeleft'];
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
 * Only this one is made whole: it asks before it ends anything, so being wrong costs a "no".
 */
const LOST_END = /^(the |my |this )?workout$/;
/** The same with "workout" written in two words. */
const END_APART = /^end (the |my |this )?work out$/;
/** What "end" gets written as in front of it, or sounds like (Jan 1: "in workout" and "and workout" were let go as talk). "In the workout", "in my workout" and "and a workout" are talk. */
const NEAR_END = /^(in|and|an|n|send|ent|ant) work ?out$/;
/** "End the workout here?" waits this long for a bare yes. */
const ENDING_MS = 30000;
/** "Once more" stays up this long after a "ready" that wasn't taken. */
const AGAIN_MS = 6000;
/** After the workout, quiet for this long closes the microphone. */
export const WRAP_MS = 15000;
/** Calls to Claude in one workout: a ceiling on cost. */
export const MAX_CALLS = 120;
/** Pieces of one thought: the last of them may be the whole command ("no it still says ten", "30 pounds"). */
const wholeWeight = (said) => { const cmd = parseHeard(said); return cmd?.type === 'weight' && !cmd.fix ? cmd : null; };
/** What it can't do is said once in this long, then it keeps quiet (ms, our own number). */

const CANT_AGAIN_MS = 60000;
/** What a stray word can set off (ownPiece). */
const ACTS = ['ready', 'skip', 'nextset', 'more', 'resume', 'done', 'finish', 'again', 'undo', 'skiplift'];
/** A lift and its weight, to know what has already been said. */
const loadOf = (step) => `${step.ex} ${step.weight}`;
/** A rest shorter than this has no room for a question. */
const LONG_REST = 60;
/** Mid-set, this many words is talk, so they aren't lifting. */
const TALK_WORDS = 8;

/** For the report: how long the line was open and how long it stood still before it was passed on, seconds. Is a slow microphone ours, or the browser's? */
const lateness = (when) => (when ? { open: Math.round(when.openMs / 100) / 10, still: Math.round((when.passed - when.grew) / 100) / 10, ...Object.fromEntries(Object.entries(when.renewed ?? {}).filter(([, n]) => Number(n) > 0)) } : {}); // long, slow, dead: how often the page closed a line or a session itself since the last one
const wordsIn = (t) => normal(t).split(' ').filter(Boolean).length;
const DIRECT = /\b(buddy|coach|domestique)\b|^(what|whats|how|hows|should|can|could|is|am|do|does|which|where|why) /;
/** A question about how a lift is done that no note answers, with no one else to ask. */
const NO_NOTE = "I don't have a checked answer to that. I kept your question.";

/** A microphone that tells nothing but words. */
const NO_EARS = { sounds: () => 0, tryAgain: async () => 'unknown' };

/** What its other files put on it, in the last line of this one. */
type Put = typeof commands & typeof asks & typeof why & typeof room & typeof doubt;
export interface Buddy extends Put {}
export class Buddy {
  declare parsed: (mine: string) => ReturnType<typeof parseHeard>; // buddy-gear.ts
  declare afterGear: any; declare screen: any; declare session: any; declare name: any; declare kit: any; declare voice: any;
  declare echo: any; declare log: any; declare getKey: any; declare ask: any; declare play: any; declare onStart: any;
  declare onStop: any; declare preflight: any; declare room: any; declare now: any; declare count: any;
  declare pace: any; declare teach: any; declare swap: any; declare gear: any; declare leave: any; declare counting: any;
  declare guide: any; declare fresh: any; declare lastTime: any; declare handsUp: any; declare technique: any;
  declare turned: any; declare check: any; declare checking: boolean; declare limits: any; declare hurt: any;
  declare hearing: any; declare others: any[]; declare wonder: any; declare wonderedAt: any; declare toldWords: Set<any>;
  declare lineAt: any; declare orderedAt: number; declare earAt: number; declare missedAt: number; declare calledAt: number;
  declare canHear: boolean; declare ear: string; declare wasDeaf: boolean; declare deaf: any; declare ears: any;
  declare nudgedAt: any; declare standsAt: any; declare hint: string; declare busy: (t: number, sure?: boolean) => boolean; declare turn: any; declare wordsAt: number;
  declare story: any; declare partial: any; declare rescued: any; declare asking: any; declare kept: any;
  declare queue: any[]; declare saying: any; declare saidUp: false|'heavy'|'light'; declare saidUnder: Set<any>; declare cares: boolean;
  declare saidStuck: boolean; declare history: any[]; declare aside: any[]; declare raised: Set<any>; declare seen: Set<any>;
  declare loads: any; declare stood: any; declare lightSaid: Set<string>; declare promised: string|null; declare staysThere: (text: string) => boolean; declare plain: boolean; declare weighReason: (text: string, confidence?: number) => void; declare wentLighter: () => void; declare inTheirWords: <T>(said: string, act: () => T) => T; declare rest: any; declare setAt: number; declare confirm: any;
  declare ending: number; declare tank: any; declare lastSaid: any; declare wantReps: boolean; declare fewer: boolean;
  declare denied: boolean; declare hurried: boolean; declare owed: boolean; declare lastKept: string; declare bye: any;
  declare askedCount: boolean; declare inAll: boolean|'asked'; declare askedAt: number; declare hush: boolean; declare whichDue: string;
  declare whichAt: number; declare whichCut: number; declare whichOf: any; declare talked: any; declare saidFrom: number;
  declare saidWhole: boolean; declare toldAt: number; declare pairAskedAt: number; declare countFor: any;
  declare cantAt: number; declare wantUnit: any; declare mode: string; declare asked: number; declare last: any;
  declare answer: any; declare spend: any; declare cutShort: boolean; declare doubt: any; declare doubtAt: number;
  declare toldWays: boolean; declare through: any; declare backIn: any; declare beaten: Set<any>; declare told: Set<any>; declare toldKey: boolean;
  declare toldLock: any; declare nudged: boolean; declare saidDone: boolean; declare saidMove: boolean;
  declare saidOpen: boolean; declare onLine: any; declare saidFollow: boolean; declare saidStop: boolean;
  declare askedAll: boolean; declare quickBy: any; declare talkFrom: any; declare lineSeen: any; declare soundAt: any;
  declare passed: any; declare askedWhy: any; declare token: any; declare askedFrom: any; declare repliedAt: any;
  declare wrapAt: any; declare how: any; declare mend: import('./fix-talk.ts').Mend; declare fixes: (text: string) => boolean; declare leaving: boolean;
  declare warmInTwo: (text: string) => {type: string, weight: number, warm: true}|null; declare leftByTheWay: (text: string, did: number) => {n: number, named: true, range: false, remark: true}|null;
  /**
   * @param o
   *   play: hand session events to the page, which gives them back through events(); onStart: they said ready; onStop: the talk after the workout is over;
   *   count, pace, teach, swap, gear: what a word may do to the page (main.ts hooks); counting: the figure counts the reps, so it stays quiet as a set starts;
   *   guide: the guidelines a lift is still taught (teach.ts), in place of its usual cues, or null; fresh: is this lift still taught
   *   lastTime: the same set last time, or null (last-time.ts)
   *   handsUp: a set just over left the weights up over them (put-down.ts)
   *   technique: { asks, answer }: a question about how a lift is done, answered from the app's own notes (ask-lift.ts), or null; turned: is the 3D lifter turned from his own side now (look-round.ts)
   *   limits: what is a lot for them today (limits-live.ts); hurt: the question before the first lift, while it is open (hurt-ask.ts)
   *   ears: { sounds, tryAgain }: the sounds the microphone has heard so far, and its level, 'dead', 'alive' or 'unknown'; it listens anew where that is dead, or lost already
   *   preflight: one thing to do before the first lift, said first; room: others may be heard too, so each line is weighed (room.ts)
   */
  constructor({ session, name, kit, voice, echo, log, getKey, ask, play, onStart, onStop = () => {}, preflight = '', limits = null, hurt = null, ears = NO_EARS, room = false, now = () => Date.now(), count = () => false, pace = () => false, teach = () => false, swap = () => null, gear = null, leave = () => false, counting = () => false, guide = () => null, fresh = () => false, lastTime = () => null, handsUp = () => false, technique = null, turned = () => false, check = null, screen = () => '', afterGear = AFTER_GEAR }: {session: import('./session.ts').Session, name: string, kit: Loose,   voice: {say: (t: string, urgent?: boolean) => void, cut: () => void, active: () => boolean},   echo: import('./buddy-echo.ts').Echo, log: import('./buddy-log.ts').BuddyLog,   getKey: () => string|null, ask: (key: string, turn: import('./mind.ts').Turn) => Promise<import('./mind.ts').Answer>,   play: (events: Loose[]) => void, onStart: () => void, onStop?: () => void, preflight?: string, room?: boolean, now?: () => number; limits?: any; hurt?: any; ears?: any; count?: (...a: any[]) => any; pace?: (...a: any[]) => any; teach?: (...a: any[]) => any; swap?: (...a: any[]) => any; gear?: any; leave?: (...a: any[]) => any; counting?: (...a: any[]) => any; guide?: (...a: any[]) => any; fresh?: (...a: any[]) => any; lastTime?: (...a: any[]) => any; handsUp?: (...a: any[]) => any; technique?: any; turned?: (...a: any[]) => any; check?: any; screen?: (...a: any[]) => any; afterGear?: any }) {
    Object.assign(this, { afterGear, screen, session, name, kit, voice, echo, log, getKey, ask, play, onStart, onStop, preflight, room, now, count, pace, teach, swap, gear, leave, counting, guide, fresh, lastTime, handsUp, technique, turned, check });
    this.session.waitsFor = () => Boolean(this.rest?.gate);
    this.checking = false; // the one question before a first workout is up
    this.limits = limits ?? new Limits({ session, kit, workout: { items: session.steps } });
    this.hurt = hurt;
    this.hearing = null; // { text, at }: words of an answer to a question before the first set, as they come in; for the screen alone
    this.others = []; // other talk heard lately: when, and how many words
    this.wonder = null; // { cmd, text, until }: was that for me?
    this.wonderedAt = null;
    this.toldWords = new Set(); // words the coach has taught out loud
    this.lineAt = null; // the line coming in began then
    this.orderedAt = -Infinity; // the last order done at once (ORDERS)
    this.earAt = -Infinity; // the microphone's own session opened then
    this.missedAt = -Infinity; // "ready" was heard, and not taken for theirs
    this.calledAt = -Infinity; // by name alone: what comes next is for the coach
    this.canHear = false;
    this.ear = ''; // 'off': turned off by a tap, 'lost': blocked or gone, '': neither
    this.wasDeaf = false;
    this.deaf = new Deaf(); // on, and hearing nothing
    this.ears = ears;
    this.nudgedAt = null; // it asked whether the set is over
    this.standsAt = null; // a rest has stood, waiting for "ready", since then
    this.hint = ''; // the words we last told them to say: just those are an answer, not our echo
    this.turn = null; // what they're saying: { texts, notes, tells: only told, so "Got it" is all it needs }
    this.wordsAt = -Infinity;
    this.story = null; // { from, at }: words that go on and on: since when, and the last of them
    this.partial = null; // { text, over }: words still coming in
    this.rescued = null; // a partial already acted on, in case its finished line turns up after all
    this.asking = null; // { said, at }: Claude is thinking
    this.kept = null; // a reply that came back while they were talking
    this.queue = []; // lines waiting for a gap
    this.saying = null; // the line being spoken
    this.saidUp = false; // to say ready standing
    this.saidUnder = new Set(); // lifts told to be under the weights for it
    this.cares = false; // they said something about how they are in this set
    this.saidStuck = false; // the way out from under a press
    this.history = [];
    this.aside = []; // said mid-set, still unanswered
    this.raised = session.raised;
    this.seen = new Set(); // lifts already set up
    this.loads = {}; // the last load announced per lift
    this.stood = {}; // the weights each lift stood at before they were changed (goesBackTo)
    Object.assign(this, { plain: true, weighed: null }); // buddy-doubt.ts
    this.promised = null; // the lift it was last said of that its weight comes back, until they say otherwise (staysThere)
    this.lightSaid = new Set(); // lifts taken lighter, where it was said that their usual weight comes back (justToday)
    this.rest = null;
    this.setAt = 0;
    this.confirm = null;
    this.ending = 0; // "End the workout here?" was asked then
    this.tank = null; // "How many more could you have done?" was asked then, and about which sets (buddy-asks.ts)
    this.lastSaid = null; // the kind of number they gave last ('reps', 'rir', 'weight', 'used'), for "I mean ten"
    this.wantReps = false; // a number now is how many were done
    this.fewer = false; // they said the set was cut short: a small number can be the count
    this.denied = false; // that "no" came once the question had gone from the screen: with no number after it, the count's own goes in all the same
    this.hurried = false; // because the last set came too soon (rushed)
    this.owed = false; // and the page loaded again before that was answered
    this.lastKept = ''; // the number nobody gave, as it was said (leftAt)
    this.bye = null; // the goodbye, until it is said (goodbye)
    this.askedCount = false; // and it was for a count of reps
    this.inAll = false; // asked a second time, in words with one meaning (twoWays): 'soon', then 'asked'
    this.askedAt = -Infinity; // the coach's own question ended about here (answering)
    this.hush = false;
    this.whichDue = ''; // the same, to be asked once the weights are down
    this.whichAt = -Infinity; // "say the weight you want" was asked then
    this.whichCut = -Infinity; // and they talked over it then
    this.whichOf = null; // about these two lifts, which take turns
    this.talked = { text: '', end: -Infinity }; // the last thing said that was no command, and when its last word came
    this.saidFrom = -Infinity; // the line now being acted on began then
    this.saidWhole = false;
    this.toldAt = -Infinity; // how many were left was told then
    this.pairAskedAt = Infinity; // and the coach had asked about the other of the pair by then
    this.countFor = null; // the set "how many did you get?" is about, where that isn't the last
    this.cantAt = -Infinity; // it said what it knows then
    this.wantUnit = null; // a number that could be pounds or reps, asked about
    this.mode = 'lift'; // then 'wrap', then 'off'
    this.asked = 0;
    this.last = { heard: '', said: '', saidIsNewer: false };
    this.answer = null; // { text, set }: the coach's last answer, up to be read until the next answer or the next set (view)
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
    if (this.check?.asks) {
      this.checking = true;
      this.reply(`${this.preflight} ${W.CHECK_LINE}`.trim());
    } else this.cue(() => { const { step } = this.session; return W.introLine(step, this.kit, this.preflight, this.guide(step, true), this.bench()); }, { ahead: true }); // as it stands when it is said: another weight may have come in between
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

  /** The same, for a set that began before the rest had said it. */
  lockNow(step) {
    const which = turned(this.session.log, step, this.kit);
    if (!which || which === this.toldLock) return '';
    this.toldLock = which;
    return ` ${LOCK_LINE}`;
  }

  /**
   * Asked for "ready" before the first lift that goes over them: standing, because the figure is lying down by then. Once a workout, and
   * once more where that was a warm-up: with the first heavy press comes the way out of a rep that won't go up, while the lift is still taught.
   */
  upFirst(text, q: {ahead?: boolean} = {}) {
    const s = this.session;
    const about = s.phase === 'rest' ? s.next : s.phase === 'ready' ? s.step : null;
    const asks = text.endsWith(W.READY);
    if (!GOES_UNDER.has(about?.ex)) return text;
    const heavy = about.kind === 'work', stuck = asks && heavy && !this.saidStuck && putsDown(about.ex) && this.fresh(about.ex);
    if (stuck) this.saidStuck = true;
    if (this.byTap) {
      if (!asks || this.saidUp === 'heavy' && !stuck || this.saidUp && !heavy) return text;
      this.saidUp = heavy ? 'heavy' : 'light';
      return `${text.slice(0, -W.READY.length)}${stuck ? `${STUCK_SAY} ` : ''}${UP_LINE} ${W.READY}`;
    }
    const due = !this.saidUnder.has(about.ex) && (asks || (q.ahead && this.rest?.gate)); // where "ready" is said from: with every lift that goes over them, as its setting up is told
    if (!due && !stuck) return text;
    this.saidUnder.add(about.ex);
    return `${asks ? text.slice(0, -W.READY.length) : `${text} `}${stuck ? `${STUCK_SAY} ` : ''}${UNDER_LINE} ${W.READY}`;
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

  /** That question is answered, by voice or by tap: on with the first lift, as the day now has it. @param go they also said they are ready */
  hurtDone(go: boolean = false) {
    this.unask();
    const first = this.session.step;
    this.loads = { [first.ex]: first.weight };
    if (go && !this.check?.asks) return void this.onStart();
    this.opening();
    this.noKey();
  }

  /**
   * Back in a workout the page closed on: where it stands, and nothing starts before they say ready.
   * @param brief the page only loaded again: the rest goes on as it was, the coach's last answer still up
   */
  again(brief: {gate: boolean, answer?: string; still?: number|null}|null = null) {
    const s = this.session;
    this.owed = s.quick; // "did you get them all?": once it hears
    if (s.stillFrom !== null) return this.stillAgain(brief);
    if (s.phase === 'checkin') return this.events([{ type: 'ask-last', step: s.step }]);
    if (s.phase === 'set') {
      this.events([{ type: 'go', step: s.step }]);
      this.queue = [];
      return this.cue(() => `${W.againLine(s.step, this.kit, this.guide(s.step, false))} ${this.sayDone()}`);
    }
    this.events([{ type: 'rest-start', step: s.step, next: s.next, sec: s.restSec, ask: false, move: true }]);
    Object.assign(this.rest, { gate: true, land: 0, due: false }); // gate: the microphone isn't open yet; if it never opens, mic() lets the clock run. Nobody is landing: the line below is the rest's own
    this.queue = [];
    for (const r of s.log) this.seen.add(r.ex); // set up already
    if (brief) {
      this.rest.gate = brief.gate;
      if (brief.still != null) Object.assign(this.rest, { still: { left: brief.still }, why: 'wait', stood: true }); // they had said "wait": it still does
      if (brief.gate) s.hold(this.now(), HOLD_SEC); // the rest may be as good as over: then its last call comes once more, and the clock stands at it
      if (brief.answer) this.answer = { text: brief.answer, set: null };
      return this.cue(() => (brief.gate ? `Updated. ${W.READY}` : 'Updated. Your rest is still running.'));
    }
    this.cue(() => `${W.restLine({ sec: s.restSec, next: s.next, kit: this.kit, move: true, gate: true, changed: true, bench: this.bench() })} ${W.READY}`, { ahead: true });
  }

  /** The page only loaded again, and the workout stood still before: it still does, and says how to go on. */
  stillAgain(brief) {
    const s = this.session;
    if (s.phase === 'set') this.events([{ type: 'go', step: s.step }]);
    else if (s.phase === 'checkin') this.events([{ type: 'ask-last', step: s.step }]);
    else this.events([{ type: 'rest-start', step: s.step, next: s.next, sec: s.restSec, ask: false, move: true }]);
    for (const r of s.log) this.seen.add(r.ex); // set up already
    if (s.phase === 'rest' && brief) this.rest.gate = brief.gate;
    this.events([{ type: 'still', step: s.step, asked: s.asked }]);
  }

  /** Session events (session.ts), after the page has chimed and buzzed them. */
  events(evs: Loose[]) {
    for (const ev of evs) this.event(ev);
    this.log.sets(this.session.log);
  }

  /** For the report: how long past the planned rest the first rep comes, and what the clock stood for (rest-flow.ts restSums). */
  restTook(r, step, t) {
    const from = this.session.restAt ?? r.at, plan = r.plan ?? r.sec, took = (t - from) / 1000 + (this.counting() ? this.session.getIn?.(step) ?? 0 : 0);
    this.log.add('rest', { to: step.name, plan, took: Math.round(took), past: Math.max(0, Math.round(took - plan)), held: Boolean(r.stood), why: r.why ?? '', stood: Math.round(r.held / 1000) });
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
      const r = this.rest;
      const told = r?.headed === this.session.i; // the ten-second call already gave the set
      const now = r?.due && (r.move || r.changed) ? W.nowLine(step, this.kit, r.changed) + this.lockNow(step) : ''; // the rest was over before they had landed: what it had to say is this
      if (this.whichWhat && (this.now() - this.whichCut < STORY_GAP_MS || (this.saying?.which && this.voice.active()) || this.queue.some((q) => q.which))) this.whichDue ||= this.whichWhat; // "change that weight", and "ready" right on top of it: it is asked in the next rest, not lost (Eric, Dec 31)
      if (r) this.restTook(r, step, t);
      this.countFor = null;
      this.queue = [];
      if (this.hurried || this.denied) this.leftAt(); // the last set's question is over with it
      this.rest = null;
      this.setAt = t;
      this.nudged = false;
      this.wantReps = false;
      this.seen.add(step.ex);
      this.log.add('set', { lift: step.name, set: step.set, of: step.of, kind: step.kind, reps: step.reps, weight: step.weight });
      const cue = this.guide(step, false); // null: the lift's own form cue
      const go = this.counting() ? '' : 'Go.'; // the figure's 3, 2, 1 says go
      const brief = this.briefly(step);
      const out = goesOn(step) && this.counting() && putsDown(step.ex) && !this.session.log.some((r) => putsDown(r.ex)) ? ` ${DOWN_FIRST}` : '';
      const follow = this.follows(step) + out;
      const from = () => (r ? Math.min(r.at + r.land, t + Math.max(0, (this.session.getIn?.(step) ?? 0) * 1000 - SET_LINE_MS)) : 0); // said while the figure gets in, before it moves
      if (now && step.set > 1 && !step.open && this.session.leadIn == null && this.counting()) this.cue(() => `${now} ${step.reps} rep${step.reps === 1 ? '' : 's'}${step.side ? ' each side' : ''}. ${GET_DOWN[step.ex] ?? ''}`); // the count is on already: no more than there is room for before it
      else if (this.session.leadIn != null && this.counting()) this.cue(() => `${now} ${told ? '' : `${step.reps} reps${step.side ? ' each side' : ''}. ${this.stops(step)}`} ${this.saidDone ? '' : this.sayDone()} ${brief}${out}`, { short: `${step.reps} reps.${this.saidDone ? '' : ` ${this.sayDone()}`}` }); // they are in place: only what they don't know yet, and the count
      else if (ev.type === 'set-start') this.cue(() => `${now} ${W.setLine(step, cue)} ${this.stops(step)}${this.saidDone ? '' : ` ${this.sayDone()}`}${follow}`, { from });
      else this.cue(() => `${told ? W.goLine(step, go, cue) : `${go} ${now} ${W.setLine(step, cue)} ${this.stops(step)}`}${follow}`, { from });
      this.queue.at(-1).fresh = FRESH_MS; // never into the fifth rep
    } else if (ev.type === 'rest-start') {
      this.over();
      this.cutShort = this.wasShort(ev.step);
      const { next, step, sec } = ev;
      const first = this.waits && !this.seen.has(next.ex);
      const dial = this.redial(next); // hands on the dials: nothing starts over that either
      const gear = first || Boolean(dial), gate = gear && this.afterGear === 'hold';
      const changed = this.loads[next.ex] !== next.weight;
      this.loads[next.ex] = next.weight;
      this.rest = { at: t, sec, gate, why: first ? 'new lift' : dial ? 'weight' : '', stood: gate, plan: step.restSec, dial, ex: next.ex, told: '', headed: null, due: true, changed: gear || changed, move: next.ex !== step.ex, land: landMs(step), held: 0, heldAt: t, work: step.kind === 'work', long: sec >= LONG_REST, askAt: step.kind === 'work' && !step.quiet && sec >= LONG_REST / 2 ? t + Math.max(BREATH_MS, landMs(step)) : null }; // silence means it went to plan (ADR 0077)
      if (this.rest.askAt !== null && !goesOn(step)) this.tank = { at: t, rows: this.tankRows(), quiet: true, shown: true }; // on the screen from the first second: 20 seconds later it read as slow (Dec 30); out loud once they have their breath
      this.queue = [];
      const down = this.handsUp(step) ? DOWN_SAY : '';
      if (down) this.rest.up = t + DOWN_MS;
      this.saidDone = true;
      this.fewer = this.denied = this.inAll = false;
      this.wantReps = asksReps(step); // the count of an open last set is the one thing asked for
      const said = W.downLine(step, next, this.kit);
      const { rest } = this;
      this.cue(() => `${W.landLine({ sec, down, said })}`, { fresh: FRESH_MS }); // all they can use while they land (land.ts)
      this.cue(() => {
        if (!rest.due) return ''; // told already, as an answer
        rest.due = false;
        if (gear || changed) rest.told = loadOf(next);
        if (sec < LONG_REST / 2 && !gate) rest.headed = this.session.i + 1;
        return W.restLine({ sec, from: step, next: this.session.next ?? next, kit: this.kit, move: next.ex !== step.ex, gate: gate && first, dial: gate && Boolean(dial), changed, guide: this.guide(this.session.next ?? next, true), bench: this.bench(), beat: this.overLast(this.session.log.at(-1), step), said });
      }, { ahead: true, from: () => rest.at + rest.land });
      this.rushed();
      if (this.cares && this.waits) Object.assign(this.rest, { cares: true, gate: true });
      this.cares = false;
      const which = this.whichDue && this.whichLine(this.whichDue);
      this.whichDue = '';
      if (which) this.tell(which, { which: true });
    } else if (ev.type === 'move') {
      const how = this.saidMove ? '' : ' Say “skip” to pass.'; // once a workout
      this.saidMove = true;
      this.queue.push({ kind: 'reply', passing: true, line: () => `${moveLine(ev.move)}${how}`, ok: () => moveNow(this.session, this.now()) !== null }); // no cue: those wait while an answer is owed, and he is on his way down
    } else if (ev.type === 'move-over') {
      if (ev.move.did === 'skipped') this.reply(ev.last ? 'Okay, no more of those today.' : 'Okay.', { passing: true });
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
      if (!again || !this.rest?.gate) this.cue(() => (again ? `${ev.sec} seconds.` : W.headsUpLine({ from: this.session.step, next: known, gate: this.rest?.gate, told: this.rest?.told === loadOf(ev.next) })), { ahead: true, calls: true, through: this.rest?.through }); // through: said over whoever talks, once
    } else if (ev.type === 'ask-last') {
      this.over();
      this.cutShort = this.wasShort(ev.step);
      this.rest = { at: t, sec: 0, gate: false, held: 0, heldAt: t, work: true, long: true, last: true, askAt: t + LAST_BREATH_MS };
      this.queue = [];
      this.fewer = this.denied = this.inAll = false;
      this.wantReps = asksReps(ev.step);
      const down = this.handsUp(ev.step) ? `${DOWN_SAY} ` : '';
      if (down) this.rest.up = t + DOWN_MS;
      this.cue(() => `${down}${this.overLast(this.session.log.at(-1), ev.step) || W.LAST_LINE}`);
      this.rushed();
    } else if (ev.type === 'still') {
      this.queue = [];
      this.answer = null;
      if (this.rest && !ev.asked) this.rest.gate = this.waits; // whoever comes back says when
      if (ev.asked) this.reply(W.PAUSED_LINE);
      else this.cue(() => W.STILL_LINE);
    } else if (ev.type === 'on') {
      Object.assign(this, { queue: [], setAt: t, nudged: false });
      this.reply(this.onLine ?? 'Carrying on.', { passing: true });
      this.onLine = null;
    } else if (ev.type === 'back') {
      this.queue = [];
      Object.assign(this, { setAt: t, nudged: false, wantReps: false });
      this.reply(W.againLine(ev.step, this.kit, this.guide(ev.step, false)), { passing: true });
    } else if (ev.type === 'rest-added') this.reply(`${ev.sec} more seconds.`, { passing: true });
    else if (ev.type === 'rest-back') { // it had begun too soon: they say when
      const { next, step, sec } = ev;
      this.queue = [];
      this.rest = { at: t, sec, gate: this.waits, dial: null, ex: next.ex, told: '', headed: null, due: false, changed: false, move: next.ex !== step.ex, land: 0, held: 0, heldAt: t, work: step.kind === 'work', long: false, askAt: null };
      this.reply('Back to the rest.', { passing: true });
    } else if (ev.type === 'ready-back') {
      Object.assign(this, { rest: null, queue: [], wantReps: false });
      this.reply('Back to the start.', { passing: true });
    } else if (ev.type === 'put-back') this.reply(W.putBackLine(ev, this.kit), { passing: true });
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

  /** The same for somebody already under the weights: once, what the count is for. */
  briefly(step) {
    return this.counting() && OUT_OF_SIGHT.has(step.ex) && !this.saidFollow ? FOLLOW_LINE : '';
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
    if (row?.kind !== 'work' || step?.ex !== row.ex || step.guess || this.hush || this.beaten.has(row.ex)) return '';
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

  /** The set came too soon for its reps (session.ts, quick): asked about, never refused, and not aloud when nobody can answer. */
  rushed() {
    if (!this.canHear || !this.session.quick) return;
    this.wantReps = true;
    this.hurried = true;
    this.tank = null; // how many it was comes first
    this.askedAll = false;
    this.ending = 0;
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
  /** The set that still wants its yes, in its rest or a moment late. */
  unsureRow(t = this.now()) { return this.openRow() ?? this.lateRow(t); }
  /** The same row while they are still getting in for the next set: a yes that comes as the clock says "Starts in 15" is about the set they did (issue 334). */
  lateRow(t = this.now()) {
    const { phase, leadIn, setAt, log, step } = this.session, row = log.at(-1);
    return phase === 'set' && t - setAt < (leadIn ?? this.session.getIn(step)) * 1000 && row?.unsure ? row : null;
  }

  /** "How many did you get?" "Yes": as many as the count has put there. null: that isn't asked ("all of them" may mean the plan's: it stays a question) */
  countStands() {
    const row = this.session.log.at(-1);
    return this.wantReps && ['rest', 'checkin'].includes(this.session.phase) && row?.byCount && !row.toldReps ? () => { this.wantReps = false; this.session.vouch(); this.log.sets(this.session.log); } : null;
  }

  /** What a "yes" does once that question has gone from the screen. null: something else is open, or nothing is. */
  lateYes() {
    return this.unsureRow() && !this.limits.open && !this.fewer && this.wantUnit == null ? () => { this.session.vouch(); this.log.sets(this.session.log); } : null;
  }

  /**
   * Nobody answered "did you get them all?". Then the plan's number stays, with its question mark: "10?" until somebody has said, in the
   * rest or once at the end, and no weight or best counts it. A lifter faster than the count did ten, and got two (Dec 30). Only after a "no"
   * is that number known to be wrong: then the count's own goes in, and is said. With no count nobody knows.
   */
  leftAt() {
    const { got, log } = this.session;
    const row = log.at(-1);
    const { fewer } = this;
    this.settled();
    this.denied = false;
    if (!fewer || got === null || row.toldReps || got >= row.reps || (!got && !this.counting())) return;
    Object.assign(row, { reps: Math.max(1, got), byCount: true });
    this.log.sets(log);
    this.lastKept = `I'll put ${row.reps} rep${row.reps === 1 ? '' : 's'} for that set.`; // a bare number could be the weight, or what was left
    this.reply(this.lastKept, { passing: true });
  }

  /** "How many did you get?" has just been asked: the next lift and the clock wait that long for the number, so it isn't said into our own words. */
  owes(t) {
    return this.wantReps && this.askedCount && t - this.askedAt <= ANSWER_MS;
  }

  /**
   * "Wait", said or tapped: the clock stands where it is until "ready", which starts the set, or "carry on", and the rest goes on from there; also when the count to the first rep has begun. Eric, Dec 31, had it add time where he
   * meant it to stop. Under way it only slows the count, as before. @returns handled
   */
  stand(): boolean {
    const s = this.session, t = this.now(), begun = s.phase === 'set'; // the rest was over: "ready" starts the set at once
    if (begun) {
      const did = s.stillFrom === null && this.count('wait');
      if (did !== 'back') return Boolean(did) && (this.reply(did === 'slower' ? 'Slower.' : `${MORE_SEC} more seconds.`, { passing: true }), true);
      this.play(s.back(t));
      if (s.phase === 'ready') return this.reply(`It waits for you. ${W.READY}`, { passing: true }), true;
    }
    if (s.phase !== 'rest' || !this.rest) return false;
    Object.assign(this.rest, { gate: true, why: 'wait', stood: true, nudged: false, held: 0, heldAt: t, still: { left: begun ? 0 : Math.max(0, s.toGo(t)) } });
    this.keepClock(t, this.voice.active());
    this.reply(`It waits for you. ${W.READY}`, { passing: true });
    return true;
  }

  /** "Wait" is over: the rest goes on from where it stood. */
  runs() {
    if (!this.rest?.still) return;
    const { left } = this.rest.still;
    Object.assign(this.rest, { still: null, gate: false, waiting: false }); // first: a rest that waits has no getting in on its clock
    this.session.stand(this.now(), left);
  }

  /** So many seconds more, and it runs. */
  more(sec: number = MORE_SEC) {
    this.runs();
    this.play(this.session.addRest(sec, this.now()));
  }

  /** Does the count to the first rep wait a moment: for a line of the coach's own, or for theirs? */
  holdsCount(t = this.now()) {
    if (this.voice.active()) return true;
    if (!this.talking(t)) return void (this.talkFrom = null);
    this.talkFrom ??= t;
    return t - this.talkFrom < TALK_MAX_MS;
  }

  /**
   * Is there an answer to wait for before a set? A word, or, with the microphone turned off by a tap, "I'm ready" on the screen. Not with one that broke: nobody was
   * told to press.
   */
  get waits() {
    return this.canHear || this.ear === 'off' || Boolean(this.rest?.tapped);
  }

  /** The microphone broke, or hears nothing: a rest that waited for a word goes on by its clock. Not one they turned the microphone off in. */
  letGo() {
    if (this.rest && !this.rest.tapped) this.rest.gate = false;
  }

  /** Nothing is heard now, so what the coach asks for is pressed. */
  get byTap() {
    return this.ear !== '' || Boolean(this.deaf.why);
  }

  /** The microphone opened or failed (talk-listen.ts states), or a tap turned it off: 'off'. */
  mic(s: string) {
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
    const set = this.session.phase === 'set', stands = this.session.phase === 'rest' && this.rest?.gate && this.rest.waiting;
    this.standsAt = stands ? this.standsAt ?? t : null;
    const line = this.deaf.tick(t, { speaking, waiting: this.session.phase === 'ready' && !this.hurt?.going, sounds: this.ears.sounds(), set }); // in the warm-up nothing was asked
    if (!speaking && this.deaf.wants(t, set && this.nudged ? this.nudgedAt : this.standsAt)) {
      this.deaf.tries(t);
      this.ears.tryAgain(this.deaf.why === 'lost').then((level) => this.deaf.level(level));
    }
    if (was && !this.deaf.why) this.canHear = true;
    if (!this.deaf.why) return;
    this.canHear = false;
    if (this.deaf.why === 'lost' && stands) this.rest.tapped = true; // they may be anywhere, with the weights half on: it waits for "I'm ready"
    this.letGo();
    if (line) this.reply(line, { passing: true });
  }

  /** They pressed "Set done" or "I'm ready" on the screen: did they say it first, to nobody? */
  byHand() {
    const t = this.now(), set = this.session.phase === 'set' && this.nudged;
    if (this.ear !== 'off' && (set || this.standsAt !== null)) this.deaf.byHand(t, set ? t - this.nudgedAt : 0); // a rest may stand long while they set up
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

  /** More words of theirs: the same story, or a new one. */
  tells(t) {
    this.story = this.story && t - this.story.at < STORY_GAP_MS ? { ...this.story, at: t } : { from: t, at: t };
  }

  /** Are they in the middle of a story: longer than a remark, and no clear pause yet? */
  midStory(t = this.now()) {
    return Boolean(this.story) && t - this.story.at < STORY_GAP_MS && this.story.at - this.story.from >= STORY_MS;
  }

  /** Words coming in, not finished yet: their voice wins, so the buddy stops. */
  words(text: string) {
    this.hearsAgain();
    const over = this.voice.active();
    const t = this.now();
    if (this.lineAt === null || t - this.lineSeen > PARTIAL_MS) this.lineAt = t;
    this.lineSeen = t;
    const mine = this.echo.strip(text, { over });
    if (mine && !(this.room && this.ownVoice(text, over, t, this.lineAt))) this.soundAt = t; // their voice, whoever it is meant for: the microphone moves with it (mic-look.ts)
    if (!mine || !isDialogue(mine) || (this.room && this.ownVoice(text, over, t, this.lineAt))) return;
    if ((this.hurt?.open || this.checking) && (this.forMe(mine) || (this.room && !this.busy(t)) || this.answering(mine, this.now()))) this.hearing = { text: afterName(mine) || mine, at: this.now() };
    if (!this.forMe(mine)) {
      this.partial = null; // it began like something for the coach, and went on as something else
      return;
    }
    this.wordsAt = this.now();
    this.tells(this.wordsAt);
    this.partial = { text, over: over || Boolean(this.partial?.over) };
    if (!over || this.echo.likely(text)) return;
    this.cutOff();
  }

  /** Stops for them. The load still matters once they have finished (on the laptop it is on the screen, big), and so does a question they did not answer: each comes once more. */
  cutOff() {
    const cut = this.saying;
    this.saying = null;
    this.voice.cut();
    if (!cut) return;
    this.log.add('cut', { text: cut.own ? OWN : cut.text, stays: cut.stays });
    if (cut.which) this.whichCut = this.now();
    if (cut.again) return;
    if (cut.short && this.session.phase === 'set' && !((this.session.reached?.(0) ?? 0) > 0)) this.queue.unshift({ ...cut, line: () => cut.short, again: true, since: null }); // how many: never lost under "okay, here goes"
    if (cut.kind === 'cue' && !this.room && this.session.phase !== 'set') this.queue.unshift({ ...cut, again: true, through: false });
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
   * @param over the buddy was speaking during it @param when talk-listen.ts: for the report alone
   */
  heard(text: string, confidence?: number, over: boolean = false, when: {grew: number, passed: number, openMs: number}|null = null) {
    if (this.mode === 'off') return;
    const row = this.takes(text, confidence, over, when);
    this.wentLighter();
    this.plain = true;
    return row;
  }

  takes(text: string, confidence?: number, over: boolean = false, when: {grew: number, passed: number, openMs: number}|null = null) {
    this.hearsAgain();
    const t = this.now();
    const wrote = once(text, this.room);
    text = this.wholeEnd(wrote, t);
    this.partial = null;
    this.hearing = null;
    const { rescued } = this;
    let mine = this.unheard(this.echo.strip(text, { over }) || ((over && (this.answers(text) || this.early(text, t))) || (this.limits.open && plainAnswer(text, this.limits.open)) || (this.hint && normal(text) === normal(this.hint)) ? text : ''), t);
    const { phase } = this.session; // before anything it sets off
    const seen = this.lineAt !== null; // it is known when the line began
    const from = this.lineAt ?? t - 330 * wordsIn(text);
    this.lineAt = null;
    this.saidFrom = from;
    this.saidWhole = !seen; // it came all at once, with no word of it on the way
    const end = seen ? this.lineSeen ?? t : t;
    const echo = this.room ? this.ownVoice(text, over, t, from, seen) : this.ownPiece(text, over);
    if (this.room && !echo) {
      this.rescued = rescued;
      mine = this.unheard(this.echo.strip(text), t);
    }
    const about = this.where(); // the moment it is about, before anything it sets off
    const keep = (act, extra?) => {
      if (!['echo', 'noise'].includes(act)) this.last.took = !['talk', 'aside'].includes(act); // the screen says "Got" only of what did something
      return this.log.add('heard', { text: wrote, mine: mine === wrote ? null : mine, conf: Number.isFinite(confidence) ? Math.round(confidence * 100) / 100 : null, over, phase, about, weight: this.session.step?.weight, screen: this.screen(), act, ...lateness(when), ...(act === 'echo' && { back: this.echo.since(text) }), ...extra });
    };
    if (echo) {
      this.missed(text, t);
      return keep('echo'); // its own words from the speakers; theirs come before it has said them, or after it
    }
    if (!mine) return keep('echo');
    this.soundAt = t;
    this.weighReason(mine, confidence);
    let hint = null; // what the line says, where the room had to be weighed
    let unsure = false; // only taken for talk: what its answer would change waits for a yes
    let named = !this.room && afterName(mine) !== null; // "coach" right before it: then even a number goes (private.ts)
    if (this.takesWay(mine, over)) return keep('way');
    if (this.room) {
      const said = this.forCoach(mine, t);
      if (!said) {
        this.passed = { at: t, busy: this.busy(t) }; // the screen says so (mic-look.ts), or they talk to nobody and never know
        return this.log.add('heard', { act: 'not for the coach' }); // someone else's talk: not even kept
      }
      if (said.act === 'name') return keep('name');
      if (said.act === 'let go') this.passed = { at: t, busy: this.busy(t) };
      if (said.act) return this.log.add('heard', { act: said.act }); // asked whose it was: the words are kept only once they say it was theirs
      ({ text: mine, cmd: hint, unsure = false, named = false } = said);
      if (hint?.type === 'answer') {
        keep('answer');
        return this.deliver(mine, hint.answer, hint.notes);
      }
    }
    if (this.hurt?.open && this.hurt.mine?.(mine) !== false) { // before the first lift: an answer to what hurts
      this.log.add('heard', { text: this.hurt.isPublic ? mine : OWN, phase, act: 'asked' });
      this.wordsAt = -Infinity;
      if (over) this.voice.cut();
      const asked = this.hurt, line = asked.hear(mine);
      if (this.hurt === asked) this.ownWords(line); // else another question has come up in its place, and has said its own line
      return;
    }
    if (!this.room && this.session.stillFrom === null && !parseHeard(mine)) mine = this.due(mine) ?? mine;
    if (!isDialogue(mine, confidence) && !STOP.test(normal(mine)) && !(/^\d$/.test(normal(mine)) && !(confidence > 0 && confidence < MIN_CONFIDENCE))) return keep('noise'); // "2" is how Chrome may write "two"
    this.wordsAt = t;
    this.last = { ...this.last, heard: mine, heardAt: t, saidIsNewer: false };
    const pass = moveNow(this.session, t) && moveSays(mine); // a gentle move is on: "skip" is about that, not about the rest
    if (pass && !(this.limits.open || this.asking)) {
      this.play(pass === 'off' ? movesOff(this.session) : skipMove(this.session));
      return keep('move');
    }
    const still = this.session.stillFrom !== null;
    const at = this.moment();
    if (still && this.backAgain(mine, hint?.type)) return keep('resume');
    if (!still) this.session.alive(t);
    const answer = this.limits.open && (!this.room || !hint || ['yes', 'no', 'weight', 'number', 'unclear', 'heavier', 'lighter', 'log', 'back', 'undo'].includes(hint.type)) ? limitAnswer(mine, this.limits.open) : null;
    if (answer) {
      this.wordsAt = -Infinity;
      if (over) this.voice.cut();
      this.reply(this.limits.take(answer));
      return keep(`limit ${answer}`);
    }

    if (this.staysThere(mine)) {
      this.wordsAt = -Infinity;
      return keep('weight');
    }

    if (this.rest) this.rest.talked = true;
    if (this.mode === 'wrap' && this.wrapAnswer(mine)) return keep('end');
    if (this.mode === 'wrap' || (this.toldWhy(t) && !hint && !parseHeard(mine))) { // what should change, what went wrong: only told, nobody has to answer it
      this.askedWhy = null;
      keep('told');
      if (this.askWhy(mine, t)) return;
      this.add(mine);
      this.turn.tells = true;
      return;
    }
    if (this.eachIn(mine)) {
      this.wordsAt = -Infinity;
      if (over) this.cutOff();
      return keep('left');
    }
    const left = this.leftIn(mine); // 0 to 4 are commands by themselves
    if (left && left.n > 4 && (left.named || !this.tank?.quiet)) {
      this.wordsAt = -Infinity;
      tried(this.session, () => this.hadMore(left.n, left.remark));
      return keep('left');
    }
    if (left && left.n <= 4 && (left.named || left.range || !this.tank?.quiet) && !parseHeard(mine) && this.command({ type: 'log', rir: left.n }, mine)) { // two numbers to "how many more?": the lower of them, said back
      if (this.turn) this.turn.asked = true;
      this.wordsAt = -Infinity;
      return keep('left');
    }
    if (phase === 'ready' && this.checked(mine)) return keep('check');
    let cmd = hint ?? (this.room ? null : this.parsed(mine) ?? wholeLine(mine, at));
    if (!this.room && cmd && !parseHeard(mine) && this.tooSoon(cmd, mine, t)) cmd = null;
    this.beganAgain(cmd, mine);
    const itself = cmd;
    if (!this.turn && this.session.phase !== 'checkin') cmd = this.inPassing(cmd, mine);
    const part = Boolean(itself && !cmd); // the end of a remark: told, and it changes nothing
    if (this.turn && /\b(did|got|get|made|managed|hit|only|just)$/.test(normal(this.turn.texts.at(-1)))) { // "I got", a breath, "13x": one count in two lines
      const whole = parseHeard(`${this.turn.texts.at(-1)} ${mine}`);
      if (whole?.type === 'log' && whole.reps != null) {
        this.turn = null;
        cmd = whole;
      }
    }
    cmd = this.warmInTwo(mine) ?? cmd;
    if (this.turn && cmd) {
      if (['ready', 'skip', 'done'].includes(cmd.type) || (named && ORDERS.includes(cmd.type)) || (!this.getKey() && ONLY_TELLS.includes(cmd.type))) this.endTurn(); // "that was heavy ... okay, ready", "two left ... coach, pause": both count
      else if (!(((cmd.type === 'number' && cmd.n <= 4) || (cmd.type === 'log' && cmd.reps == null)) && this.owesLeft())) cmd = null; // "zero", in the middle of a story, while the screen asks for just that
    }
    if (cmd && ORDERS.includes(cmd.type)) this.orderedAt = t;
    if (cmd && this.command(cmd, mine)) {
      this.wordsAt = -Infinity; // handled: no pause to wait out
      this.story = null;
      if (over) this.cutOff();
      return keep(cmd.type);
    }
    if (!wantsIn(mine) && this.askWhy(mine, t)) return keep('told');
    if (!named && isPrivate(mine)) { // nor kept: the record leaves with a tap
      if (!this.room) this.reply(PRIVATE_LINE);
      return this.log.add('heard', { act: 'private' });
    }
    const told = this.session.phase !== 'set' && !this.turn && this.technique?.asks(mine) ? this.technique.answer(mine) ?? (this.getKey() ? null : NO_NOTE) : null; // the rest is when he asks
    if (told) {
      this.wordsAt = -Infinity;
      if (over) this.cutOff();
      this.talked = { text: mine, end };
      keep('technique', { note: told === NO_NOTE ? 'none' : 'found' });
      return this.reply(told, { stays: aboutThem(mine) });
    }
    if (this.session.phase === 'set' && !this.turn && wordsIn(mine) < TALK_WORDS && !DIRECT.test(normal(mine)) && !(!unsure && wantsIn(mine))) {
      this.aside = [...this.aside, mine].slice(-6);
      this.talked = { text: mine, end };
      return keep('aside');
    }
    keep('talk');
    this.talked = { text: mine, end };
    this.add(mine, unsure, named);
    if (part) this.turn.part = true;
  }

  /** The word it waits for, said another way or written down wrong (due-word.ts). */
  due(text: string): string|null {
    if (this.session.phase === 'rest' && holdsOn(text)) return 'hold on';
    const { phase, i } = this.session;
    const through = phase === 'set' && (this.through === i || this.setIsThrough());
    const waits = phase === 'rest' && (this.rest?.gate || this.session.view(this.now()).toGoSec <= HOLD_SEC);
    return dueWord(text, { due: through ? 'done' : waits || (phase === 'ready' && !this.checking && !this.hurt?.open) ? 'ready' : null, asked: this.nudged && through });
  }

  /** These words so far are just the one it waits for: "done" at the end of a set, "ready" before a lift that waits. Taken sooner than a sentence that may go on. */
  isDue(text: string) {
    const word = /^(?:im |i am )?(ready|done)$/.exec(normal(once(text, this.room)))?.[1], { phase } = this.session;
    return (word === 'done' && phase === 'set' && this.setCanEnd()) || (word === 'ready' && (phase === 'ready' || (phase === 'rest' && Boolean(this.rest?.gate))));
  }

  /** Has the count gone through every rep of the set on screen? */
  setIsThrough() {
    const { step } = this.session;
    if (goesOn(step)) return false; // it counts on past the number: only they know
    return this.counting() && (this.session.reached?.(0) ?? 0) >= step.reps * (step.side ? 2 : 1);
  }

  /** Is how many they had left still to be answered, asked aloud or on the screen after the last set? */
  owesLeft() {
    return this.session.pending !== null && (this.listensFor().length === 1 || this.session.phase === 'checkin');
  }

  /** Is this line for the coach, going by what has come in of it? Always, where nobody else is heard. */
  forMe(text, t = this.now()) {
    return !this.room || t - this.calledAt < NAME_MS || afterName(text) !== null || (this.wondering() && yesNo(text) !== null) || this.whoFor(text, t).to === 'coach';
  }

  /** Only an answer, just after the coach's own question: "two", "about three left", "yes". On a call it would come with more around it. */
  answering(text, t) {
    if (this.check?.asks && this.session.phase === 'ready' && !this.hurt?.open && usualIn(text)) return true; // nobody says a lift and its pounds by accident; one more may follow after a breath
    if (this.checking && !this.hurt?.open && (liftOnly(text) || askedBack(text))) return true;
    const left = this.leftIn(text);
    if (left && (left.named || left.range || (left.n > 4 && !this.tank.quiet))) return true;
    if (this.leftRows().length && eachLeft(text) && !(this.room && this.busy(t))) return true;
    if (this.checking && !this.hurt?.open && (startsLight(text) || (this.usual && thatsAll(text)) || usualNumber(text) || parseHeard(text)?.type === 'same')) return true; // the question names no lift, and people leave it out
    if (this.hurt?.open) return this.hurt.plain?.(text) ?? plainHurt(text); // alone on the screen, however long they think
    if (normal(text).split(' ').length > 4) return false;
    if (this.ending && t - this.ending < ENDING_MS && ['yes', 'no'].includes(parseHeard(text)?.type)) return true;
    if ((this.unsureRow(t) ?? this.countStands()) && !(this.room && this.busy(t)) && (this.room ? yesNo(text) : parseHeard(text)?.type) === 'yes') return true; // "Last set 10? reps" asks on the screen all rest long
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
    return t - (setAt ?? this.setAt) < ((this.session.leadIn ?? paceOf(step).getIn) + paceOf(step).rep) * 1000;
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
    this.turn ??= { texts: [], notes: [], unsure };
    if (!named) this.turn.loose = [...(this.turn.loose ?? []), text]; // said without its name
    this.turn.unsure &&= unsure;
    this.turn.texts.push(text);
    this.wordsAt = this.now();
  }

  /**
   * "End workout", however it was written down. What only sounds like it counts for less than the words: not as an answer once it has asked (those words again are a yes), not out of
   * other people's talk in the room, and not when it is the end of the coach's own line.
   */
  wholeEnd(text: string, t: number): string {
    const line = normal(text), since = (this.lineAt ?? t - 330 * wordsIn(text)) - this.earAt;
    if (END_APART.test(line) || (LOST_END.test(line) && since >= 0 && since < CUT_MS)) return 'end workout';
    return NEAR_END.test(line) && !this.ending && !(this.room && this.busy(t)) && !this.echo.lately(text) ? 'end workout' : text;
  }

  /**
   * "Make it", a breath, "make it 15": they began the same line again, so what stands open is only its first go and no story the order would be lost in.
   * An order, a word or two into it, and nothing else: how many they had left, how they are and what is private are weighed in the whole thought, and "don't" turns it round.
   */
  beganAgain(cmd: {type: string}|null, text: string) {
    const { texts = [], notes = [] } = this.turn ?? {}, line = normal(text);
    if (cmd && ORDERS.includes(cmd.type) && texts.length === 1 && !notes.length && wordsIn(texts[0]) < 3 && line.startsWith(`${normal(texts[0])} `) && !/^(not|dont|do not|never)\b/.test(line) && !isPrivate(text) && !aboutHealth(text)) this.turn = null;
  }

  /** The moment, in words, that a line is about. */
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
    if (turn.tells) {
      if (this.wanted(said, turn.unsure)) return;
      this.remember(said, W.WRITTEN_LINE);
      if (this.rest) this.rest.askAt = null;
      return void this.reply(W.WRITTEN_LINE);
    }
    if (turn.loose && isPrivate(turn.loose.join(' '))) { // a number said in two breaths
      this.log.keepBack(turn.loose);
      this.log.add('heard', { act: 'private' });
      texts = texts.filter((x) => !turn.loose.includes(x));
      said = texts.join(' ');
      if (!said) return;
    }
    if (this.wanted(said, turn.unsure, turn.part)) return;
    if (this.kept?.said === said) return void this.deliver(said, this.kept.reply, turn.notes);
    this.talk(said, turn.notes, turn.unsure, { ...turn, texts });
  }

  /**
   * A change of the weight or the reps somewhere in the thought: done, and said back with its number, or asked for where no number came. Never "got it" (Dec 30: asked four
   * times, answered every time, and nothing had changed). @param unsure it may have been for somebody else: then nothing changes @returns handled
   */
  wanted(said: string, unsure: boolean = false, part = false): boolean {
    if (unsure || !['ready', 'set', 'rest'].includes(this.session.phase) || this.mode !== 'lift') return false;
    const want = wantsIn(said) ?? (part ? null : wholeWeight(said)) ?? lastWords(said);
    if (!want) return false;
    if (want.type !== 'which') return this.inTheirWords(said, () => this.command(want, said));
    const line = this.whichLine(want.what);
    if (!line) return false;
    if (this.session.phase === 'set') this.whichDue = want.what; // nobody reads out a number under a weight: asked once it is down
    else this.reply(line, { which: true });
    return true;
  }

  /** Answer talk: Claude when there is a key. When there isn't, nothing is made up: a remark is kept and gets no word back, and what it can't do it says, with what it can. */
  talk(said, notes = [], unsure = false, parts = {}) {
    this.kept = null;
    if (this.rest) this.rest.askAt = null;
    const key = this.getKey();
    if (aboutHealth(said)) return void this.takesCare(notes); // it stays on the device
    if (key && !this.hush && this.spend.calls < MAX_CALLS) return void this.claude(key, said, notes, unsure, parts);
    if (key && !this.hush) this.once('ceiling', "That's my limit on chat for today. I'll still run the sets.");
    else if (!notes.length && !this.hush) {
      const line = this.unchanged(said) ?? (requests(said) && this.now() - this.cantAt > CANT_AGAIN_MS ? W.cantLine(said) : null);
      if (!line) return;
      this.cantAt = this.now();
      this.reply(line);
    }
  }

  /** Something about how they are, in a rest or a set: the next set waits for their word, however the clock stands. It doesn't start under somebody who has just said his shoulder hurts. */
  takesCare(notes = []) {
    const { phase } = this.session;
    if (phase === 'set') this.cares = true;
    if (phase === 'rest' && this.rest && this.waits) this.rest.cares = this.rest.gate = true;
    if (!notes.length && !this.hush) this.reply(phase === 'rest' && this.rest?.gate ? `${W.NOTED_LINE} It waits for you. ${W.READY}` : W.NOTED_LINE, { stays: true });
  }

  async claude(key, said, notes, unsure = false, { texts = [said], loose = [] }: { texts?: any; loose?: any } = {}) {
    const token: Loose = {};
    this.token = token;
    this.asking = { said, at: this.now() };
    this.spend.calls += 1;
    const row = this.lastWork();
    const aside = this.aside.filter((x) => !isPrivate(x) && !aboutHealth(x));
    const now = situation({ name: this.name, view: this.session.view(this.now()), log: this.session.log, kit: this.kit, weight: weightLine(this.session, row, this.kit, this.raised), aside, notes });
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
    if (this.talking() && !this.turn?.tells) {
      // they went on: hold this reply, and answer the whole thought once
      this.kept = { said, reply: { reply, error, why, unsure, from } };
      this.turn = { loose: [...loose, ...(this.turn?.loose ?? [])], unsure: unsure && (this.turn?.unsure ?? true), texts: [...texts, ...(this.turn?.texts ?? [])], notes: [...notes, ...(this.turn?.notes ?? [])] };
      return;
    }
    this.deliver(said, { reply, error, why, unsure, from }, notes, !lifting && this.session.phase === 'set');
  }

  /** Do what the answer's fields may do, then say its words. late: the next set has started, so say nothing; from: when it was asked. */
  deliver(said, { reply, error, why, unsure = false, from = Infinity }, notes = [], late = false) {
    this.kept = null;
    if (reply && this.orderedAt >= from) reply = { ...reply, act: 'none', weight: 'same', sets: reply.sets.map((s) => ({ ...s, reps: null })) }; // they gave an order since: it isn't done twice, nor undone
    if (this.room && this.hold(said, { reply, error, why, unsure, from }, notes)) return;
    if (!reply) {
      if (why && this.told.has(error)) return void this.reply(why); // asked again: silence would look like a coach that didn't hear
      if (why || error === 'key' || error === 'limit' || error === 'cap') return void this.once(error, `${why ?? WHY[error]} I'll keep running the sets.`);
      return void (late || this.reply(notes.length ? W.loggedLine(notes[0]) : 'No signal. I kept what you said.'));
    }
    this.aside = [];
    const closing = reply.act === 'done' && this.setCanEnd() && (!this.room || this.setIsDue(this.now(), HALF));
    const now = reply.sets.filter((s) => closing && s.n > this.session.log.length); // the numbers of the set this ends: there is no row for them yet
    for (const s of reply.sets) this.session.fix(s.n - 1, { reps: s.reps, rir: s.left === null ? null : Math.min(4, s.left) });
    const limit = reply.sets.some((s) => s.left !== null) ? this.limits.follow(this.lastWork()) : null;
    if (reply.sets.length) this.log.sets(this.session.log);
    let words = reply.say;
    if (limit) words = limit;
    else if (reply.weight !== 'same') words = this.inTheirWords(said, () => this.changeWeight(reply.weight, words)) ?? words;
    if (reply.act === 'more') this.session.addRest(MORE_SEC, this.now());
    if (reply.act === 'skip') this.skipLift(this.session.next?.ex);
    if (closing) this.play(this.session.done(this.now()));
    if (now.length) {
      this.session.fix(this.session.log.length - 1, { reps: now[0].reps, rir: now[0].left === null ? null : Math.min(4, now[0].left) });
      this.log.sets(this.session.log);
    }
    this.remember(said, words);
    if (words && !late) this.reply(words, { stays: true }); // it may say again what they told Claude
  }

  /** What goes along with the next question. A line with a number or a code in it goes once at most, with "coach" before it. */
  remember(said, reply) {
    if (isPrivate(said)) return;
    this.history = [...this.history, { said, reply }].slice(-KEEP);
  }

  /* ---------- speaking ---------- */

  /** A line of the walk-through: waits for a gap, and is dropped once its moment has passed. from: not before then (land.ts). */
  cue(line: () => string, o: {ahead?: boolean, from?: () => number, [more: string]: unknown} = {}) {
    const at = `${this.session.i}${this.session.phase}`;
    this.queue.push({ ...o, line, kind: 'cue', ok: () => at === `${this.session.i}${this.session.phase}` });
  }

  /** An answer: the newest wins. @param o passing: the coach's own word, not an answer, so it doesn't stay up; whose: it only asks whose words those were, and the rest's clock runs on; asks: a bare answer to it counts (answering) */
  reply(text: string, { passing = false, asks = false, whose = false, which = false, other = false, stays = false }: {passing?: boolean, asks?: boolean; whose?: boolean; which?: boolean; other?: boolean; stays?: boolean } = {}) {
    this.queue = [{ line: () => text, kind: 'reply', passing, stays, ...(passing && { fresh: FRESH_MS }), asks, whose, which, other, ok: () => true, ...(asks && { open: () => this.wantReps }) }, ...this.queue.filter((q) => q.kind !== 'reply' && !(q.again && (this.limits.open || text.endsWith('?'))))]; // before a call they talked over, and nothing comes between a question and its answer
  }

  /** One thing the page has to say (behind, and the ways out): after what is being said, and once they have landed; it stays up like an answer. */
  tell(text, { which = false }: { which?: boolean } = {}) {
    this.queue.push({ kind: 'reply', which, from: () => (this.rest ? this.rest.at + this.rest.land : 0), line: () => text, ok: () => this.session.phase === 'rest' });
  }

  /** The last answer once more, by tap or by voice: they didn't catch it. @returns false: nothing to say again */
  repeat(): boolean {
    if (this.answer) this.reply(this.answer.text, { stays: this.answer.stays });
    return Boolean(this.answer);
  }

  once(id, text) {
    if (this.told.has(id)) return;
    this.told.add(id);
    this.reply(text);
  }

  /** The count, out loud on a lift where the screen is out of sight (out-of-sight.ts): one word, now or not at all. Never over its own words, and it isn't an answer or a line to repeat. */
  beat(text) {
    if (this.mode === 'off' || this.hush || this.session.phase !== 'set' || (this.voice.active() && this.saying && this.saying.kind !== 'cue')) return; // whoever talks in a set still wants the next number: with one left out they lose their place (Dec 30)
    if (this.voice.active() && this.saying) { // a line of the walk-through that ran into the count
      this.saying = null;
      this.voice.cut();
    }
    this.echo.said(text);
    this.log.add('spoke', { kind: 'count', text });
    this.voice.say(text);
  }

  /** A side or the whole set is counted through: what to do with the weights now (out-of-sight.ts sayAfter), once the number has been said. */
  after(lines) {
    if (this.mode === 'off' || this.hush) return;
    const { i } = this.session;
    if (!this.session.step.side) this.through = i; // one arm counted through is only half
    for (const text of lines) this.queue.push({ kind: 'reply', passing: true, line: () => text, ok: () => this.session.phase === 'set' && this.session.i === i });
  }

  /**
   * That they may go on past the number, said once a workout, in the rest after the first set that stopped there. Not as a set ends: what they say right over our own
   * "keep going" would pass for the echo. Not before one: it held the first rep back. */
  mayGoOn(t) {
    const { step } = this.session;
    if (this.session.phase !== 'rest' || step.kind !== 'work' || this.owes(t) || t - this.askedAt < ANSWER_MS || this.toldWays || this.byTap || !this.counting() || goesOn(step)) return;
    this.cue(() => { this.toldWays = true; return 'Still easy at the last rep? Say keep going.'; });
  }

  /** "Keep going" at the end of a set, "other side" after one that went on (ends.ts). @param over it was speaking @returns taken */
  takesWay(text: string, over = false): boolean {
    if (this.session.phase !== 'set' || this.session.stillFrom !== null || this.limits.open || this.ending) return false;
    const ways = this.count('ways'), way = Array.isArray(ways) ? wayIn(text, ways, this.nudged) : null;
    if (way === null || !this.count(way)) return false;
    this.wordsAt = -Infinity; // handled: no pause to wait out
    if (over) this.cutOff();
    return true;
  }

  /** They go on past the number, by word or by tap: nobody asks whether the set is over, and "done" is never too soon. */
  wentOn() {
    Object.assign(this, { nudged: false, through: this.session.i });
    this.queue = this.queue.filter((q) => !q.passing);
  }

  /** The count is through and nobody has said done. */
  countedOut() {
    if (this.nudged || this.session.stillFrom !== null || this.now() - this.wordsAt < 5000) return;
    Object.assign(this, { nudged: true, nudgedAt: this.now() });
    this.through = this.session.i;
    this.reply(`That's ${this.session.step.reps}. ${this.saidDone && !this.deaf.why ? REST_NOW : this.sayDone()}`, { passing: true }); // once they know the word it isn't in ours: theirs, said over it, would pass for the echo
  }

  speak(item) {
    if (this.byTap) item = { ...item, text: item.text.replace(/\bSay ready\b/g, 'Press ready') }; // before the room's own words: "Tell me when you're set" is for one it hears
    if (this.room) item = { ...item, text: roomLine(item.text, this.toldWords) };
    this.saying = { ...item, at: this.now() };
    if (item.kind === 'ask' || item.asks) this.askedFrom = this.now();
    if (item.other) this.pairAskedAt = this.now() + 0.7 * speechMs(item.text); // its last words ask about the other lift
    if (item.which) {
      this.whichAt = this.now() + speechMs(item.text);
      if (this.rest?.askAt) this.rest.askAt = Math.max(this.rest.askAt, this.whichAt + BREATH_MS); // one question at a time
    }
    if (item.kind === 'reply' && !item.passing) this.repliedAt = this.now() + speechMs(item.text);
    this.last = { ...this.last, said: item.text, saidIsNewer: true };
    if (!item.own && item.kind === 'reply' && !item.passing) this.answer = { text: item.text, stays: item.stays, asked: this.last.heardAt > (this.answer?.at ?? 0) ? this.last.heard : '', at: this.now(), set: this.session.phase === 'set' ? this.session.i : null };
    this.echo.said(item.text);
    this.log.add('spoke', { kind: item.kind, text: item.own ? OWN : item.text, stays: item.stays }); // stays: on this device alone, also when the report goes (report-out.ts)
    this.voice.say(item.text);
  }

  /** Ask how it went, or open an easy subject, when it's time. */
  start(t) {
    const r = this.rest;
    if (this.wonder) return; // one question at a time: a yes to "Was that for me?" is for that one
    if (this.whyDue && this.asksWhy(t)) return;
    if (!r || this.hush || this.ending || this.hurt?.open || this.session.stillFrom !== null || !this.canHear || this.queue.length || this.asking || this.talking(t)) return;
    if ((this.hurried || this.denied) && !this.owes(t) && t >= this.quickBy && t - this.wordsAt > 3000) { // no answer: what is kept is said, and no second question about that set comes on top of it
      this.leftAt();
      r.askAt = null; // how many it was comes before how hard it was, and nobody answered that
      return;
    }
    if (r.askAt === null) return this.mayGoOn(t); // how it went comes first
    if (t >= r.askAt && t - this.wordsAt > 3000) {
      r.askAt = null;
      const tank = this.leftRows(), two = tank.length > 1;
      if (this.session.pending === null && !two) return void (tank.length && (this.tank = { at: t, rows: tank, quiet: true, pair: true })); // already told us; the other of a pair is asked on the screen
      const { step } = this.session;
      if (goesOn(step)) { // the count is what settles a guessed weight today, and an open set's next weight
        const row = this.session.log.at(-1);
        if (row?.toldReps) return; // the count on the screen stands only if this goes unanswered: it can't see when they stopped
        this.wantReps = true;
        this.queue.push({ kind: 'ask', asks: true, line: () => W.FIND_LINE, ok: () => this.session.phase !== 'set', open: () => this.wantReps });
        return;
      }
      if (step.quiet) return; // light on purpose: how much was left says nothing
      if (!checksGuess(step) && !two && (step.set !== 1 || (this.room && this.busy(t)))) return void (this.tank = { at: t, rows: tank.slice(-1), quiet: true }); // out loud once a lift, on the screen after every set (the owner, Dec 27: there was more in him, and nothing asked)
      const text = W.howLine(this.asked, two ? this.session.step : null);
      this.asked += 1;
      this.queue.push({ kind: 'ask', tank, line: () => text, ok: () => this.session.phase !== 'set', open: () => !two && this.session.pending !== null });
      this.remember('', text);
    }
  }

  /** Every quarter second. */
  tick() {
    if (this.mode === 'off') return;
    this.wentLighter();
    const t = this.now();
    const speaking = this.voice.active();
    if (!speaking) this.saying = null;
    if (this.room) this.listenAround(t, speaking);
    if (this.mode === 'lift') this.listensInVain(t, speaking);
    if (this.partial && t - this.wordsAt >= PARTIAL_MS) {
      const { text, over } = this.partial;
      this.heard(text, null, over);
      this.rescued = { text, at: t };
    }
    if (this.turn && !this.partial && t - this.wordsAt >= (this.turn.tells ? TELLS_MS : TURN_MS)) this.endTurn();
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
      Object.assign(this, { nudged: true, nudgedAt: t });
      this.reply(`Still going? ${this.sayDone()}`, { passing: true });
    }
    for (const q of this.queue) q.since ??= t;
    if (!speaking && (!this.talking(t) || this.queue[0]?.through)) {
      this.queue = this.queue.filter((q) => q.ok() && !(q.fresh && t - Math.max(q.since, q.from?.() ?? 0) > q.fresh));
      const [q] = this.queue.splice(this.queue.findIndex((x) => !(x.from?.() > t) && !((this.owes(t) || (this.ending && t - this.ending < ANSWER_MS)) && x.kind === 'cue')) >>> 0, 1); // from: not before then
      if (q?.all) this.askedAll = true; // on the screen from when it is heard: the way the weights come down has it until then
      if (q?.all) { // asked later, so the time to answer it runs from now, and the next question waits for it
        this.quickBy = Math.max(this.quickBy, t + 2 * BREATH_MS);
        if (this.rest?.askAt) this.rest.askAt = Math.max(this.rest.askAt, this.quickBy);
      }
      if (q?.tank) this.tank = { at: t, rows: q.tank }; // on the screen from when it is heard
      const text = q && this.upFirst(this.locksToo(q, q.line()), q).replace(/\s+/g, ' ').trim();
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

  /** Nothing starts over them: the rest waits while they talk or set up. */
  keepClock(t, speaking) {
    const r = this.rest;
    if (!r || this.session.phase !== 'rest') return;
    const { next } = this.session;
    const dial = this.redial(next);
    if (dial !== r.dial) { // a weight picked, or put back, since the rest began
      r.dial = dial;
      if (this.afterGear === 'hold') r.gate ||= Boolean(dial); // never the other way: a weight said, or put back, starts no set
    }
    const called = r.headed === this.session.i + 1; // the ten-second call is out: from here the clock runs, whoever talks
    const theirs = Boolean(this.getKey()) && (this.room && (this.busy(t) || this.wonder) ? Boolean(this.turn) : this.talking(t)); // in talk with Claude. Without it nobody answers, and a clock that stands for a remark is one they can't count on (Dec 30)
    const asksIt = this.ending || this.limits.open?.at === this.session.i || this.wonder?.cmd?.type === 'pause'; // an open question whose answer changes what comes next, or whether it comes
    const claude = Boolean(this.getKey()) && (theirs || this.asking); // an answer is on its way: it is heard before anything starts
    const story = this.session.view(t).toGoSec <= HOLD_SEC && !r.gate && (this.midStory(t) || (called && this.talking(t) && this.queue.some((q) => q.calls))); // whoever is in the middle of a story hasn't heard that a set is coming (Dec 30: five reps were counted without him)
    const busy = asksIt || claude || !called && (theirs || this.asking || this.owes(t) || (speaking && this.saying?.kind !== 'cue' && !this.saying?.whose) || this.queue.some((q) => q.kind !== 'cue' && !q.whose)); // "Was that for me?" is no talk with them: likely it was somebody else
    if (r.still) this.session.stand(t, Math.max(r.still.left, HOLD_SEC - 3)); // "wait"
    const waiting = r.gate; // for as long as it takes: a set that starts to an empty room is a wrong set
    const low = Boolean(r.still) || this.session.view(t).toGoSec <= HOLD_SEC;
    if (low && (busy || waiting)) r.held += t - r.heldAt;
    r.heldAt = t;
    r.waiting = Boolean(low && (waiting || busy || story));
    r.story = Boolean(story);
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
    if (story) { // however long it takes, and then the call comes again, whole, with its ten seconds
      this.queue = this.queue.filter((q) => q.kind !== 'cue');
      Object.assign(r, { headed: null, due: false });
      this.session.hold(t, HOLD_SEC);
      r.storyAt ??= t;
      if (t - r.storyAt > STORY_MAX_MS) Object.assign(r, { gate: true, nudged: true, through: true });
    }
    if (!speaking && !this.session.leadSec && this.holdsCount(t)) this.session.hold(t, TALK_SEC); // nothing beeps over their words
    if (busy && (r.held < HOLD_MAX_MS || this.turn?.tells)) this.session.hold(t, TALK_SEC); // and once it is answered, no longer than after any other talk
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
    if (this.session.phase !== 'checkin' || !r?.last || this.hurt?.open) return;
    r.quietAt ??= t;
    if (t - r.quietAt > (r.talked || this.session.pending === null ? 5000 : this.session.step.assume || this.session.step.quiet ? 8000 : 15000)) this.play(this.session.finish(t));
  }

  wrap() {
    this.mode = 'wrap';
    this.ending = 0;
    this.confirm = null;
    this.queue = [];
    this.turn = null;
    this.asking = null;
    this.token = null;
    this.wrapAt = this.now();
  }

  /** The workout is ending, by voice or by tap: a question about its last set gets no answer any more. Before anything is saved; the wrap-up says it. */
  closing() {
    this.lastKept = '';
    if (this.hurried || this.denied) this.leftAt();
  }

  /**
   * The summary is on screen. How hard it was is asked first and the goodbye is the last thing they hear: a question after it takes it back (Dec 26).
   * @param line what has to be said before anything else @param how where "how hard was it" and the reps of a set nobody answered for go (finish/page.ts); null: it isn't asked
   * @param bye the goodbye, worked out as it is said: a workout that isn't counted changes what comes next
   */
  finished(line: string, how: {rate: (n: number) => {kept: boolean}, rated: () => boolean, hurt?: () => void, open?: () => Loose|null, fix?: (i: number, reps: number, was?: import('./fix-talk.ts').Mend['fixed']['was']) => {next: number|null}|null, log?: () => {kind: string, ex: string, name?: string, set?: number, reps: number}[], look?: (ex: string) => void, lift?: () => string|null, not?: (on: boolean) => Promise<boolean>}|null = null, bye: (() => string)|null = null) {
    Object.assign(this, { how, mend: {} });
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

  /** After the workout: how hard it was, then "nope" ends it. @returns handled */
  wrapAnswer(text): boolean {
    const not = this.how?.not ? notCountedIn(text) : null;
    if (not !== null) { // nobody asks for it
      this.how.not(not).then((ok) => this.reply(`${!ok ? WORDS.fault : not ? WORDS.kept : WORDS.back} ${ok && not && this.bye ? this.goodbye() : W.WRAP_LINE}`)); // how hard it was isn't asked of one that doesn't count: what comes next is said
      return true;
    }
    if (this.how?.fix && this.fixes(text)) return true; // first: it names the set, where "I got eight" is about the one that is asked for
    const said = parseHeard(text), open = this.how?.open?.();
    if (open && said?.type === 'log' && said.reps != null) return this.puts(open.i, said.reps); // "I got eight": a bare number says how hard it was
    const hard = this.how && hardIn(text);
    if (hard) {
      const { kept } = this.how.rate(hard);
      if (this.mend.fixed) this.mend.fixed.at = -Infinity; // "no, nine" is about this number now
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
    return {
      usual: this.checking ? { told: this.usual ?? {} } : null, // "What do you usually lift?": asked, and what they have said so far
      rest: this.session.phase === 'rest' && this.mode === 'lift' ? this.rest?.at ?? null : null, // since when, or null: there is time to read then (mic-look.ts)
      coming: this.partial && !isPrivate(this.partial.text) ? this.partial.text : '', // what they are saying, as it comes in; a number or a code never stands on a screen
      secret: isPrivate(this.last.heard ?? ''),
      hearing: this.hearing && t - this.hearing.at < PARTIAL_MS ? this.hearing.text : '',
      again: t - this.missedAt < AGAIN_MS,
      state: this.mode === 'off' ? 'off' : this.voice.active() ? 'talking' : this.talking(t) ? 'hearing' : this.asking ? 'thinking' : 'listening',
      heard: this.last.heard,
      heardAt: this.last.heardAt ?? null, // a line that counted
      took: this.last.took !== false, // and did something: the screen says "Got" of nothing else
      deaf: this.deaf.why,
      readyAsk: this.standsAt !== null && Boolean(this.rest?.nudged) && !this.rest.through && this.deaf.last !== null && this.deaf.last <= this.standsAt, // asked twice for "ready", and in all that time not a sound: the button is there. Nobody says why: they may only be quiet
      first: this.session.phase === 'ready' && !this.hurt?.shows, // the warm-up has words of its own
      said: this.last.said,
      saidIsNewer: this.last.saidIsNewer,
      whose: this.wonder?.said && this.mode === 'lift' ? this.wonder.line : '', // "Was that for me?", out loud and not answered yet: in a set too
      answer: this.answer?.text ?? '',
      asked: this.answer?.asked ?? '',
      room: this.room,
      asks: this.wantReps && this.session.phase !== 'set', // still waiting for a count
      checking: Boolean(this.checking) && this.session.phase === 'ready', // "What do you usually lift?" is open: on the screen too
      inAll: Boolean(this.inAll) && this.wantReps && this.session.phase !== 'set',
      counting: this.wantReps && this.askedCount && this.session.phase !== 'set', // "How many did you get?": the screen asks the same
      all: this.hurried && !this.fewer && this.session.phase === 'rest', // "Did you get them all?": the screen asks that, not the next question too
      ask: this.openAsk(), // the same question on the screen, with its answers to tap
      setAsk: this.setAsk(),
      ending: Boolean(this.ending),
      sounding: t - (this.soundAt ?? -Infinity) < SOUND_MS, // a voice is coming in, whoever it is for
      passed: this.passed && t - this.passed.at < PASSED_MS && !(this.last.heardAt > this.passed.at) ? (this.passed.busy ? 'others' : 'theirs') : null, // heard, and left alone
      over: this.nudged && this.canHear && !this.deaf.why && this.session.stillFrom === null && this.session.phase === 'set', // counted through and no word yet: the word that ends it is on the screen
      gate: Boolean(this.rest?.gate) && this.session.phase === 'rest',
      story: Boolean(this.rest?.story) && this.session.phase === 'rest', // it stands still because they are still talking
      dial: Boolean(this.rest?.gate && this.rest.dial && this.seen.has(this.rest.ex)),
      byTap: this.byTap,
      still: this.session.phase === 'rest' ? this.rest?.still?.left ?? null : null, // they said "wait", with so many seconds on the clock
      waiting: Boolean(this.rest?.waiting) && this.session.phase === 'rest',
      wrap: this.mode === 'wrap',
      rating: this.mode === 'wrap' && Boolean(this.how) && !this.how.rated?.(), // it has just asked how hard: the screen asks that too, and what to change only after
    };
  }
}

Object.assign(Buddy.prototype, commands, gearCommands, asks, why, room, doubt, fixTalk);

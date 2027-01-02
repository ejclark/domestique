/**
 * The between-sets loop as a pure state machine on an injected clock, so
 * the page, the demo and the tests all run the same rules.
 *
 *   set ──Done──▶ rest (clock runs; reps-in-reserve check-in open) ──0 s──▶ set ...
 *                 last set ──Done──▶ checkin ──answer──▶ done
 *
 * Every method returns events ({type, ...}); words.ts turns each into what
 * is said, chimed and buzzed. Rest calls fire once each, on the way down:
 * "30 seconds" (rests of 45 s or more), a heads-up with the next set's
 * target at 10 s (rests over 20 s; a superset's short move already named
 * the next lift), then ticks at 3, 2, 1 and go. If the clock jumps past
 * several (a sleeping phone), only the latest is fired.
 */

import { EXERCISES } from './library.ts';
import { OVER_SEC } from './rest-flow.ts';
import { leftSec } from './pace.ts';
import { back, tried } from './step-back.ts';
import { keepMove } from './between.ts';
import type { RaiseAsked, Row, Step } from './shapes.ts';

/** Rest after a set whose superset partner was dropped (planner.ts ROUND_REST). */
const FULL_REST = 75;

export const REST_CALLS = { callSec: 30, headsUpSec: 10, ticks: 3 };

/**
 * A set still open after this long has most likely ended without a Done, or never begun: call the lifter back, then again
 * every AGAIN_SEC, three times in all. Our own numbers: a set of 12 takes about 40 s, one side at a time about twice that.
 */
export const LONG_SET = { sec: 90, sideSec: 150, againSec: 60, times: 1 };

/** For this set: a long one at the figure's pace (count.ts: 4 s a rep) is not a set left open. */
export const longSetSec = (step: Step) => Math.max(step.side ? LONG_SET.sideSec : LONG_SET.sec, step.reps * 4 * (step.side ? 2 : 1) + 45);

/**
 * Nobody has finished the set, or come back from the rest, for this long beyond the time it takes: the workout stands still
 * (view().still) until they do anything. Our own number: longer than a phone call answered on the bench, far shorter than
 * a walk away. The time it stood still is nobody's set, rest or change of lift.
 */
export const STILL_SEC = 360;

/** The page was gone only as long as loading it again takes (a newer version, ADR 0075): nobody left, so the rest just goes on. */
export const wasBrief = (now: number, savedAt: number) => now - savedAt < 8000;

/** The sets still to come once a lift is out of them: a superset partner left alone gets a whole rest in place of the short move, and nothing comes after the last. */
export const spaced = (steps: Step[]): Step[] => steps.map((s, k: number) => {
  if (k === steps.length - 1) return { ...s, restSec: 0 };
  return s.pair === 'A' && steps[k + 1].pair !== 'B' && s.restSec < FULL_REST ? { ...s, restSec: FULL_REST } : s;
});

/** A rest gives at least this much before the getting in starts, seconds. */
const REST_FIRST = 20;
/** Slow lowerings in a set, once the pull-ups run out: 5 seconds down each (sources.ts slow-lowers; three is our own number). */
export const LOWERS = 3;

/** How much of a rest is the getting in: the next set's own time for it, where nothing has to be set up. */
export function getInRest(from: Step|null, next: Step|null, getIn: (step: Step) => number, sec = from?.restSec ?? 0, done = false) {
  if (!from || !next || next.own || (from.ex === next.ex ? from.weight !== next.weight : !done)) return 0; // own: nothing counts them in, so the clock runs to its end; another lift only where it is `done` before: everything for it is out (the plan's minutes leave that half a minute as spare)
  const lead = getIn(next);
  return sec - lead >= REST_FIRST ? lead : 0;
}

/** From a spoken "ready" to the first rep, the 3, 2, 1 in it, seconds: whoever says it is in place, and fifteen was too long (Dec 30). Our own number; "wait" gives ten more. */
export const READY_SEC = 5;
/** This many reps short of the target by the page's count, and "done" gets the question. Someone faster than the count says yes twice, and is not asked again. */
const SHORT = 2;
/** From the last rep to "done": the weight goes down first (our own number). Too few is a rep to add; too many is a weight they never earned. */
export const PUT_DOWN_SEC = 6;
/** Nobody is taken to have done more reps than this on the count's word alone: it ran on while the weights were down (our own number; twice the plan's where that is more). */
const MOST_COUNTED = 30;

/** The time a set's reps need, both sides, at the pace the figure moves (card.ts). */
/** How many it was is known: no question is left on the row. */
/** What just happened in a workout, for whoever shows it or says it: its kind, the set it is about, and the numbers that go with it. */
export type Moment = {type: string, step?: Step|null, next?: Step|null, from?: Step|null, sec?: number, n?: number, ask?: boolean, move?: boolean, first?: boolean, asked?: boolean, ranOut?: boolean, inRest?: number};

/** What the day had for a set, kept when its weight is changed: the way back to it, and the most a lift held for what hurts goes to. */
const dayOf = (s: Step) => s.day ?? { weight: s.weight, told: Boolean(s.told) };
const told = (row: Row, reps: number) => { Object.assign(row, { reps: Math.max(0, reps), toldReps: true }); delete row.unsure; };
export const setMs = (step: Pick<Step, 'reps'|'side'|'tempo'>) => step.reps * (step.side ? 2 : 1) * (step.tempo ? 5000 : 4000);

export class Session {
  declare steps: Step[]; declare calls: typeof REST_CALLS; declare phase: string; declare i: number; declare log: Row[]; declare pending: number|null;
  declare shorts: Map<Row, number>; declare restEnd: number; declare restSec: number; declare fired: Set<string>;
  declare startedAt: number|null; declare endedAt: number|null; declare setAt: number|null; declare clocked: boolean; declare quick: boolean;
  declare reopened: number|null; declare countOf: (step: Step) => number|null; declare getIn: (step: Step) => number; declare waitsFor: () => boolean; declare joined: number;
  declare nextLead: number|null; declare leadIn: number|null; declare reached: ((lateSec: number) => number|null)|undefined; declare got: number|null; declare sures: number;
  declare sureOn: string|null; declare calledBack: number; declare calledAt: number; declare dropped: Step[]|null; declare chosen: Record<string, number>;
  declare sore: boolean; declare doubts: {unsureAt: number|null, lowered: Record<string, number>}; declare raised: Set<string>; declare limits: RaiseAsked[]; declare times: Pick<Row, 'wait'|'ready'|'go'|'away'>; declare awayMs: number; declare aliveAt: number;
  declare restAt: number; declare taught?: unknown; declare trying?: boolean; declare stillFrom: number|null; declare asked: boolean; declare moves: any[]; declare warmUp: any;
  declare trail: any[]; declare undone: any[]; declare page: any;
  /**
   * @param steps from planner.buildSteps
   */
  constructor(steps: Step[], { calls = REST_CALLS }: {calls?: typeof REST_CALLS} = {}) {
    this.steps = steps;
    this.calls = calls;
    this.phase = 'ready';
    this.i = 0;
    this.log = [];
    this.pending = null; // index in log awaiting a reps-in-reserve answer
    this.shorts = new Map(); // sets kept as so many short of the plan: the row, and how many (short-set.ts)
    this.restEnd = 0;
    this.restSec = 0;
    this.fired = new Set();
    this.startedAt = null;
    this.endedAt = null;
    this.setAt = null; // when the set on screen began
    this.clocked = false;
    this.quick = false;
    this.reopened = null; // the set the page was closed on, and opened again: how far it got nobody knows
    this.countOf = () => null; // the reps on the page's own count, for an open set nobody gave a number for
    this.getIn = () => 0; // seconds before a set's first rep, where the page counts the reps (count.ts): no part of how long the reps took
    this.waitsFor = () => false; // does this rest wait for "ready"? Then nothing of it is the getting in: that is over when they say so
    this.joined = 0; // seconds of getting in put on the clock of a short move between two paired lifts, so that it is one clock too
    this.nextLead = null; // they said "ready": the next set begins this soon
    this.leadIn = null; // and this one did
    this.reached = undefined; // () => whole reps, both sides, on the page's count by now; null: it can't say
    this.got = null; // the reps the count had reached when they said done, while `quick`
    this.sures = 0; // "yes, all of them", said this often in a row on one lift: quick at squats says nothing about the bench
    this.sureOn = null;
    this.calledBack = 0;
    this.calledAt = 0;
    this.dropped = null; // the plan as it was before a lift was skipped, while Undo can still bring it back
    this.chosen = {}; // the lifts whose next weight was picked by hand or voice since their last set, each with the set it was picked during, or -1
    this.sore = false; // something hurts today, told before it or during it: no weight comes back up by itself (progression.ts heldToday)
    this.doubts = { unsureAt: null, lowered: {} }; // when something unsure was last said, and when a lift last went down (buddy-doubt.ts): kept through a reload
    this.raised = new Set(); // lifts that already went up a step today (buddy-plan.ts), by voice or by tap
    this.limits = []; // what was asked about a raise and what they answered (limits-live.ts)
    this.times = {}; // of the set to come, kept with it once done: wait (a lift not done yet began to be set up), ready (they said so), go (GO was called)
    this.awayMs = 0; // the page was closed (open-lift.ts), or the workout stood still, this long in the middle of it
    this.aliveAt = -Infinity; // the last sign of them: a tap, or a word to the coach
    this.restAt = 0; // when the rest on screen began
    this.stillFrom = null; // it stands still, and this is when it should have moved on
    this.asked = false; // they asked for that: "pause"
    this.moves = []; // the gentle moves in the rests so far (between.ts), the one going on last
    this.warmUp = null; // 'done' or 'skipped' (warm-up.ts)
    this.trail = []; // how it stood before each thing they did (step-back.ts), the newest last
    this.undone = []; // sets taken off the list again: kept, never counted
    this.page = null; // { keep, put }: what the page holds that a step back has to put back as well (a swapped lift)
  }

  /** "Back": the last thing they did, undone. */
  back(now: number) {
    return back(this, now);
  }

  /** Everything it takes to carry on after the page has closed, as plain data. */
  snapshot() {
    const { sore, doubts, steps, phase, i, log, pending, startedAt, awayMs, dropped, chosen, raised, taught, limits, times, stillFrom, asked, quick, got, restSec, restEnd, restAt, moves, warmUp, joined } = this;
    return { sore, doubts, ...(this.undone.length && { undone: this.undone }), steps, phase, i, log, pending, startedAt, awayMs, dropped, chosen, ...(moves.length && { moves: structuredClone(moves) }), ...(warmUp && { warmUp }), raised: [...raised], ...(taught ? { taught } : null), limits, times, stillFrom, ...(asked && { asked }), ...(quick && { short: { got } }), ...(phase === 'rest' && { restSec, restEnd, restAt, ...(joined && { joined }) }) };
  }

  /**
   * A workout the page closed on, back where it was. A rest starts over at `restSec`: whoever comes back has to find
   * the weights first. */
  static restore(data: ReturnType<Session['snapshot']>, { now, savedAt, restSec = 30 }: {now: number, savedAt: number, restSec?: number}) {
    const s = new Session(data.steps);
    Object.assign(s, { phase: data.phase, i: data.i, log: data.log, pending: data.pending, startedAt: data.startedAt, awayMs: data.awayMs ?? 0, dropped: data.dropped ?? null, undone: data.undone ?? [], taught: data.taught ?? null, chosen: typeof data.chosen === 'string' ? { [data.chosen]: -1 } : data.chosen ?? {}, // one lift's name, before a pair could have two
       sore: Boolean(data.sore), doubts: data.doubts ?? s.doubts, raised: new Set(data.raised), moves: data.moves ?? [], warmUp: data.warmUp ?? null, limits: data.limits ?? [], times: data.times ?? {} });
    if (s.phase === 'set') s.reopened = s.i;
    if (data.short) Object.assign(s, data.short, { quick: true }); // "did you get them all?" is still open
    s.gone(Math.max(0, now - (data.stillFrom ?? savedAt))); // it may have stood still before it closed
    s.restAt = s.aliveAt = now; // that time is counted: not once more when they carry on
    if (s.phase === 'rest') Object.assign(s, { restSec, restEnd: now + restSec * 1000 });
    if (s.phase === 'rest' && data.restEnd && wasBrief(now, savedAt)) Object.assign(s, { joined: data.joined ?? 0, restSec: data.restSec, restEnd: Math.max(data.restEnd, now + 10000) }); // with room for the ten-second call
    keepMove(s, data.restAt, now, wasBrief(now, savedAt));
    if (data.stillFrom != null && wasBrief(now, savedAt)) s.staysStill(data, now);
    return s;
  }

  /**
   * It stood still as the page went, and the page only loaded again: nobody came back, so it goes on standing still. A rest they
   * paused keeps the time it had. A paused set is one nobody finished: the page's count is gone, so it starts its own time over.
   */
  staysStill({ asked, stillFrom, restSec, restEnd }: { asked?: boolean, stillFrom: number|null, restSec?: number, restEnd?: number }, now: number) {
    this.stillFrom = now;
    this.asked = Boolean(asked) && this.phase !== 'set';
    if (this.asked && this.phase === 'rest') Object.assign(this, { restSec, restEnd: now + Math.max(0, (restEnd ?? 0) - (stillFrom ?? 0)) });
  }

  /**
   * One clock before a set they only have to repeat: the last seconds of the rest are the ones to get in, so the rest it told them ends
   * on the first rep, not on another countdown (Dec 30). A new weight or a lift not done yet keeps the whole rest: the dials and the bench
   * come first, and where they can say so it waits for "ready".
   */
  get leadSec() {
    if (this.phase !== 'rest' || this.waitsFor() || !this.doneBefore) return 0;
    return this.joined || (this.sameWeight ? getInRest(this.step, this.next, this.getIn, this.restSec, true) : 0);
  }

  /** Is the lift ahead at the weight it was last done with? */
  get sameWeight() {
    return this.log.findLast((r) => r.ex === this.next?.ex)?.weight === this.next?.weight;
  }

  /** Was the lift ahead done before in this workout, so that only its dials can be new? */
  get doneBefore() {
    return this.log.some((r) => r.ex === this.next?.ex);
  }

  /** The clock of a rest that begins: as long as was said, and where that is too short to hold the way over and the getting in, just long enough for both (Dec 31: a rest of 25 seconds ran out and a second countdown began). */
  restClock(sec: number, now: number) {
    const { next } = this, lead = next && this.doneBefore && !next.own ? this.getIn(next) : 0;
    this.joined = sec > 0 && sec - lead < REST_FIRST ? lead : 0;
    this.restSec = this.joined ? Math.max(sec, this.joined + OVER_SEC) : sec; // the getting in is part of it, not on top of it: another muscle rests
    this.restAt = now;
    this.restEnd = now + this.restSec * 1000;
  }

  /** Is this rest long enough for the ten-second call? */
  get callsAhead() {
    return this.restSec - this.leadSec > this.calls.headsUpSec * 2;
  }

  /** Seconds until the next set comes on, which is `leadSec` before the rest it told them is over. */
  toGo(now: number) {
    return (this.restEnd - now) / 1000 - this.leadSec;
  }

  get step(): Step|null {
    return this.steps[this.i] ?? null;
  }

  get next(): Step|null {
    return this.steps[this.i + 1] ?? null;
  }

  /** The set under way goes by the figure's 'count' or at their 'own' pace (main.ts); kept with the set, since the first is the harder one. */
  by: 'count'|'own'|null = null;

  /** Start the first set. */
  start(now: number): Moment[] {
    this.startedAt = now;
    this.phase = 'set';
    this.times.go = now;
    this.begun(now);
    return [{ type: 'set-start', step: this.step, first: true }];
  }

  /** A set begins (or is gone back to): its own clock starts over. */
  begun(now: number|null = null) {
    this.setAt = now;
    this.clocked = now !== null; // gone back to, or restored: how long it has taken isn't known
    this.quick = false;
    this.calledBack = 0;
    this.leadIn = this.nextLead;
    this.nextLead = null;
  }

  /** Since when has nothing happened that should have, or null: the set's reps are long done, the rest long over. */
  overdue(now: number) {
    const due = this.phase === 'set' ? (this.setAt ?? now) + (this.step ? setMs(this.step) : 0) : this.phase === 'rest' ? this.restAt + this.restSec * 1000 : this.phase === 'checkin' ? this.log.at(-1)?.t ?? now : now;
    const from = Math.max(due, this.aliveAt);
    return now - from >= STILL_SEC * 1000 ? from : null;
  }

  /** This much of the clock was nobody's: the workout's time and the times kept with the set to come leave it out. */
  gone(ms: number) {
    this.awayMs += ms;
    for (const k of ['wait', 'ready', 'go'] as const) { const at = this.times[k]; if (at) this.times[k] = at + ms; }
    if (ms >= 8000) this.times.away = (this.times.away ?? 0) + Math.round(ms / 1000); // seconds; kept with the set, for whoever reads the gap between two sets
  }

  /** A sign of them. Ends a workout standing still, where it was. @returns it was standing still */
  alive(now: number|null): boolean {
    if (now == null || !Number.isFinite(now)) return false;
    const from = this.stillFrom ?? this.overdue(now); // or a phone that slept through it
    if (from != null) {
      this.gone(now - from);
      if (this.asked) { // everything where it was
        for (const k of ['restEnd', 'restAt'] as const) this[k] = this[k] && this[k] + now - from;
        this.setAt = this.setAt && this.setAt + now - from;
      }
      else this.clocked = false;
    }
    this.stillFrom = null;
    this.asked = false;
    this.aliveAt = now;
    return from != null;
  }

  /** "Pause": every clock stops where it is, until they carry on. */
  pause(now: number): Moment[] {
    if (this.stillFrom != null || !['set', 'rest', 'checkin'].includes(this.phase)) return [];
    this.alive(now);
    this.stillFrom = now;
    this.asked = true;
    return [{ type: 'still', step: this.step, asked: true }];
  }

  /**
   * "Carry on": back where it was. After a pause they asked for, the rest has the time it had and the set goes on from its rep.
   * Otherwise a set starts its own time over, and a rest goes on waiting for them, with a moment to get back to it.
   */
  carryOn(now: number): Moment[] {
    const { asked } = this;
    if (!this.alive(now)) return [];
    if (asked) {
      this.hold(now, this.calls.headsUpSec);
      return [{ type: 'on', step: this.step }];
    }
    if (this.phase === 'rest') this.hold(now, this.calls.headsUpSec * 2);
    if (this.phase !== 'set') return [];
    this.begun(now);
    return [{ type: 'back', step: this.step }];
  }

  /** The set on screen has been open too long. */
  callBack(now: number): Moment[] {
    if (!this.step) return [];
    this.setAt ??= now;
    const first = longSetSec(this.step);
    if (this.calledBack >= LONG_SET.times || now - this.setAt < (first + this.calledBack * LONG_SET.againSec) * 1000) return [];
    if (this.calledBack && now - this.calledAt < LONG_SET.againSec * 1000) return []; // the phone slept through some: one call, not all of them
    this.calledBack += 1;
    this.calledAt = now;
    return [{ type: 'set-long', step: this.step }];
  }

  /** An open set's reps when no number came with it: the count on the screen, if it went past the plan's; short of it, silence means what it always does. */
  counted(step: Step, said: boolean) {
    const n = (said ? null : this.countOf(step)) ?? 0, most = Math.max(MOST_COUNTED, 2 * step.reps), past = n > step.reps && n <= most;
    return { ...(step.open && { open: true }), ...((past || n > most || (step.more && !said)) && { reps: past ? n : step.reps, byCount: true }) };
  }

  /** The time to say how many it was is over. What the count put there stays a question: it can't see when they stopped, and a "done" that comes late is no rep. Only a little past the number of an open set does it stand. */
  unspoken() {
    const row = this.log.at(-1), s = this.step;
    if (!row?.byCount || row.toldReps || s?.ex !== row.ex || s.set !== row.set) return;
    if (s.more || row.reps <= s.reps || row.reps > s.reps * 1.5) row.unsure = true;
  }

  /** They go on past this set's number: what it was is counted, and asked, as for an open one. */
  keepOn() {
    this.steps = this.steps.map((s, k) => (k === this.i ? { ...s, more: true } : s));
  }

  /** The set stood still for this long: they were reading how it is done. */
  slip(ms: number) {
    if (this.phase === 'set' && this.setAt != null) this.setAt += ms;
  }

  /**
   * Did they stop short? The page's count knows how far it got, less the time to put the weight down; with no count, a set done
   * in under a third of the time its reps need. A set the page was closed on has lost its count and its clock: always asked. @returns the reps the count had reached, 0 with no count; null: no reason to ask
   */
  shortBy(s: Step, now: number): number|null {
    if (s.kind !== 'work') return null;
    if (!this.clocked) return this.reopened === this.i ? 0 : null;
    const sec = (now - (this.setAt ?? 0)) / 1000 - this.getIn(s);
    const all = s.reps * (s.side ? 2 : 1);
    const pace = setMs(s) / 1000 / all;
    if (!this.getIn(s)) return sec < (all * pace) / 3 ? 0 : null;
    if (sec < (all * pace) / 3) return Math.max(0, Math.floor((sec - PUT_DOWN_SEC) / pace));
    if ((this.sures >= 2 && this.sureOn === s.ex) || sec >= all * pace) return null;
    const got = this.reached ? this.reached(PUT_DOWN_SEC) : Math.max(0, Math.floor((sec - PUT_DOWN_SEC) / pace));
    return got !== null && got <= all - SHORT ? got : null;
  }

  /**
   * The set on screen is finished. One that came too soon for its reps is a slip, or stopped short: it is logged as said, and
   * `quick` stays true until they answer (fix, adjust, sure) or the next set begins.
   * @param o counted: they said how many with it
   */
  done(now: number, { counted = false }: {counted?: boolean} = {}): Moment[] {
    const s = this.step;
    if (this.phase !== 'set' || !s) return [];
    this.alive(now);
    this.got = counted ? null : this.shortBy(s, now);
    this.quick = this.got !== null;
    this.dropped = null;
    if (this.picked(s.ex) && this.chosen[s.ex] !== this.i) this.choose(s.ex, null); // what was picked during this set is for the next one
    this.log.push({ kind: s.kind, ex: s.ex, name: s.name, load: s.load, set: s.set, of: s.of, reps: s.reps, weight: s.weight, rir: null, ...(s.assume && { aim: s.rir }), ...(s.lower && { lower: true }), ...((s.open || s.more) && this.counted(s, counted)), t: now, ...(this.by && { by: this.by }), ...(this.quick && s.kind === 'work' && { unsure: true }), ...this.times });
    this.times = this.next && !this.log.some((r) => r.ex === this.next?.ex) ? { wait: now } : {};
    const ask = s.kind === 'work';
    if (ask) this.pending = this.log.length - 1;
    if (!this.next) {
      if (!ask) return this.finish(now);
      this.phase = 'checkin';
      return [{ type: 'ask-last', step: s }];
    }
    this.phase = 'rest';
    this.restClock(s.restSec, now);
    this.fired = new Set();
    return [{ type: 'rest-start', step: s, next: this.next, sec: s.restSec, ask, move: this.next.ex !== s.ex }];
  }

  /**
   * Done by mistake: back to the set, as if it was never tapped. After a skipped lift, the lift comes back instead: one
   * dropped mid-set to that set, one dropped in a rest to the same rest.
   */
  undo(now = Date.now()): Moment[] {
    if (this.phase !== 'rest' && this.phase !== 'checkin') return [];
    this.alive(now);
    this.quick = false;
    if (this.dropped) {
      const midSet = this.step?.kind === 'skipped';
      this.steps = this.dropped;
      this.dropped = null;
      this.phase = midSet ? 'set' : 'rest';
      if (midSet) this.begun();
      else this.hold(now, FULL_REST);
      return [midSet ? { type: 'undone', step: this.step } : { type: 'lift-back', next: this.next }];
    }
    if (this.step?.kind === 'skipped') return []; // nothing left to bring back
    this.begun();
    const { wait, ready, go, away } = this.log.pop() ?? {} as Partial<Row>;
    this.times = { ...(wait && { wait }), ...(ready && { ready }), ...(go && { go }), ...(away && { away }) };
    this.pending = null;
    this.phase = 'set';
    return [{ type: 'undone', step: this.step }];
  }

  /** "Did you get them all?" Yes: the plan's reps stand. No answer: they stay on the row as a question (unsure). @param said it was a yes */
  sure(said: boolean = false) {
    if (said) this.vouch();
    const ex = this.log.at(-1)?.ex;
    if (said && this.quick && ex) {
      this.sures = this.sureOn === ex ? this.sures + 1 : 1;
      this.sureOn = ex;
    }
    this.quick = false;
  }

  /** The last set's reps are right as they stand. */
  vouch() {
    const row = this.log.at(-1);
    delete row?.unsure;
    delete row?.byCount; // somebody has said so
  }

  /** Reps left in the tank for the last set (0 to 4, 4 meaning 4 or more). How many it was is another question: a "10?" stays one (Dec 30). */
  rir(n: number, now: number): Moment[] {
    if (this.pending == null) return [];
    this.alive(now);
    this.log[this.pending].rir = Math.max(0, Math.min(4, n));
    if (n > 0) this.whole(this.log[this.pending]);
    this.pending = null;
    if (this.phase === 'checkin') return this.finish(now);
    return [{ type: 'rir-logged', n }];
  }

  /** A number came with it: whoever stops short now and then is asked again. */
  short() {
    if (this.quick) this.sures = 0;
    this.quick = false;
  }

  /** Correct the reps or weight of the set being checked in (or the last set). */
  adjust({ reps, weight }: {reps?: number|null, weight?: number|null}) {
    const row = this.log[this.pending ?? this.log.length - 1];
    if (!row) return;
    if (reps != null) told(row, reps), this.shorts.delete(row), this.ranOut(row);
    if (reps != null) this.short();
    if (weight != null) row.weight = Math.max(0, weight);
  }

  /** Move the clock on; fires rest calls and starts the next set at 0. */
  tick(now: number): Moment[] {
    if (this.stillFrom != null) return [];
    if (this.phase === 'set' || this.phase === 'rest') {
      this.stillFrom = this.overdue(now);
      if (this.stillFrom != null) return [{ type: 'still', step: this.step }];
    }
    if (this.phase === 'set') return this.callBack(now);
    if (this.phase !== 'rest') return [];
    const left = this.toGo(now) * 1000;
    const { callSec, headsUpSec, ticks } = this.calls;
    const marks: [string, number][] = [];
    const { leadSec } = this;
    if (this.restSec - leadSec >= callSec + 15) marks.push(['call', callSec]);
    if (this.callsAhead) marks.push(['heads-up', headsUpSec]);
    for (let n = ticks; n >= 1; n--) marks.push([`tick-${n}`, n]);
    if (left <= 0) {
      for (const [k] of marks) this.fired.add(k);
      return tried(this, () => this.go(now, true, leadSec)); // the clock can be too soon as well: there is a way back from that too
    }
    let latest: { k: string, sec: number } | null = null;
    for (const [k, sec] of marks) {
      if (left <= sec * 1000 && !this.fired.has(k)) {
        this.fired.add(k);
        latest = { k, sec };
      }
    }
    if (!latest) return [];
    if (latest.k === 'call') return [{ type: 'rest-call', sec: latest.sec }];
    if (latest.k === 'heads-up') return [{ type: 'heads-up', next: this.next, sec: latest.sec + leadSec }];
    return [{ type: 'tick', n: latest.sec }];
  }

  /** Rest is over: the next set is on. ranOut: the clock got there by itself, so nobody is standing at the screen. inRest: that many seconds of the rest are still on the clock, and the count goes on from them. */
  go(now: number|null = null, ranOut = false, inRest = 0): Moment[] {
    this.unspoken();
    this.i += 1;
    if (now) this.times.go = now;
    this.dropped = null;
    this.phase = 'set';
    this.begun(now);
    return [{ type: 'go', step: this.step, from: this.steps[this.i - 1], ranOut, inRest }];
  }

  /** Add time to the rest. */
  addRest(sec: number, now: number): Moment[] {
    if (this.phase !== 'rest') return [];
    this.alive(now);
    this.restEnd += sec * 1000;
    this.restSec += sec;
    const left = this.toGo(now) * 1000;
    const at: Record<string, number> = { call: this.calls.callSec, 'heads-up': this.calls.headsUpSec };
    for (const k of [...this.fired]) if (left > (at[k] ?? Number(k.slice(5))) * 1000) this.fired.delete(k);
    return [{ type: 'rest-added', sec }];
  }

  /**
   * Keep at least this much rest on the clock while the lifter is talking or still setting up: the next set never
   * starts over them. Calls the clock had passed fire again on the way back down.
   */
  hold(now: number, sec: number) {
    if (this.phase !== 'rest' || this.asked || this.toGo(now) >= sec) return;
    this.restEnd = now + (sec + this.leadSec) * 1000;
    const at: Record<string, number> = { call: this.calls.callSec, 'heads-up': this.calls.headsUpSec };
    for (const k of [...this.fired]) if (sec > (at[k] ?? Number(k.slice(5)))) this.fired.delete(k);
  }

  /** The clock stands with this much on it, seconds, for as long as this is asked again. */
  stand(now: number, left: number) {
    if (this.phase === 'rest' && !this.asked) this.restEnd = now + (left + this.leadSec) * 1000;
  }

  /** What the lifter said about a logged set (its index in log), in any order and as often as they like. */
  fix(i: number, { reps = null, rir = null }: {reps?: number|null, rir?: number|null}) {
    const row = this.log[i];
    if (!row || row.kind !== 'work') return false;
    if (reps != null) told(row, reps), this.shorts.delete(row), this.ranOut(row);
    else if (rir != null && rir > 0) this.whole(row);
    if (reps != null && i === this.log.length - 1) this.short();
    if (rir != null) row.rir = Math.max(0, Math.min(4, rir));
    row.told = true;
    if (rir != null && this.pending === i) this.pending = null;
    return true;
  }

  /** The reps the plan had for a set that is done. */
  planned(row: Row) {
    return this.steps.find((x) => x.ex === row.ex && x.kind === row.kind && x.set === row.set)?.reps ?? row.reps;
  }

  /**
   * Set i ended so many reps before the plan's last one. A count somebody gave stays: it already says so. @returns the reps it is kept with; null: the count stays as it is
   */
  cutBy(i: number, n: number): number|null {
    const row = this.log[i];
    if (!row || (row.toldReps && !this.shorts.has(row))) return null;
    const reps = Math.max(0, this.planned(row) - n);
    told(row, reps);
    this.ranOut(row);
    this.shorts.set(row, n);
    return reps;
  }

  /** "Two left" after "one short": the set was whole after all. */
  whole(row: Row) {
    if (!this.shorts.delete(row)) return;
    row.reps = this.planned(row);
    delete row.toldReps;
    this.ranOut(row);
  }

  /** The reps of the warm-up just done, as they were told: kept with it, and counted for nothing. */
  warmedUp(reps: number): boolean {
    const row = this.log.at(-1);
    if (row?.kind !== 'warmup') return false;
    told(row, reps);
    return true;
  }

  /** This lift's next weight is theirs, not the plan's. @param during the set under way, for the one after it; -1: for the next; null: no longer */
  choose(ex: string, during: number|null) {
    const { [ex]: _, ...rest } = this.chosen;
    this.chosen = during === null ? rest : { ...rest, [ex]: during };
  }

  /** Did they pick this lift's next weight themselves? */
  picked(ex: string) {
    return Object.hasOwn(this.chosen, ex);
  }

  /**
   * A new weight for the working sets of a lift still to come; warm: what a warm-up set then weighs, by its number.
   * @param o now: the set under way too, for a lifter saying what is in their hands
   */
  setWeight(ex: string, weight: number, warm: ((set: number) => number)|null = null, { now = false }: {now?: boolean} = {}) {
    const from = this.phase === 'ready' || (now && this.phase === 'set') ? this.i : this.i + 1;
    this.choose(ex, this.phase === 'set' && !now ? this.i : -1);
    this.steps = this.steps.map((s, k) => {
      if (k < from || s.ex !== ex || s.fixed) return s;
      if (s.kind === 'work') return { ...s, weight, day: dayOf(s) }; // still a guess until it has been lifted: the program may still raise it
      return warm ? { ...s, weight: warm(s.set) } : s;
    });
  }

  /**
   * The weight and reps for the working sets of a lift still to come, as chosen between sets (next-load.ts). The range
   * shown stretches to hold the reps; what moves the lift up next time is still the day's own range.
   */
  setLoad(ex: string, weight: number, reps: number) {
    this.steps = this.steps.map((s, k) => {
      if (k <= this.i || s.ex !== ex || s.kind !== 'work') return s;
      const plan = s.plan ?? { reps: s.reps, low: s.low, high: s.high }; // as the day had it
      return { ...s, weight, day: dayOf(s), reps, low: Math.min(plan.low ?? reps, reps), high: Math.max(plan.high ?? reps, reps), plan };
    });
  }

  /** The working sets of a bodyweight lift still to come, done as slow lowerings: up on a chair, a slow way down, LOWERS of them, at their own pace. fell: the set that ran out of reps. @returns false: none left */
  lowerFrom(ex: string, { now = false, fell = null }: { now?: boolean; fell?: number|null } = {}): boolean {
    const mine = (s: Step, k: number) => k >= this.i + (now && this.phase === 'ready' ? 0 : 1) && s.ex === ex && s.kind === 'work' && !s.lower;
    if (!this.steps.some(mine)) return false;
    this.steps = this.steps.map((s, k) => (mine(s, k) ? { ...s, lower: true, own: true, was: { own: s.own, reps: s.reps, low: s.low, high: s.high, plan: s.plan }, ...(fell != null && { fell }), reps: LOWERS, low: LOWERS, high: LOWERS, plan: s.plan ?? { reps: s.reps, low: s.low, high: s.high } } : s));
    return true;
  }

  /** The reps of a set are known: under the fewest of the plan the sets after it are slow lowerings, and put right they are pull-ups again. Those asked for in words stay. */
  ranOut(row: Row) {
    if (row.kind !== 'work' || row.lower || !EXERCISES[row.ex]?.climbs) return;
    const x = this.steps.find((s) => s.ex === row.ex && s.kind === 'work' && s.set === row.set);
    if (x && row.reps < (x.plan?.low ?? x.low ?? 0)) return void this.lowerFrom(row.ex, { fell: row.set });
    this.steps = this.steps.map((s, k) => { if (k <= this.i || s.ex !== row.ex || s.fell !== row.set) return s; const { lower, fell, was, ...rest } = s; return { ...rest, ...was }; });
  }

  /** They said to stay at the weight this lift is put to: it is theirs from now on, and not for today (progression.ts heldToday). */
  stays(ex: string, on = true) {
    this.steps = this.steps.map((s) => (s.ex === ex ? { ...s, stays: on } : s));
  }

  /** It went down, and not surely for a light day (buddy-doubt.ts). */
  doubt(ex: string) {
    this.steps = this.steps.map((s) => (s.ex === ex ? { ...s, doubt: true } : s));
  }

  /** What hurts now holds these lifts for the rest of the day, as it would have from the start (hurt.ts dayWith): their weight is the most they go to. */
  holdLight(items: {ex: string, weight: number|null}[]) {
    for (const { ex, weight } of items) {
      if (weight != null && this.steps.slice(this.i + 1).some((s) => s.ex === ex && s.kind === 'work' && s.weight !== weight)) this.setWeight(ex, weight);
      this.steps = this.steps.map((s, k) => (k <= this.i || s.ex !== ex ? s : { ...s, light: true, asIs: s.asIs ?? true, day: undefined }));
    }
  }

  /** So many reps in the working sets of a lift still to come, at the weight each has. @param o now: the set on screen hasn't begun, so it counts too */
  aimReps(ex: string, reps: number, { now = false }: {now?: boolean} = {}) {
    this.steps = this.steps.map((s, k) => {
      if (k < this.i + (now ? 0 : 1) || s.ex !== ex || s.kind !== 'work') return s;
      const plan = s.plan ?? { reps: s.reps, low: s.low, high: s.high };
      return { ...s, reps, low: Math.min(plan.low ?? reps, reps), high: Math.max(plan.high ?? reps, reps), plan };
    });
  }

  /** Another day before the first set of this one: something hurts, so lifts went or got lighter (hurt.ts). */
  replan(steps: Step[]) {
    if (this.phase !== 'ready' || !steps.length) return;
    this.steps = steps;
    this.i = 0;
  }

  /** More sets after the last one, a whole rest later. @returns false: the last set is already down */
  addSets(steps: Step[]): boolean {
    if (!['ready', 'set', 'rest'].includes(this.phase) || !this.next) return false;
    this.steps = [...this.steps.slice(0, -1), ...this.steps.slice(-1).map((s) => ({ ...s, restSec: FULL_REST })), ...steps];
    this.dropped = null; // an Undo of a skipped lift would bring back a day without them
    return true;
  }

  /** Drop a lift's sets still to come. A superset partner left alone gets a whole rest instead of the short move. */
  skipLift(ex: string, now: number): Moment[] {
    this.alive(now);
    const later = this.steps.slice(this.i + 1);
    const keep = later.filter((s) => s.ex !== ex);
    if (keep.length === later.length) return [];
    const here = this.steps.slice(this.i, this.i + 1), alone = this.phase === 'set' ? spaced([...here, ...keep]) : [...here, ...spaced(keep)]; // the set under way has its rest still to come
    if (this.phase === 'rest') this.dropped ??= this.steps; // two skipped in one rest come back together
    this.steps = [...this.steps.slice(0, this.i), ...alone];
    if (this.phase !== 'rest') return [];
    if (!keep.length) {
      if (this.pending == null) return this.finish(now);
      this.phase = 'checkin';
      return [{ type: 'ask-last', step: this.step }];
    }
    this.restSec = Math.max(this.restSec, FULL_REST);
    this.hold(now, FULL_REST); // another lift to set up: a whole rest, however little was left
    return [];
  }

  /** Another lift takes the place of the one about to be set up (swap.ts). In a rest there is a whole one to set it up in. */
  swapLift(steps: Step[], now: number) {
    this.alive(now);
    this.dropped = null;
    this.steps = steps;
    if (this.phase !== 'rest') return;
    this.restSec = Math.max(this.restSec, FULL_REST);
    this.hold(now, FULL_REST);
  }

  /**
   * The lift on screen, dropped by a tap: the one resting for, or the one under way, whose unfinished set isn't logged.
   * Undo brings one under way back.
   */
  dropLift(now: number): Moment[] {
    if (this.phase === 'rest' && this.next) return this.skipLift(this.next.ex, now);
    if (this.phase !== 'set' && this.phase !== 'ready') return [];
    const here = this.step;
    if (!here) return [];
    const { ex } = here;
    const left = spaced(this.steps.slice(this.i + 1).filter((s) => s.ex !== ex));
    if (this.phase === 'ready') {
      if (left.length) this.steps = left;
      return [];
    }
    this.dropped = this.steps;
    this.pending = null;
    if (!left.length) return this.finish(now);
    this.steps = [...this.steps.slice(0, this.i), { ...here, kind: 'skipped', restSec: FULL_REST }, ...left];
    Object.assign(this, { phase: 'rest', restSec: FULL_REST, restAt: now, restEnd: now + FULL_REST * 1000, fired: new Set() });
    return [{ type: 'rest-start', step: this.step, next: this.next, sec: FULL_REST, ask: false, move: true }];
  }

  /** Cut the rest short. @param ready it was waiting for them to say so */
  skipRest(now: number|null = null, ready: boolean = false): Moment[] {
    if (this.phase !== 'rest') return [];
    this.alive(now);
    if (ready && now) this.times.ready = now;
    return this.go(now);
  }

  /** End the workout now (early or after the last check-in). */
  finish(now: number): Moment[] {
    if (this.phase === 'done') return [];
    this.alive(now);
    this.unspoken();
    this.phase = 'done';
    this.endedAt = now;
    this.pending = null;
    return [{ type: 'finished' }];
  }

  /** What the screen needs, at a moment. */
  view(at: number) {
    const now = (this.asked ? this.stillFrom : null) ?? at; // paused: every clock shows what it showed
    const work = this.steps.filter((s) => s.kind === 'work').length;
    return {
      phase: this.phase,
      step: this.step,
      next: this.next,
      restLeftSec: this.phase === 'rest' ? Math.max(0, Math.ceil((this.restEnd - now) / 1000)) : 0,
      restSec: this.restSec,
      toGoSec: this.phase === 'rest' ? Math.max(0, Math.ceil(this.toGo(now))) : 0, // until the set comes on: less than the clock shows where the get-in is part of the rest
      long: this.phase === 'set' && this.calledBack > 0,
      leftSec: leftSec(this, now),
      asked: this.asked, // they paused it themselves
      still: this.stillFrom != null, // nobody there: say so, with carryOn() and finish()
      quick: this.quick, // the set just logged came too soon: "All 10?"
      assumed: this.pending != null && this.log[this.pending].rir == null ? this.log[this.pending].aim ?? null : null, // [low, high] reps left it counts as while nothing is said: needs no answer
      asking: this.pending != null ? this.log[this.pending] : null,
      elapsedSec: this.startedAt == null ? 0 : Math.round(((this.endedAt ?? this.stillFrom ?? now) - this.startedAt - this.awayMs) / 1000),
      setsDone: this.log.filter((l) => l.kind === 'work').length,
      setsTotal: work,
    };
  }
}

/**
 * When the workout ends, and whether it is on time (ADR 0077). Pure, on an injected clock.
 *
 * The plan adds up every set at the figure's pace, every rest and every change of lift. As the workout goes on it learns how
 * much longer (or shorter) this lifter takes than the plan, and spreads that over what is left; one long stop counts once
 * and isn't expected again. Once two workouts are behind them, the plan itself has this lifter's own pace in it (ownPace). The time on screen moves in whole minutes and only when it is really wrong, so it can be trusted.
 *
 * The finish time at the first set is the promise. Well behind it, there is one offer, with what each way out does to the
 * finish time; it comes back only after slipping a lot more. No rest gets shorter unless they choose it.
 */
import { paceOf, switchSec } from './count.js';
import { getInRest, spaced } from './session.js';
import { buildSteps } from './planner.js';

/** Our own estimates, seconds: put the weight down and say so; turn the dials and move the bench for a new lift, on top of its rest. */
export const RACK = 5;
export const CHANGE = 30;
/** The time on screen holds still until it is this wrong: one that flips by a minute and back says nothing. */
export const MOVE_MS = 2 * 60000;
/** Behind by this much is worth a word, and by this much more is worth another. */
export const LATE_MIN = 4;
export const MORE_LATE_MIN = 5;
/** Within this of the promise is on pace. */
export const ON_PACE_MIN = 3;
/** Rests that can be cut go down to this and no lower (rest-interval: under a minute costs something). */
export const SHORT_REST = 60;
/** A choice has to give back at least this much. */
const WORTH_SEC = 90;
/** What one set, rest or change can teach about the next ones: an odd ten minutes says nothing about them. */
const MOST = { set: 30, rest: 30, change: 60 };
/** How much the plan is worth against what was seen: as much as this many of them. */
const PLAN_WEIGHT = 2;

/** One set from the clock's zero to "done". */
export const setSec = (s) => { const { rep, getIn } = paceOf(s); return getIn + s.reps * rep * (s.side ? 2 : 1) + (s.side ? switchSec(s.ex) : 0) + RACK; };
/** A rest as planned: up to where its set comes on, and the set's own time has the getting in. */
const restOf = (from, next) => from.restSec - getInRest(from, next, (s) => paceOf(s).getIn);
const isChange = (from, next) => Boolean(from && next && from.ex !== next.ex && next.set === 1 && next.pair !== 'B');

/** Seconds for a list of steps from its first set, by kind. @param before the step before the first */
function parts(steps         , before             = null) {
  const out = { set: 0, rest: 0, change: 0, sets: 0, rests: 0, changes: 0 };
  steps.forEach((s, k) => {
    out.set += setSec(s);
    out.sets += 1;
    if (steps[k + 1]) {
      out.rest += restOf(s, steps[k + 1]);
      out.rests += 1;
    }
    if (isChange(k ? steps[k - 1] : before, s)) {
      out.change += CHANGE;
      out.changes += 1;
    }
  });
  return out;
}
/** The whole workout as planned. own: what this lifter takes on top, from their last workouts (ownPace). */
export const planSec = (steps, own = null) => {
  const p = parts(steps);
  return p.set + p.rest + p.change + (own ? p.sets * own.set + (p.rests - p.changes) * own.rest + p.changes * own.change : 0);
};

/** The same in minutes, as every screen says it (ADR 0150). */
export const planMin = (steps, own = null) => Math.round(planSec(steps, own) / 60);

/** What supersets save on a workout, in minutes of the plan. */
export const supersetSaves = (workout, kit) => planMin(buildSteps(workout, { kit })) - planMin(buildSteps(workout, { kit, superset: true }));

/**
 * About how long a workout under way still takes, seconds: the rest on the clock, then every set, rest and change to come, at the
 * plan's pace. For the made-up workout, which learns nobody's pace; a real one has Pace.
 */
export function leftSec(session, now) {
  if (session.phase === 'done') return 0;
  const over = session.phase === 'rest' || session.phase === 'checkin';
  const to = session.steps.slice(session.i + (over ? 1 : 0));
  const p = parts(to, over ? session.step : null);
  const clock = session.phase === 'rest' && to[0] ? Math.max(0, (session.restEnd - now) / 1000 - getInRest(session.step, to[0], (s) => paceOf(s).getIn)) : 0; // the last of a rest is the next set's getting in, and counted there
  return clock + p.set + p.rest + p.change;
}

/** Their own pace counts once two workouts have one, and comes from the last three. Our own numbers. */
const OWN_FROM = 2;
const OWN_OF = 3;
/**
 * What a set, a rest and a change of lift take this lifter on top of the plan, seconds, from their last workouts; null while
 * there is too little to go on. Long stops are not in it: they are told after the workout, not planned for (Pace.spent).
 * @param sessions newest first, as saved */
export function ownPace(sessions         )                                                   {
  const last = sessions.filter((s) => s.spent?.set?.n && !(s.setsPlanned && s.setsDone < s.setsPlanned / 2)).slice(0, OWN_OF); // one stopped early says little
  if (last.length < OWN_FROM) return null;
  const of = (kind) => {
    const n = last.reduce((t, { spent }) => t + (spent[kind]?.n ?? 0), 0);
    return last.reduce((t, { spent }) => t + (spent[kind] ? spent[kind].n * spent[kind].each : 0), 0) / (n + PLAN_WEIGHT);
  };
  return { set: of('set'), rest: of('rest'), change: of('change') };
}

const minutes = (ms) => Math.round(ms / 60000);
const toMinute = (ms) => Math.ceil(ms / 60000 - 0.25) * 60000;

export class Pace {
                                                                                                                                  
                                                                                                   
  constructor(steps, now, own                             = null) {
    this.own = own;
    this.planned = planSec(steps, own); // seconds, as told at Start
    this.all = { set: [], rest: [], change: [] }; // each stretch, seconds past the plain plan
    this.stops = 0; // seconds past what a set, a rest or a change can take: something else was going on
    this.promise = now + this.planned * 1000;
    this.shown = toMinute(this.promise);
    this.seen = { set: { n: 0, over: 0 }, rest: { n: 0, over: 0 }, change: { n: 0, over: 0 } };
    this.at = null; // the stretch under way: { key, kind, since, plan }
    this.told = 0; // minutes behind at the last word about it
    this.up = null; // the offer on screen
    this.count = 0;
  }

  /** Not started yet: the promise is as if they began now. */
  hold(steps, now) {
    this.planned = planSec(steps, this.own);
    this.promise = now + this.planned * 1000;
    this.show(this.promise);
  }

  /** Put a finish time on screen, if it is far enough from the one there, or the minute it names is over. */
  show(t, now = -Infinity) {
    if (Math.abs(t - this.shown) >= MOVE_MS) this.shown = toMinute(t);
    else if (now - this.shown >= 60000) this.shown += MOVE_MS; // by no less than it ever moves
  }

  /** Look at where the workout is; learns from each stretch as it ends. */
  tick(session, now) {
    const { phase, i, step, next } = session;
    const key = `${phase}${i}`;
    if (this.at?.key !== key) {
      const was = this.at;
      if (was && was.i <= i) this.learn(was, now);
      if (phase === 'set') this.at = { key, i, kind: 'set', since: now, plan: setSec(step) };
      else if (phase === 'rest' && next) this.at = { key, i, kind: isChange(step, next) ? 'change' : 'rest', since: now, plan: restOf(step, next) + (isChange(step, next) ? CHANGE : 0) };
      else this.at = null;
    }
    const v = this.finish(session, now);
    this.show(v, now);
    if (phase !== 'rest') this.up = null;
  }

  learn({ kind, since, plan }, now) {
    const over = (now - since) / 1000 - plan;
    const s = this.seen[kind];
    const own = this.own?.[kind] ?? 0;
    s.n += 1;
    s.over += own + Math.max(-MOST[kind], Math.min(MOST[kind], over - own));
    this.all[kind].push(Math.round(over));
    this.stops += Math.max(0, over - MOST[kind]);
  }

  /** What each of a kind takes on top of the plan, for this lifter. */
  over(kind) {
    const s = this.seen[kind];
    return (s.over + (this.own?.[kind] ?? 0) * PLAN_WEIGHT) / (s.n + PLAN_WEIGHT);
  }

  /** What a finished workout keeps: the minutes it was planned at, what each kind of stretch took on top (the middle one, seconds), and the long stops, seconds. */
  spent() {
    const of = (kind, list = this.all[kind]) => ({ n: list.length, each: Math.min(MOST[kind], [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)] ?? 0) }); // past that it is a stop
    return { planned: Math.round(this.planned / 60), set: of('set'), rest: of('rest'), change: of('change'), stops: Math.round(this.stops) };
  }

  /** Seconds still to come after the stretch under way. */
  after(session, steps = session.steps) {
    const p = parts(steps.slice(session.i + 1), steps[session.i]);
    const set = session.phase === 'set' && steps[session.i + 1];
    // the rest after the set under way, and the change it may be; in a rest the change is part of the stretch under way
    const change = isChange(steps[session.i], steps[session.i + 1]);
    const extra = set ? restOf(steps[session.i], steps[session.i + 1]) + (change ? this.over('change') : this.over('rest')) : change ? -CHANGE - this.over('change') : 0;
    return p.set + p.rest + p.change + p.sets * this.over('set') + (p.rests - Math.max(0, p.changes - (change ? 1 : 0))) * this.over('rest') + p.changes * this.over('change') + (set && change ? -this.over('change') : 0) + extra;
  }

  /** When it ends, going on like this. */
  finish(session, now, steps = session.steps) {
    if (['done', 'checkin'].includes(session.phase)) return now;
    const { at } = this;
    const inIt = at ? Math.max(0, at.plan + this.over(at.kind) - (now - at.since) / 1000) : 0;
    const clock = session.phase === 'rest' ? Math.max(0, session.toGo(now)) : 0; // time they added counts
    return now + (Math.max(inIt, clock) + this.after(session, steps)) * 1000;
  }

  /** @returns behindMin below 0: early */
  view(session, now)                                      {
    return { doneAt: this.shown, behindMin: minutes(this.shown - toMinute(this.promise)) };
  }

  /** The ways to get time back from here, each with the finish time it leads to. */
  choices(session, now) {
    const base = this.finish(session, now);
    const save = (steps) => base - this.finish(session, now, steps);
    const out = [];
    const shorter = shortRests(session);
    if (save(shorter) >= WORTH_SEC * 1000) out.push({ id: 'rests', doneAt: toMinute(base - save(shorter)) });
    const last = withoutLast(session);
    if (last && save(last.steps) >= WORTH_SEC * 1000) out.push({ id: 'last', doneAt: toMinute(base - save(last.steps)), lift: last.lift });
    return out.length ? [...out, { id: 'keep', doneAt: toMinute(base) }].map((c) => ({ ...c, late: Math.max(0, minutes(c.doneAt - toMinute(this.promise))) })) : [];
  }

  /**
   * Well behind, in a rest: the ways out, once. Null when there is nothing to say.
   */
  offer(session, now) {
    if (this.up) return this.up;
    if (session.phase !== 'rest' || session.pending != null) return null;
    const { behindMin } = this.view(session, now);
    if (behindMin < LATE_MIN || (this.told && behindMin < this.told + MORE_LATE_MIN)) return null;
    const choices = this.choices(session, now);
    if (!choices.length) return null;
    this.told = behindMin;
    this.count += 1;
    this.up = { id: this.count, behindMin, choices };
    return this.up;
  }

  /** They chose. */
  choose(session, id                       , now) {
    if (id === 'rests') session.steps = shortRests(session);
    if (id === 'last') session.steps = withoutLast(session)?.steps ?? session.steps;
    this.up = null;
    this.shown = toMinute(this.finish(session, now));
    this.told = Math.max(this.told, 1, this.view(session, now).behindMin);
  }

  /** What an open workout keeps (open-lift.ts), as plain data. */
  keep() {
    const { promise, seen, told, planned, all, stops, own } = this;
    return { promise, seen, told, planned, all, stops, own };
  }

  /** An open workout, back. Only loaded again: the promise stands. Away for a while: a new one, from now. */
  static back(kept, session, now, { brief }) {
    const p = new Pace([], now, kept?.own ?? null);
    if (kept?.seen) p.seen = kept.seen;
    p.planned = kept?.planned ?? 0; // 0: opened before this was kept
    p.stops = kept?.stops ?? 0;
    if (kept?.all) p.all = kept.all;
    p.tick(session, now);
    if (brief && kept?.promise) Object.assign(p, { promise: kept.promise, told: kept.told ?? 0 });
    else p.promise = p.finish(session, now);
    p.shown = toMinute(p.finish(session, now));
    return p;
  }
}

/** The rests to come, none above a minute. The short ones and the one under way stay as they are. */
const shortRests = ({ steps, i }) => steps.map((s, k) => (k > i && s.restSec > SHORT_REST ? { ...s, restSec: SHORT_REST } : s));

/** The workout without its last lift, or null when that is the one they are on or about to do. */
function withoutLast({ steps, i }) {
  const last = steps.at(-1);
  if (!last || steps.slice(0, i + 2).some((s) => s.ex === last.ex)) return null;
  return { lift: last, steps: spaced(steps.filter((s) => s.ex !== last.ex)) }; // it may have been half of a pair
}

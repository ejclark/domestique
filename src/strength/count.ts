/**
 * Counting a set with the lifter (ADR 0077), as a pure clock. Every set runs the same four stretches, in the same order:
 *
 *   watch     nothing counts: time to pick up and get in (getInSec, the lift's own). The figure gets in too (live-ui.ts gettingIn)
 *   lead      3, 2, 1: the figure stands at the start of the rep
 *   follow    it moves at the rep's pace and the number goes from 0 to the target, one each time the weight is back
 *   finished  the figure stops and the number stays: that is the signal
 *
 * A lift done one side at a time has a `switch` in the middle, with its own 3, 2, 1. The count can't see anyone, so it
 * writes nothing down: "set done" still asks what was done. They can start it over, say the rep they are on, slow it, or
 * turn it off, and none of it changes the workout.
 *
 * A lift they know isn't counted (step.own, teach.ts): they lift at their own pace, the figure goes on showing the lift, and the
 * number stays the target. "Count" brings the four stretches back for that lift.
 */
import { moveFor } from './technique.ts';
import { wayIn } from './getin.ts';
import { repPhase } from './card.ts';
import { PUT_DOWN_SEC } from './session.ts';
import { goesOn } from './next-load.ts';

export const LEAD = 3;
/** "Go" is now: only a tick before it, seconds. */
const GO_SEC = 1;
/** "Wait", before the first rep or between two arms: this much more time, seconds (our own number). */
export const WAIT_SEC = 15;
/** The figure's pause at each end of a rep (card.ts repPhase). */
const HOLD = 0.5;
/** Said, heard and turned into words takes about this long: they are that much further than the number they said. */
const HEARD_SEC = 1;

/**
 * Seconds from "the set is on" to the first rep: ten to pick up and stand, and more where the way in has more to it (sit,
 * lie back, knees, press). Our own numbers. */
export function getInSec(ex: string) {
  const move = moveFor(ex);
  const steps = (move && wayIn(move)?.length - 1) || 0;
  return Math.max(10, 6 + 3 * steps);
}
/** The back foot goes up on the bench again, and the balance has to be found. */
const FOOT_UP = new Set(['rfe-split-squat', 'rfe-1half']);
/**
 * From one side's last rep to the other side's first, the 3, 2, 1 in it: long enough to change hands or feet. It was as long as getting in from nothing (20 s for
 * the row), and with a weight in hand that broke the set in two (Eric, Dec 27: it takes "a second or two"). "Ready" still starts it sooner, "start over" gives it back.
 */
export const switchSec = (ex) => (FOOT_UP.has(ex) ? 8 : 5);

/** One rep at the figure's pace, seconds. */
export const repSec = (ex) => {
  const t = moveFor(ex)?.tempo ?? { down: 2, up: 1 };
  return t.down + t.up + 2 * HOLD;
};
/**
 * One rep at their own pace, seconds: the figure's way down and up, without its stops. The way down is never the part that
 * gets shorter. Getting in is quicker too once the lift is known. Our own estimates; pace.ts then goes by
 * what this lifter really takes.
 */
export const ownRepSec = (ex) => repSec(ex) - 2 * HOLD;
const OWN_GET_IN = 2 / 3;
/** The two numbers a set is planned with. */
export const paceOf = (step: {ex?: string, own?: boolean}) => (step.own ? { rep: ownRepSec(step.ex), getIn: getInSec(step.ex) * OWN_GET_IN } : { rep: repSec(step.ex), getIn: getInSec(step.ex) });

/**
 * How far the rep is, 0 to 1: half on the way out and half on the way back, as far as the figure has moved. It is whole the
 * moment the number goes up. For the light that is to rise with the weights (ADR 0077). At their own pace only the way down counts: a beat to lower to, and
 * nothing on the way up, because nobody is counting. */
export function repDrawn(v: ReturnType<RepCount['view']>, ex) {
  if (!['follow', 'own'].includes(v.state)) return v.state === 'finished' ? 1 : 0;
  const { tempo, starts } = moveFor(ex) ?? { tempo: { down: 2, up: 1 } };
  if (v.state === 'own') return starts === 'bottom' ? ownDown(tempo.up + HOLD, tempo.down, v.at, ex) : ownDown(0, tempo.down, v.at, ex);
  const out = starts === 'bottom' ? tempo.up : tempo.down;
  const far = repPhase(tempo, v.at, starts) / 2;
  return v.at < out + HOLD ? far : 1 - far;
}

/** The mark's first half, drawn over a way down that starts at `from` seconds into the rep and kept for the stop after it; 0 on the way up. */
function ownDown(from, down, at, ex) {
  const into = (at % repSec(ex)) - from;
  return into <= 0 || into >= down + HOLD ? 0 : Math.min(1, into / down) / 2;
}

export class RepCount {
  declare ex: string; declare of: number; declare sides: any; declare slow: any; declare isOff: boolean; declare own: boolean;
  declare open: boolean; declare start: number; declare side: number; declare first: number; declare from: number;
  declare heldAt: any; declare more: boolean; declare past: boolean;
  /** @param o lead: seconds to the first rep; slow: 1.2 is a fifth slower */
  constructor(step: {ex: string, reps: number, side?: boolean; own?: boolean; set?: number; open?: boolean}, { now, lead = getInSec(step.ex), slow = 1 }: {now: number, lead?: number, slow?: number}) {
    Object.assign(this, { ex: step.ex, of: step.reps, sides: step.side ? 2 : 1, slow, isOff: false, own: Boolean(step.own), open: goesOn(step) && !step.side }); // open: it counts on past the target (build-up.ts)
    this.start = now;
    this.side = 1;
    this.first = now + lead * 1000; // the first rep of this side
    this.from = 0; // reps this side already had then
    this.heldAt = null; // paused, since then
    this.more = false; // this side goes on past its number, because they said so (keepOn)
    this.past = false; // one of them did
  }

  get rep() {
    return repSec(this.ex) * this.slow;
  }

  /** Reps of this side, with the part of one under way, by the clock. */
  done(now) {
    return this.from + (now - this.first) / 1000 / this.rep;
  }

  /** On to the other side once this one is over. */
  turn(now) {
    if (this.side >= this.sides || this.more || this.done(now) < this.of) return;
    this.first += ((this.of - this.from) * this.rep + switchSec(this.ex)) * 1000;
    this.from = 0;
    this.side += 1;
  }

  /**
   * @returns
   *   left: whole seconds to the first rep; at: seconds into the figure's rep, whole reps past 0
   */
  view(clock): {state: 'watch'|'lead'|'follow'|'switch'|'finished'|'off'|'own', n: number, of: number, left: number, side: number, sides: number, moving: boolean, at: number, reps?: number, more?: boolean} {
    const now = this.heldAt ?? clock;
    const { of, sides } = this;
    if (this.own && !this.isOff) return { state: 'own', n: 0, of, left: 0, side: 1, sides, moving: true, at: (now - this.start) / 1000 };
    if (this.isOff) return { state: 'off', n: 0, of, left: 0, side: 1, sides, moving: true, at: (now - this.start) / 1000 };
    this.turn(now);
    const { side } = this;
    const reps = this.done(now);
    const until = (this.first - now) / 1000;
    if (until > 0) {
      const lead = until <= LEAD;
      return { state: lead ? 'lead' : side > 1 ? 'switch' : 'watch', n: this.from, of, left: Math.ceil(until - 1e-6), side, sides, moving: !lead, at: lead ? 0 : LEAD - until };
    }
    if (reps >= of && !this.goes) return { state: 'finished', n: of, of, left: 0, side, sides, moving: false, at: 0 };
    const at = (reps - Math.floor(reps)) * repSec(this.ex);
    return { state: 'follow', n: Math.floor(reps + HOLD / repSec(this.ex) + 1e-9), of, left: 0, side, sides, moving: true, at, reps, more: this.more };
  }

  /** Does the count go on past the number? */
  get goes() {
    return this.open || this.more;
  }

  /**
   * "Keep going": past the number, from where they stand. Said while it is about to be the other side's turn, it is back to the first.
   * @returns false: there is nothing to go on with */
  keepOn(now): boolean {
    const { state, side, n } = this.view(now);
    const turning = side > 1 && (state === 'switch' || (state === 'lead' && !n));
    if (!turning && !(side === this.sides && ['finished', 'follow'].includes(state))) return false;
    if (turning) this.side = 1;
    if (turning || state === 'finished') Object.assign(this, { from: this.of, first: now });
    this.more = this.past = true;
    return true;
  }

  /** The first side is through with its extra reps: the other one's turn, and it gets as many. */
  otherSide(now): boolean {
    if (!this.more || this.side >= this.sides) return false;
    Object.assign(this, { of: Math.max(this.of, Math.floor(this.done(now - HEARD_SEC * 1000))), more: false, side: this.side + 1, from: 0, first: now + switchSec(this.ex) * 1000 });
    return true;
  }

  /** Whole reps by now, a side, less the time it takes to put the weight down and say so; null when it can't say (off, at their own pace, or never meant to pass its number). */
  sofar(clock) {
    if (this.isOff || this.own || !(this.open || this.past)) return null;
    const now = this.heldAt ?? clock;
    if (!this.goes && this.done(now) >= this.of) return this.of; // through with it, and standing there
    return Math.max(0, Math.floor(this.done(now - PUT_DOWN_SEC * 1000)));
  }

  /** Whole reps of both sides, `less` seconds ago; null when it can't say (off, or at their own pace). */
  reached(now, less = 0) {
    if (this.isOff || this.own) return null;
    const { side } = this.view(now);
    return (side - 1) * this.of + Math.max(0, Math.floor(this.done((this.heldAt ?? now) - less * 1000)));
  }

  /** Paused: the number and the figure stay where they are. */
  hold(now) {
    this.heldAt ??= now;
  }

  /** On again: from the rep they were on, after a 3, 2, 1. */
  goOn(now) {
    if (this.heldAt === null) return;
    const { state, n } = this.view(now);
    const away = now - this.heldAt;
    this.heldAt = null;
    if (state === 'follow') Object.assign(this, { from: n, first: now + LEAD * 1000 });
    else this.first = Math.max(this.first + away, state === 'finished' ? 0 : now + LEAD * 1000);
  }

  /** From the 3, 2, 1 again, on the side they are on. */
  again(now, lead = LEAD) {
    this.isOff = false;
    this.own = false;
    this.more = false;
    this.first = now + lead * 1000;
    this.from = 0;
  }

  /** "Go", or "ready" once more, while they still get in: now. A 3, 2, 1 or a rep under way goes on as it was: nothing they say starts it over but "start over" (Dec 30). @returns it moved */
  go(now): boolean {
    if (!['watch', 'switch'].includes(this.view(now).state)) return false;
    this.first = Math.min(this.first, now + GO_SEC * 1000);
    return true;
  }

  /** They are on this rep: go on from there. */
  at(n: number, now) {
    const { state } = this.view(now);
    if (state === 'off' || n < 0 || (n >= this.of && !this.goes)) return false;
    this.from = n;
    this.first = now - HEARD_SEC * 1000;
    return true;
  }

  /** The machine stood still for this long: the count did too, with the figure (figure-clock.ts). */
  slip(ms: number) {
    this.start += ms;
    this.first += ms;
  }

  /** They looked something up in the middle of the set and are back: the reps they had stand, and a 3, 2, 1 before the next one. */
  back(now, lead = LEAD) {
    if (this.isOff || this.own) return;
    this.turn(now);
    if (this.done(now) >= this.of && !this.goes) return; // finished before they looked
    this.from = Math.max(this.from, Math.floor(this.done(now)));
    this.first = Math.max(this.first, now + lead * 1000);
  }

  /** Slower (above 1) or faster from here on, without the number jumping. */
  pace(by, now) {
    const reps = this.done(now);
    this.slow = Math.max(0.6, Math.min(2, this.slow * by));
    if (reps < 0) return;
    this.from = reps;
    this.first = now;
  }

  /** The coach is still talking: the first rep waits until there is room for the 3, 2, 1. Once that has begun, it runs. */
  wait(now) {
    if (!this.isOff && this.first - now >= LEAD * 1000 && this.first - now < (LEAD + 0.5) * 1000) this.first = now + (LEAD + 0.5) * 1000;
  }

  /** They asked for more time before the next rep. */
  later(sec: number) {
    this.first += sec * 1000;
  }

  off() {
    this.isOff = true;
  }
}

/** Which side the figure works: 2 from the moment the first is done. It is drawn on side 1, and side 2 is its mirror image. */
export const figureSide = (v) => (v?.side > 1 ? 2 : 1);

/** Where the figure is in its rep for a count's view, 0 (start) to 1 (the far end). */
export const figureAt = (move, v) => (v.moving ? repPhase(move.tempo, v.at, move.starts) : 0);

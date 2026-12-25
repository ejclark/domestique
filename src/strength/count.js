/**
 * Counting a set with the lifter (ADR 0077), as a pure clock. Every set runs the same four stretches, in the same order:
 *
 *   watch     the figure moves and nothing counts: time to pick up, get in and look (getInSec, the lift's own)
 *   lead      3, 2, 1: the figure stands at the start of the rep
 *   follow    it moves at the rep's pace and the number goes from 0 to the target, one each time the weight is back
 *   finished  the figure stops and the number stays: that is the signal
 *
 * A lift done one side at a time has a `switch` in the middle, with its own 3, 2, 1. The count can't see anyone, so it
 * writes nothing down: "set done" still asks what was done. They can start it over, say the rep they are on, slow it, or
 * turn it off, and none of it changes the workout.
 */
import { moveFor } from './technique.js';
import { wayIn } from './getin.js';
import { repPhase } from './card.js';
import { PUT_DOWN_SEC } from './session.js';

export const LEAD = 3;
/** The figure's pause at each end of a rep (card.js repPhase). */
const HOLD = 0.5;
/** Said, heard and turned into words takes about this long: they are that much further than the number they said. */
const HEARD_SEC = 1;

/**
 * Seconds from "the set is on" to the first rep: ten to pick up and stand, and more where the way in has more to it (sit,
 * lie back, knees, press). Our own numbers. @param {string} ex
 */
export function getInSec(ex) {
  const move = moveFor(ex);
  const steps = (move && wayIn(move)?.length - 1) || 0;
  return Math.max(10, 6 + 3 * steps);
}
/** One hand and one knee on the bench: the other side means putting it down, walking round and kneeling again. */
export const WALK_ROUND = new Set(['row', 'kickback']);
/** From one side's last rep to the other side's first. */
export const switchSec = (ex) => Math.max(WALK_ROUND.has(ex) ? 20 : 0, getInSec(ex) + 2);

/** One rep at the figure's pace, seconds. */
export const repSec = (ex) => {
  const t = moveFor(ex)?.tempo ?? { down: 2, up: 1 };
  return t.down + t.up + 2 * HOLD;
};

/**
 * How much of the rep's mark is drawn, 0 to 1: half on the way out and half on the way back, as far as the figure has
 * moved. It is whole the moment the number goes up. @param {ReturnType<RepCount['view']>} v
 */
export function repDrawn(v, ex) {
  if (v.state !== 'follow') return v.state === 'finished' ? 1 : 0;
  const { tempo, starts } = moveFor(ex) ?? { tempo: { down: 2, up: 1 } };
  const out = starts === 'bottom' ? tempo.up : tempo.down;
  const far = repPhase(tempo, v.at, starts) / 2;
  return v.at < out + HOLD ? far : 1 - far;
}

export class RepCount {
  /** @param {{ex: string, reps: number, side?: boolean}} step @param {{now: number, lead?: number, slow?: number}} o lead: seconds to the first rep; slow: 1.2 is a fifth slower */
  constructor(step, { now, lead = getInSec(step.ex), slow = 1 }) {
    Object.assign(this, { ex: step.ex, of: step.reps, sides: step.side ? 2 : 1, slow, isOff: false, open: Boolean(step.open) && !step.side }); // open: it counts on past the target (build-up.js)
    this.side = 1;
    this.first = now + lead * 1000; // the first rep of this side
    this.from = 0; // reps this side already had then
    this.heldAt = null; // paused, since then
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
    if (this.side >= this.sides || this.done(now) < this.of) return;
    this.first += ((this.of - this.from) * this.rep + switchSec(this.ex)) * 1000;
    this.from = 0;
    this.side += 1;
  }

  /**
   * @returns {{state: 'watch'|'lead'|'follow'|'switch'|'finished'|'off', n: number, of: number, left: number, side: number, sides: number, moving: boolean, at: number}}
   *   left: whole seconds to the first rep; at: seconds into the figure's rep, whole reps past 0
   */
  view(clock) {
    const now = this.heldAt ?? clock;
    const { of, sides } = this;
    if (this.isOff) return { state: 'off', n: 0, of, left: 0, side: 1, sides, moving: true, at: now / 1000 };
    this.turn(now);
    const { side } = this;
    const reps = this.done(now);
    const until = (this.first - now) / 1000;
    if (until > 0) {
      const lead = until <= LEAD;
      return { state: lead ? 'lead' : side > 1 ? 'switch' : 'watch', n: this.from, of, left: Math.ceil(until - 1e-6), side, sides, moving: !lead, at: lead ? 0 : LEAD - until };
    }
    if (reps >= of && !this.open) return { state: 'finished', n: of, of, left: 0, side, sides, moving: false, at: 0 };
    const at = (reps - Math.floor(reps)) * repSec(this.ex);
    return { state: 'follow', n: Math.floor(reps + HOLD / repSec(this.ex) + 1e-9), of, left: 0, side, sides, moving: true, at, reps };
  }

  /** Whole reps by now, less the time it takes to put the weight down and say so; null when it can't say (off, or one side at a time). */
  sofar(now) {
    return this.isOff || !this.open ? null : Math.max(0, Math.floor(this.done(now - PUT_DOWN_SEC * 1000)));
  }

  /** Whole reps of both sides, `less` seconds ago; null when it is off. */
  reached(now, less = 0) {
    if (this.isOff) return null;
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
    this.first = now + lead * 1000;
    this.from = 0;
  }

  /** They are on this rep: go on from there. @param {number} n */
  at(n, now) {
    const { state } = this.view(now);
    if (state === 'off' || n < 0 || (n >= this.of && !this.open)) return false;
    this.from = n;
    this.first = now - HEARD_SEC * 1000;
    return true;
  }

  /** Slower (above 1) or faster from here on, without the number jumping. */
  pace(by, now) {
    const reps = this.done(now);
    this.slow = Math.max(0.6, Math.min(2, this.slow * by));
    if (reps < 0) return;
    this.from = reps;
    this.first = now;
  }

  /** The coach is still talking: the first rep waits until there is room for the 3, 2, 1. */
  wait(now) {
    if (!this.isOff && this.first > now && this.first - now < (LEAD + 0.5) * 1000) this.first = now + (LEAD + 0.5) * 1000;
  }

  off() {
    this.isOff = true;
  }
}

/** Which side the figure works: 2 from the moment the first is done. It is drawn on side 1, and side 2 is its mirror image. */
export const figureSide = (v) => (v?.side > 1 ? 2 : 1);

/** Where the figure is in its rep for a count's view, 0 (start) to 1 (the far end). */
export const figureAt = (move, v) => (v.moving ? repPhase(move.tempo, v.at, move.starts) : 0);

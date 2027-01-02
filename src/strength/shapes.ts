/**
 * What the lifting code hands round, each written down once: the gear, a set to do, a set done, a lift's own numbers, a workout as it is saved. Types only, nothing of this runs.
 * A field with a `?` is really absent in some of them (checked against what the code is handed while the tests run, Jan 2): say what happens then, never `!`.
 */
import type { DEFAULT_KIT } from './library.ts';

/** The gear there is, or as much of it as somebody has said. */
export type Kit = Partial<typeof DEFAULT_KIT>;

/** A set of the workout, as the day's plan lays it out (planner.ts buildSteps). Weight 0: nothing but themselves. */
export type Step = {
  kind: string, ex: string, name?: string, load?: string, set: number, of?: number, reps: number, weight: number, restSec: number, side?: boolean,
  low?: number, high?: number, rir?: number[], guess?: boolean, tempo?: boolean, pair?: string, item?: number, sets?: number, open?: boolean, assume?: boolean, help?: boolean, quiet?: boolean,
  usual?: number, back?: number, fell?: number, fixed?: boolean, full?: number, light?: boolean, lower?: boolean,
  /** What the day had for it, once its weight or its reps were changed. */
  day?: { weight: number, told?: boolean } | undefined, plan?: { reps: number, low?: number, high?: number }, was?: Partial<Step>,
  /** Who put the weight on it, and what they said beside it. */
  told?: boolean, by?: string, own?: boolean, asIs?: boolean, stays?: boolean, doubt?: boolean,
  /** They said "keep going" in it (ends.ts). */
  more?: boolean,
};

/** A working set of it: that one always has its range of reps. */
export type Work = Step & { kind: 'work', low: number, high: number };

/** A set as it was done: a row of the workout's log. */
export type Row = {
  kind: string, ex: string, reps: number, weight: number, set?: number, rir?: number | null, name?: string, load?: string, of?: number, side?: boolean | null,
  /** When: done, begun to be set up, "ready" heard, GO called. */
  t?: number, wait?: number, ready?: number, go?: number, away?: number,
  aim?: number[], open?: boolean, more?: boolean, lower?: boolean, told?: boolean, by?: string,
  /** How sure the count is: nobody spoke for it, the page counted it, somebody said the number. */
  unsure?: boolean, byCount?: boolean, toldReps?: boolean,
  /** Stopped short: stuck under it, or it hurt ('pain'). */
  cut?: string,
};

/** A raise that was asked about, and what they said (limits-live.ts). */
export type RaiseAsked = { why: string, ex: string, area?: string, to?: number | null, offer?: string, took: string | null, said?: string };

/** A lift's own numbers for next time (progression.ts liftUpdates, or set by hand: `own`). None of them is sure to be there: a step up to a harder lift leaves only `start`. */
export type Numbers = {
  weight?: number, reps?: number, tempo?: boolean, guess?: boolean, last?: string, high?: number, addSets?: number, to?: string, own?: boolean, wasLight?: boolean,
  /** Begun lighter, for a lift they moved up to, and lighter for one day; 0: that is over. */
  start?: number, day?: number,
};
export type NumbersByLift = Record<string, Numbers>;

/** A finished workout in the saved list. One marked done by hand has no sets, and one an older version saved can lack any of them but its time. */
export type Finished = {
  at: number, name?: string, dayId?: string | null, partOf?: number, coached?: boolean, minutes?: number, setsDone?: number, setsPlanned?: number, reps?: number, upCount?: number,
  lifts?: { ex: string, name?: string, done?: number, sets?: string, nextText?: string, top?: number, past?: unknown }[], spent?: object, counted?: string, discarded?: number,
  /** When it was last put right; a day agreed to be left out. */
  changed?: number, joined?: boolean,
};
/** What its row has beside that (lift-rows.ts liftDetail): every set, the plan, the weights it left. */
export type Detail = {
  items?: Item[], weights?: NumbersByLift, was?: Record<string, Numbers | null>, log?: Row[], end?: number | null, awayMs?: number, setsPlanned?: number, limits?: object[], taught?: unknown,
};

/** A lift of a day's plan (program.ts). */
export type Item = import('./progression.ts').Planned;

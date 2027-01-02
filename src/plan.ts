/**
 * Structured workouts: a list of steps (warm-up, work, rest, cool-down),
 * each with a target range as a share of FTP and of max heart rate.
 *
 * The plan clock runs on moving time only, so a stoplight pauses the
 * interval instead of eating it. Steps can be stretched (+1 min) or ended
 * early (rest now, start the next interval now): the pivot points.
 * Work steps can also be lifted or lowered as a whole (see difficulty.ts).
 */
import { hrShare, hrGuideCap, zoneIndex, POWER_ZONES } from './zones.ts';

/** Target ranges per step kind: power as a share of FTP, heart rate as a share of max. */
export const TARGETS = {
  warmup: { power: [0.56, 0.75], hr: [0.6, 0.7], name: 'Warm-up' },
  work: { power: [1.06, 1.2], hr: [0.85, 0.95], name: 'Interval' },
  rest: { power: [0.4, 0.55], hr: [0.55, 0.72], name: 'Rest' },
  cooldown: { power: [0.45, 0.6], hr: [0.55, 0.68], name: 'Cool-down' },
};

/** One stretch of a workout. target, hrTarget: shares of FTP and of max heart rate; lift: how far the rider moved it, 1 = as planned; label: its own name; ms: its length, once a Plan holds it. */
export type Step = {kind: 'warmup'|'work'|'rest'|'cooldown', sec: number, rep?: number, label?: string, target?: [number, number], hrTarget?: [number, number], lift?: number, ms?: number};
/** What the coach measures by: the rider's max heart rate, FTP and, when it's known, threshold heart rate. */
export type Anchors = {hr: number|null, power: number|null, lthr?: number|null};

/** A step where easier than asked is right, so nobody is ever told to push: a rest, and a cool-down. Every view and the coach ask here (ADR 0148). */
export const easierOk = (kind: string|null|undefined) => kind === 'rest' || kind === 'cooldown';

function intervals(reps: number, workSec: number, restSec: number): Step[] {
  const steps: Step[] = [{ kind: 'warmup', sec: 600 }];
  for (let r = 1; r <= reps; r++) {
    steps.push({ kind: 'work', sec: workSec, rep: r });
    if (r < reps) steps.push({ kind: 'rest', sec: restSec, rep: r });
  }
  steps.push({ kind: 'cooldown', sec: 600 });
  return steps;
}

/** Set every work step's power and heart rate targets. */
const aim = (steps: Step[], target, hrTarget) => steps.map((s) => (s.kind === 'work' ? { ...s, target, hrTarget } : s));

/**
 * The common workout types, one per training level (Coggan's power levels,
 * src/sources.ts 'power-levels'; Eric, Dec 20 1:01 AM: "what are the common
 * workout types? We should provide these workout types, which become
 * training options, and also populated for demo too. This enables dashboards
 * and widgets to be further customized between the different workouts").
 * `trains` says in a line what each type is for; a plan names its type, and
 * a ride carries it on body[data-wtype] so views can be tuned per type.
 */
export const WORKOUT_TYPES = {
  free: { name: 'Free ride', level: null, trains: 'whatever you choose: you set the effort' },
  recovery: { name: 'Recovery', level: 1, trains: 'easy spinning that helps you recover between hard days' },
  endurance: { name: 'Endurance', level: 2, trains: 'your aerobic base, the long steady riding most training rests on' },
  tempo: { name: 'Tempo', level: 3, trains: 'steady aerobic power you can hold for a long time' },
  sweetspot: { name: 'Sweet spot', level: 3, trains: 'FTP, with less strain than threshold work' },
  threshold: { name: 'Threshold', level: 4, trains: 'FTP itself: the power you can hold for about an hour' },
  vo2: { name: 'VO2 max', level: 5, trains: 'the top of your aerobic engine, in efforts of 3 to 8 minutes' },
  anaerobic: { name: 'Anaerobic', level: 6, trains: 'short, very hard efforts above VO2 max, 30 seconds to 3 minutes' },
};

/**
 * The workouts on offer, easiest first. Steady has no steps: the effort dial
 * alone sets the band. `short` names a workout on a button, `blurb` says in
 * a line what it is for, on the start screen's workout cards; `type` is its
 * WORKOUT_TYPES key. A single long block carries a `label` ("Easy spin"), so
 * it isn't called "Interval 1 of 1".
 */
export const PLANS: Record<string, {name: string, short: string, type: string, blurb: string, steps: Step[]}> = {
  steady: { name: 'Steady', short: 'Steady', type: 'free', blurb: 'Ride as long as you like at an effort you set.', steps: [] },
  recovery: { name: '30 min recovery spin', short: 'Recovery', type: 'recovery', blurb: 'Thirty easy minutes in Z1 to help you recover.', steps: [{ kind: 'work', sec: 1800, rep: 1, label: 'Easy spin', target: [0.4, 0.55], hrTarget: [0.5, 0.62] }] },
  endurance: { name: '60 min endurance', short: 'Endurance', type: 'endurance', blurb: 'An hour of steady Z2, the base most training rests on.', steps: [{ kind: 'warmup', sec: 600 }, { kind: 'work', sec: 2400, rep: 1, label: 'Endurance', target: [0.6, 0.72], hrTarget: [0.62, 0.72] }, { kind: 'cooldown', sec: 600 }] },
  tempo: { name: '20 min tempo', short: 'Tempo 20', type: 'tempo', blurb: 'One steady 20 minutes in Z3 tempo.', steps: aim(intervals(1, 1200, 0), [0.76, 0.87], [0.75, 0.83]) },
  sweetspot: { name: '2 × 12 min sweet spot', short: '2 × 12', type: 'sweetspot', blurb: 'Two 12-minute blocks just under FTP.', steps: aim(intervals(2, 720, 300), [0.88, 0.94], [0.8, 0.87]) },
  threshold: { name: '3 × 8 min threshold', short: '3 × 8', type: 'threshold', blurb: 'Three 8-minute blocks at FTP, in Z4.', steps: aim(intervals(3, 480, 240), [0.95, 1.05], [0.82, 0.9]) },
  vo2: { name: '5 × 3 min VO2', short: '5 × 3', type: 'vo2', blurb: 'Five 3-minute efforts in Z5, very hard.', steps: intervals(5, 180, 180) },
  anaerobic: { name: '10 × 30 s anaerobic', short: '10 × 30 s', type: 'anaerobic', blurb: 'Ten 30-second efforts in Z6, with 30 seconds easy between.', steps: aim(intervals(10, 30, 30), [1.21, 1.4], [0.82, 0.95]) },
};

/** A step's power zone index (0 is Z1), from the middle of its target, in whole percent as the zones are stated. */
export const stepZone = (s) => {
  const [lo, hi] = s.target ?? TARGETS[s.kind].power;
  return zoneIndex(Math.round(((lo + hi) / 2) * 100) / 100, 1, POWER_ZONES);
};
/** The hardest zone a workout asks for, or -1 for one with no steps: its effort is the rider's. */
export const topZone = (steps: Step[]) => Math.max(-1, ...steps.map(stepZone));

/** A workout's whole length in seconds. */
export const planSec = (steps: Step[]) => steps.reduce((t, s) => t + s.sec, 0);

export class Plan {
  declare steps: (Step & {ms: number})[]; declare pace: number; declare idx: number; declare inStep: number; declare done: boolean;
  /**
   * @param pace 1 for a real workout; under 1 for the quick demo,
   *   which shortens stretches and the coach's timing by the same share
   */
  constructor(steps: Step[], pace: number = 1) {
    this.steps = steps.map((s) => ({ ...s, ms: s.sec * 1000 }));
    this.pace = pace;
    this.idx = 0;
    this.inStep = 0;
    this.done = steps.length === 0;
  }

  current(): Step & {ms: number}|null {
    return this.done ? null : this.steps[this.idx];
  }

  next(): Step & {ms: number}|null {
    return this.steps[this.idx + 1] ?? null;
  }

  /** Milliseconds left in this step. */
  left() {
    const s = this.current();
    return s ? Math.max(0, s.ms - this.inStep) : 0;
  }

  /** Milliseconds from the start of the plan to now (moving time). */
  elapsed() {
    return this.steps.slice(0, this.idx).reduce((a, s) => a + s.ms, 0) + this.inStep;
  }

  /** Planned total, with any stretches. */
  total() {
    return this.steps.reduce((a, s) => a + s.ms, 0);
  }

  /** Work steps in the plan. */
  reps() {
    return this.steps.filter((s) => s.kind === 'work').length;
  }

  /**
   * Run the clock. @returns true when the step changed
   */
  tick(dtMs: number, moving: boolean): boolean {
    if (this.done || !moving || dtMs <= 0) return false;
    this.inStep += dtMs;
    if (this.inStep < this.steps[this.idx].ms) return false;
    this.inStep -= this.steps[this.idx].ms;
    this.advance();
    return true;
  }

  /** Stretch this step. @param sec seconds at full pace (shortened in the quick demo) */
  extend(sec: number) {
    const s = this.current();
    if (s) s.ms += this.stretchMs(sec);
  }

  stretchMs(sec: number): number {
    return Math.round(sec * 1000 * this.pace);
  }

  /** End this step now and move on; trims its planned length to what was done. */
  endNow() {
    const s = this.current();
    if (!s) return;
    s.ms = this.inStep;
    this.inStep = 0;
    this.advance();
  }

  /**
   * Lift or lower every work step still to come (the one under way keeps
   * the range it was started with, unless withCurrent).
   * @param level 1 = as written
   * @param withCurrent also the step on screen (it is just starting)
   */
  setLevel(level: number, withCurrent: boolean = false) {
    this.steps.forEach((s, i) => {
      if (s.kind === 'work' && (i > this.idx || (withCurrent && i === this.idx))) s.lift = level;
    });
  }

  advance() {
    this.idx += 1;
    if (this.idx >= this.steps.length) {
      this.done = true;
      this.idx = this.steps.length - 1;
      this.inStep = this.steps[this.idx]?.ms ?? 0;
    }
  }
}

/**
 * Target range for a step, as shares of the anchor.
 * */
export function targetOf(step: Partial<Step>, mode: 'hr'|'power'): [number, number] {
  const lift = step.lift ?? 1;
  // heart rate moves about half as much as power for the same lift
  const [lo, hi] = mode === 'power' ? step.target ?? TARGETS[step.kind].power : step.hrTarget ?? TARGETS[step.kind].hr;
  const k = mode === 'power' ? lift : 1 + (lift - 1) / 2;
  // heart-rate guides keep their place in the zones when the zones follow threshold heart rate
  if (mode === 'power') return [lo * k, hi * k];
  const cap = hrGuideCap();
  return [Math.min(hrShare(lo * k), cap - 0.02), Math.min(hrShare(hi * k), cap)];
}

/** Shortest step that gets a heart-rate guide when power leads: 3 minutes. */
export const HR_GUIDE_MIN_MS = 180000;

/**
 * Whether a step shows a heart-rate guide beside the power target. Coggan's
 * power levels give no heart-rate figure for efforts of 3 minutes or less
 * (levels 6 and 7, "N/A"): heart rate is still climbing, or falling, when
 * the step ends, so a guide only says "below" or "above" and invites a chase
 * the rider shouldn't make. When heart rate is what's coached, it stays.
 * @param mode the coached metric
 */
export function hrGuided(step: {ms?: number}, mode: 'hr'|'power' = 'power') {
  return mode === 'hr' || !(step?.ms < HR_GUIDE_MIN_MS);
}

/**
 * The band to coach for a step, in bpm or watts.
 * @param anchor max heart rate or FTP
 * */
export function bandOf(step: Partial<Step>, mode: 'hr'|'power', anchor: number): [number, number] {
  const [lo, hi] = targetOf(step, mode);
  return [Math.round(lo * anchor), Math.round(hi * anchor)];
}

/** "Interval 2 of 5", "Rest", "Warm-up". */
export function stepName(step: Partial<Step>, reps: number) {
  if (step.label) return step.label;
  if (step.kind === 'work' && reps === 1) return 'Interval'; // "Interval 1 of 1" counts nothing
  return step.kind === 'work' ? `Interval ${step.rep} of ${reps}` : TARGETS[step.kind].name;
}

/** The quick demo's pace: its stretches and timings against a real workout. */
export const QUICK_PACE = 0.2;

/**
 * A plan cut down to about four minutes for showing someone: a short
 * warm-up, the first three intervals and their rests, a short cool-down.
 * Targets are kept, so the ranges and the coach read as in a real ride.
 * */
export function quickSteps(steps: Step[]): Step[] {
  const out: Step[] = [{ kind: 'warmup', sec: 20 }];
  for (const s of steps) {
    if (s.kind === 'work' && s.rep <= 3) out.push({ ...s, sec: 35 });
    if (s.kind === 'rest' && s.rep < 3) out.push({ ...s, sec: 30 });
  }
  out.push({ kind: 'cooldown', sec: 15 });
  return out;
}

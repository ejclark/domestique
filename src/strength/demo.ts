/**
 * "Show me": a made-up workout of about a minute that runs itself, so the
 * coach can be seen (and tested) with no input. One superset pair, 2 rounds,
 * with rests cut to seconds. The squat hits the top of its range every set
 * (so it goes up next time); the row falls short once (so it holds).
 * Nothing is saved.
 */
import { DEFAULT_KIT } from './library.ts';
import { buildSteps } from './planner.ts';
import { Session } from './session.ts';

export const DEMO_KIT = { ...DEFAULT_KIT };

export const DEMO_WORKOUT = {
  id: 'demo', name: 'Show me (made-up)',
  items: [
    { ex: 'goblet-squat', sets: 2, low: 8, high: 12, reps: 12, weight: 35, guess: false },
    { ex: 'row', sets: 2, low: 8, high: 12, reps: 12, weight: 30, guess: false },
  ],
};

/** Demo timing, in seconds: how long a set lasts before it taps Done, and when it answers. */
export const DEMO = { setSec: 6, answerSec: 1.5, move: 4, roundRest: 12, lead: 3 };

/** What the made-up lifter reports, per working set in order. */
export const DEMO_ANSWERS = [
  { reps: 12, rir: 2 },
  { reps: 12, rir: 2 },
  { reps: 12, rir: 2 },
  { reps: 10, rir: 1 },
];

/** The demo's steps: the real planner, then rests shortened. */
export function demoSteps() {
  return buildSteps(DEMO_WORKOUT, { superset: true, kit: DEMO_KIT, warmup: false }).map((s) => ({
    ...s,
    restSec: s.restSec === 0 ? 0 : s.pair === 'A' ? DEMO.move : DEMO.roundRest,
  }));
}

/** Runs a Session by itself on the given clock. tick() returns the session's events. */
export class DemoDriver {
  declare session: any; declare t0: any; declare phaseAt: any; declare answered: number; declare started: boolean;
  constructor(t0) {
    this.session = new Session(demoSteps(), { calls: { callSec: 30, headsUpSec: 5, ticks: 3 } });
    this.t0 = t0;
    this.phaseAt = null;
    this.answered = 0;
    this.started = false;
  }

  tick(now) {
    const s = this.session;
    const out = [];
    if (!this.started) {
      if (now - this.t0 < DEMO.lead * 1000) return out;
      this.started = true;
      this.phaseAt = now;
      return s.start(now);
    }
    if (s.phase === 'set' && now - this.phaseAt >= DEMO.setSec * 1000) {
      out.push(...s.done(now));
      this.phaseAt = now;
    }
    if (s.pending != null && now - this.phaseAt >= DEMO.answerSec * 1000) {
      const a = DEMO_ANSWERS[this.answered++] ?? { reps: 10, rir: 2 };
      s.adjust({ reps: a.reps });
      out.push(...s.rir(a.rir, now));
    }
    const before = s.phase;
    out.push(...s.tick(now));
    if (before === 'rest' && s.phase === 'set') this.phaseAt = now;
    return out;
  }

  get done() {
    return this.session.phase === 'done';
  }
}

/**
 * The between-sets loop as a pure state machine on an injected clock, so
 * the page, the demo and the tests all run the same rules.
 *
 *   set ──Done──▶ rest (clock runs; reps-in-reserve check-in open) ──0 s──▶ set ...
 *                 last set ──Done──▶ checkin ──answer──▶ done
 *
 * Every method returns events ({type, ...}); words.js turns each into what
 * is said, chimed and buzzed. Rest calls fire once each, on the way down:
 * "30 seconds" (rests of 45 s or more), a heads-up with the next set's
 * target at 10 s (rests over 20 s; a superset's short move already named
 * the next lift), then ticks at 3, 2, 1 and go. If the clock jumps past
 * several (a sleeping phone), only the latest is fired.
 */

/** Rest after a set whose superset partner was dropped (planner.js ROUND_REST). */
const FULL_REST = 75;

export const REST_CALLS = { callSec: 30, headsUpSec: 10, ticks: 3 };

export class Session {
  /**
   * @param {object[]} steps from planner.buildSteps
   * @param {{calls?: typeof REST_CALLS}} [o]
   */
  constructor(steps, { calls = REST_CALLS } = {}) {
    this.steps = steps;
    this.calls = calls;
    this.phase = 'ready';
    this.i = 0;
    this.log = [];
    this.pending = null; // index in log awaiting a reps-in-reserve answer
    this.restEnd = 0;
    this.restSec = 0;
    this.fired = new Set();
    this.startedAt = null;
    this.endedAt = null;
    this.awayMs = 0; // the page was closed this long in the middle of it (open-lift.js)
  }

  /** Everything it takes to carry on after the page has closed, as plain data. */
  snapshot() {
    const { steps, phase, i, log, pending, startedAt, awayMs } = this;
    return { steps, phase, i, log, pending, startedAt, awayMs };
  }

  /**
   * A workout the page closed on, back where it was. A rest starts over at `restSec`: whoever comes back has to find
   * the weights first. @param {ReturnType<Session['snapshot']>} data @param {{now: number, savedAt: number, restSec?: number}} at
   */
  static restore(data, { now, savedAt, restSec = 30 }) {
    const s = new Session(data.steps);
    Object.assign(s, { phase: data.phase, i: data.i, log: data.log, pending: data.pending, startedAt: data.startedAt, awayMs: (data.awayMs ?? 0) + Math.max(0, now - savedAt) });
    if (s.phase === 'rest') Object.assign(s, { restSec, restEnd: now + restSec * 1000 });
    return s;
  }

  get step() {
    return this.steps[this.i] ?? null;
  }

  get next() {
    return this.steps[this.i + 1] ?? null;
  }

  /** Start the first set. */
  start(now) {
    this.startedAt = now;
    this.phase = 'set';
    return [{ type: 'set-start', step: this.step, first: true }];
  }

  /** The set on screen is finished. */
  done(now) {
    if (this.phase !== 'set') return [];
    const s = this.step;
    this.log.push({ kind: s.kind, ex: s.ex, name: s.name, load: s.load, set: s.set, of: s.of, reps: s.reps, weight: s.weight, rir: null, t: now });
    const ask = s.kind === 'work';
    if (ask) this.pending = this.log.length - 1;
    if (!this.next) {
      if (!ask) return this.finish(now);
      this.phase = 'checkin';
      return [{ type: 'ask-last', step: s }];
    }
    this.phase = 'rest';
    this.restSec = s.restSec;
    this.restEnd = now + s.restSec * 1000;
    this.fired = new Set();
    return [{ type: 'rest-start', step: s, next: this.next, sec: s.restSec, ask, move: this.next.ex !== s.ex }];
  }

  /** Done by mistake: back to the set, as if it was never tapped. */
  undo() {
    if (this.phase !== 'rest' && this.phase !== 'checkin') return [];
    this.log.pop();
    this.pending = null;
    this.phase = 'set';
    return [{ type: 'undone', step: this.step }];
  }

  /** Reps left in the tank for the last set (0 to 4, 4 meaning 4 or more). */
  rir(n, now) {
    if (this.pending == null) return [];
    this.log[this.pending].rir = Math.max(0, Math.min(4, n));
    this.pending = null;
    if (this.phase === 'checkin') return this.finish(now);
    return [{ type: 'rir-logged', n }];
  }

  /** Correct the reps or weight of the set being checked in (or the last set). */
  adjust({ reps, weight }) {
    const row = this.log[this.pending ?? this.log.length - 1];
    if (!row) return;
    if (reps != null) Object.assign(row, { reps: Math.max(0, reps), toldReps: true });
    if (weight != null) row.weight = Math.max(0, weight);
  }

  /** Move the clock on; fires rest calls and starts the next set at 0. */
  tick(now) {
    if (this.phase !== 'rest') return [];
    const left = this.restEnd - now;
    const { callSec, headsUpSec, ticks } = this.calls;
    const marks = [];
    if (this.restSec >= callSec + 15) marks.push(['call', callSec]);
    if (this.restSec > headsUpSec * 2) marks.push(['heads-up', headsUpSec]);
    for (let n = ticks; n >= 1; n--) marks.push([`tick-${n}`, n]);
    if (left <= 0) {
      for (const [k] of marks) this.fired.add(k);
      return this.go();
    }
    let latest = null;
    for (const [k, sec] of marks) {
      if (left <= sec * 1000 && !this.fired.has(k)) {
        this.fired.add(k);
        latest = { k, sec };
      }
    }
    if (!latest) return [];
    if (latest.k === 'call') return [{ type: 'rest-call', sec: latest.sec }];
    if (latest.k === 'heads-up') return [{ type: 'heads-up', next: this.next, sec: latest.sec }];
    return [{ type: 'tick', n: latest.sec }];
  }

  /** Rest is over: the next set is on. */
  go() {
    this.i += 1;
    this.phase = 'set';
    return [{ type: 'go', step: this.step }];
  }

  /** Add time to the rest. */
  addRest(sec, now) {
    if (this.phase !== 'rest') return [];
    this.restEnd += sec * 1000;
    this.restSec += sec;
    const left = this.restEnd - now;
    const at = { call: this.calls.callSec, 'heads-up': this.calls.headsUpSec };
    for (const k of [...this.fired]) if (left > (at[k] ?? Number(k.slice(5))) * 1000) this.fired.delete(k);
    return [{ type: 'rest-added', sec }];
  }

  /**
   * Keep at least this much rest on the clock while the lifter is talking or still setting up: the next set never
   * starts over them. Calls the clock had passed fire again on the way back down.
   */
  hold(now, sec) {
    if (this.phase !== 'rest' || this.restEnd - now >= sec * 1000) return;
    this.restEnd = now + sec * 1000;
    const at = { call: this.calls.callSec, 'heads-up': this.calls.headsUpSec };
    for (const k of [...this.fired]) if (sec > (at[k] ?? Number(k.slice(5)))) this.fired.delete(k);
  }

  /** What the lifter said about a logged set (its index in log), in any order and as often as they like. */
  fix(i, { reps = null, rir = null }) {
    const row = this.log[i];
    if (!row || row.kind !== 'work') return false;
    if (reps != null) Object.assign(row, { reps: Math.max(0, reps), toldReps: true });
    if (rir != null) row.rir = Math.max(0, Math.min(4, rir));
    row.told = true;
    if (rir != null && this.pending === i) this.pending = null;
    return true;
  }

  /**
   * A new weight for the working sets of a lift still to come; warm: what a warm-up set then weighs, by its number.
   * @param {string} ex @param {number} weight @param {((set: number) => number)|null} [warm]
   */
  setWeight(ex, weight, warm = null) {
    const from = this.phase === 'ready' ? this.i : this.i + 1;
    this.steps = this.steps.map((s, k) => {
      if (k < from || s.ex !== ex) return s;
      if (s.kind === 'work') return { ...s, weight, guess: false };
      return warm ? { ...s, weight: warm(s.set) } : s;
    });
  }

  /** Drop a lift's sets still to come. A superset partner left alone gets a whole rest instead of the short move. */
  skipLift(ex, now) {
    const later = this.steps.slice(this.i + 1);
    const keep = later.filter((s) => s.ex !== ex);
    if (keep.length === later.length) return [];
    const alone = keep.map((s, k) => (s.pair === 'A' && keep[k + 1]?.pair !== 'B' && s.restSec < FULL_REST ? { ...s, restSec: FULL_REST } : s));
    if (alone.length) alone[alone.length - 1] = { ...alone.at(-1), restSec: 0 };
    this.steps = [...this.steps.slice(0, this.i + 1), ...alone];
    if (this.phase !== 'rest') return [];
    if (!alone.length) {
      if (this.pending == null) return this.finish(now);
      this.phase = 'checkin';
      return [{ type: 'ask-last', step: this.step }];
    }
    if (this.restSec < FULL_REST) {
      this.restSec = FULL_REST;
      this.hold(now, FULL_REST);
    }
    return [];
  }

  /** Cut the rest short. */
  skipRest() {
    if (this.phase !== 'rest') return [];
    return this.go();
  }

  /** End the workout now (early or after the last check-in). */
  finish(now) {
    if (this.phase === 'done') return [];
    this.phase = 'done';
    this.endedAt = now;
    this.pending = null;
    return [{ type: 'finished' }];
  }

  /** What the screen needs, at a moment. */
  view(now) {
    const work = this.steps.filter((s) => s.kind === 'work').length;
    return {
      phase: this.phase,
      step: this.step,
      next: this.next,
      restLeftSec: this.phase === 'rest' ? Math.max(0, Math.ceil((this.restEnd - now) / 1000)) : 0,
      restSec: this.restSec,
      asking: this.pending != null ? this.log[this.pending] : null,
      elapsedSec: this.startedAt == null ? 0 : Math.round(((this.endedAt ?? now) - this.startedAt - this.awayMs) / 1000),
      setsDone: this.log.filter((l) => l.kind === 'work').length,
      setsTotal: work,
    };
  }
}

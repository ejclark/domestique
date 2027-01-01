/**
 * A pause that ends by itself when the rider is clearly pedaling again, so a forgotten Resume costs nothing (Eric,
 * Dec 22: "The auto resume would be ... a nice feature to have. Just as like a safety layer"; he pauses at a two-minute
 * light, or for ten minutes to eat or enjoy the view, and his averages must not count that).
 *
 * While paused every second is still recorded, marked held. The trigger is pedaling, never motion: 10 seconds of it, at
 * the watts that already mean "rolling again" (coach.ts ROLL_WATTS), or by cadence when no power reads. A pedal knocked
 * round once, a bike rolled or walked along with nobody pedaling, and a heart rate on its own never end a pause. Paused
 * while still pedaling (rolling up to a light), the legs have to stop first; a pause they never stopped for was
 * most likely a brush of the hand, and ends after 30 seconds. Pedals stuck on their last number read just like that, so there
 * the watts have to move: legs don't hold one number for five seconds, and a stuck one gave a resting rider 30 seconds of
 * his workout as ridden (made-up ride 208130101, Dec 26). All five numbers are design choices, not sourced ones.
 *
 * Whatever was ridden since the pedaling began is then counted as if the pause had ended there: averages, zones, laps,
 * the interval's clock, the saved ride and its file for Garmin.
 */

import { ROLL_WATTS } from './coach.ts';
import { ran } from './kit/time/clock.ts';

/** Pedaling this long is riding again, not a nudge. */
export const SURE_MS = 10000;
/** A pause the legs never stopped for ends after this much pedaling. */
export const NEVER_STOPPED_MS = 30000;
/** Quiet this long is a stop; a shorter gap is a shift of the feet or one missed reading. */
const QUIET_MS = 3000;
/** The very same watts for this long are a stuck pedal. */
const STUCK_MS = 5000;
/** With no power reading, a cadence from here up is pedaling. */
const PEDAL_RPM = 40;
/** The share of those seconds that must read as pedaling. */
const MOSTLY = 0.8;

/** Is this second pedaling? */
export function pedaling({ watts = null, rpm = null }: {watts?: number|null, rpm?: number|null}, rollWatts: number) {
  return Number.isFinite(watts) ? watts >= rollWatts : Number.isFinite(rpm) && rpm >= PEDAL_RPM;
}

/** Watches one pause, second by second. */
export class AutoResume {
  declare rollWatts: number; declare stopped: boolean; declare since: any; declare pedaled: any; declare quietAt: any;
  declare last: any;
  constructor(rollWatts: number = ROLL_WATTS) {
    this.rollWatts = rollWatts;
    this.begin();
  }

  /** A pause begins. */
  begin() {
    this.stopped = false; // have the legs been still since the pause?
    this.since = null; // when the pedaling now under way began
    this.pedaled = []; // the seconds read as pedaling, over the stretch that has to be sure
    this.quietAt = null;
    this.last = {}; // the watts now, and since when they have been just that
  }

  /**
   * One paused second.
   * @param s only fresh readings: a sensor gone quiet reads null
   * @returns when the pedaling began, once the pause should end; else null
   */
  read(s: {t: number, watts?: number|null, rpm?: number|null}): number|null {
    if (!pedaling(s, this.rollWatts)) {
      this.quietAt ??= s.t;
      if (s.t - this.quietAt >= QUIET_MS - 1000) {
        this.stopped = true;
        this.since = null;
      }
      return null;
    }
    this.quietAt = null;
    if (s.watts !== this.last.watts) this.last = { watts: s.watts, t: s.t };
    if (!this.stopped && Number.isFinite(s.watts) && s.t - this.last.t >= STUCK_MS) return (this.since = null); // no legs do that
    if (this.since === null) [this.since, this.pedaled] = [s.t, []];
    const need = this.stopped ? SURE_MS : NEVER_STOPPED_MS;
    // judged over the last stretch only: a nudge every few seconds at a light adds up over a minute, but never fills ten seconds
    this.pedaled = [...this.pedaled.filter((t) => t >= s.t - need), s.t];
    return s.t - this.since >= need && this.pedaled.length * 1000 >= need * MOSTLY ? this.pedaled[0] : null;
  }
}

/**
 * Count the held seconds from `since` on as ridden, in every record the ride keeps.
 * @param ride
 *   samples: the ride log's own, unmarked in place, so the summary and the saved file agree with the screen
 *   ridden: each second given back, with the moving time it added (the zone clocks)
 * @returns the seconds given back
 */
export function giveBack(since: number, { samples, stats, coach, laps, workout, ridden = () => {} }: {samples: Loose[], stats: import('./metrics.ts').RideStats, coach: import('./coach.ts').Coach, laps: {add: (live: Loose, dt?: number) => void}, workout: import('./workout.ts').Workout, ridden?: (s: Loose, movedMs: number) => void}): Loose[] {
  const back = samples.filter((s) => s.held && s.t >= since);
  let last = since - 1000;
  workout.lastAt = last; // the interval's clock waited since the pause; it picks up where the legs did
  for (const s of back) {
    const dt = ran(s.t, last);
    last = s.t;
    delete s.held;
    if (workout.plan && !workout.plan.done) s.step = workout.plan.idx; // as app.ts tick marks a ridden second (ride-place.ts)
    const moved = stats.movingMs;
    stats.giveBack(s, dt);
    ridden(s, stats.movingMs - moved);
    coach.giveBack(s, dt);
    laps.add(s, dt);
    workout.tick({ now: s.t, live: s, phase: 'ramping' });
  }
  return back;
}

/**
 * One ride state each second (rebuild step 3, redesign.md). The app's tick
 * gathers everything it knows into this one plain object, then hands it to
 * every surface in turn, so Focus, Data and the voice all read the same
 * numbers for the same second. A future feature plugs in as a surface (or
 * an engine) that reads this object; it never reaches back into the sensors.
 *
 *   sources -> ride state -> engines (coach, director) -> surfaces
 */

/** Moving minutes before the Lab heart-rate creep tip may speak. */
export const DRIFT_TIP_MS = 20 * 60 * 1000;

/**
 * Heart-rate creep as a live cue. Coaching research (TrainingPeaks decoupling)
 * reads it over a long steady effort, so only a ride with no plan, after 20
 * moving minutes, and only with the Lab tip on. Data still shows the number.
 * @param {{plan: object|null, lab: Record<string, boolean>, movingMs: number, drift: number|null}} s
 * @returns {number|null}
 */
export function driftCue({ plan, lab, movingMs, drift }) {
  if (plan || !lab.drift || movingMs < DRIFT_TIP_MS) return null;
  return Number.isFinite(drift) ? drift : null;
}

/**
 * The zone every output shows: none while stopped, "settling" right after a
 * step change moves the band, otherwise below / in / above.
 * @param {string} phase
 * @param {boolean} settling
 * @param {string|null} band the coach's zone for the coached number
 */
export function shownZone(phase, settling, band) {
  if (phase === 'stopped') return null;
  return settling ? 'settling' : band;
}

/**
 * Lab switches as read from the page, by experiment id.
 * @param {DOMStringMap} dataset document.body.dataset
 * @param {string[]} ids
 */
export function labFlags(dataset, ids) {
  return Object.fromEntries(ids.map((id) => [id, dataset[`lab${id[0].toUpperCase()}${id.slice(1)}`] === 'on']));
}

/**
 * Build the second's ride state. Everything a surface may read is here.
 * @param {{now: number, live: object, phase: string, cue: string|null, mode: 'hr'|'power',
 *   zone: string|null, plan: object|null, snap: object, lab: Record<string, boolean>,
 *   ghost: object|null, breaths: number|null, inBand: number|null, lost?: string[]}} s
 *   lost: sensors silent long enough to count as gone (sensors.js SensorWatch)
 */
export function rideState(s) {
  const drift = driftCue({ plan: s.plan, lab: s.lab, movingMs: s.snap.movingMs ?? 0, drift: s.snap.driftPct ?? null });
  return Object.freeze({
    now: s.now,
    live: { ...s.live },
    phase: s.phase,
    cue: s.cue,
    mode: s.mode,
    zone: s.zone,
    plan: s.plan,
    snap: s.snap,
    // what cues may say about drift: only where it means something (driftCue)
    cueSnap: { ...s.snap, driftPct: drift },
    drift,
    ghost: s.lab.ghost ? s.ghost : null,
    breaths: s.breaths,
    inBand: s.inBand,
    lost: Object.freeze([...(s.lost ?? [])]),
    lab: s.lab,
  });
}

/**
 * Surfaces that draw from the ride state, in order. Each gets the same
 * frozen state; one that throws doesn't stop the others.
 */
export class Surfaces {
  constructor() {
    /** @type {{name: string, draw: (state: object) => void}[]} */
    this.list = [];
  }

  /** @param {string} name @param {(state: object) => void} draw */
  add(name, draw) {
    this.list.push({ name, draw });
    return this;
  }

  /** @param {object} state @param {(name: string, err: Error) => void} [onError] */
  draw(state, onError = () => {}) {
    for (const s of this.list) {
      try {
        s.draw(state);
      } catch (err) {
        onError(s.name, err);
      }
    }
  }
}

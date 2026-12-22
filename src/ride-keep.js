/**
 * One ride at a time, and none lost (ADR 0046). The ride under way is written to localStorage every few seconds
 * (ride-log.js) and stays there, open, until the rider says what becomes of it: Done files it into Past rides
 * (history.js), New ride throws it away. A page that closes in between changes nothing: the ride waits.
 *
 * A ride used to vanish when the phone closed the page and the rider came back more than half an hour later, or tapped
 * Start instead of Resume: the next one wrote over the only copy. If filing a kept ride fails, its log stays and is
 * filed the next time the app opens.
 */
import { RideLog } from './ride-log.js';
import { summarize } from './metrics.js';
import { rideSummary, saveBests, saveSteady } from './summary.js';
import { shouldKeep } from './history.js';

/**
 * A ride built from its log alone, as Past rides stores one. The workout it followed isn't in the log, so it reads as
 * a free ride.
 * @param {object} data a RideLog's data @param {{ftp: number, maxHr: number, lthr?: number|null, kg?: number|null}} rider
 * @param {object} [more] what rideSummary compares with: saved bests, past rides
 */
export function rideFromLog(data, { ftp, maxHr, lthr = null, kg = null }, more = {}) {
  const snap = summarize(data.samples);
  const sum = rideSummary({ samples: data.samples, np: snap.np, movingMs: snap.movingMs, elapsedMs: snap.elapsedMs, driftPct: snap.driftPct, ftp, maxHr, lthr, kg, free: true, ...more });
  return { startedAt: Date.parse(data.startedAt), sum, samples: data.samples, extra: { snap, inBand: null, totals: null, events: data.events } };
}

/** The rider keeps a ride: only now do its bests and its steady effort count for later ones. @param {Storage} storage @param {object} sum rideSummary @param {string} date YYYY-MM-DD */
export function countRide(storage, sum, date) {
  saveBests(storage, sum.bests ?? []);
  if (sum.steady) saveSteady(storage, { zone: sum.steady.zone, drift: sum.steady.drift, minutes: sum.steady.minutes }, date);
}

/**
 * File every kept log that isn't in Past rides yet. One whose save fails stays where it is, for the next time.
 * @param {{storage: Storage, history: import('./history.js').History, rider: object, note?: Function}} o
 * @returns {Promise<{id: number, sum: object}[]>} the ones filed now
 */
export async function fileLeftovers({ storage, history, rider, note = () => {} }) {
  const out = [];
  for (const { key, data } of RideLog.leftovers(storage)) {
    try {
      const ride = rideFromLog(data, rider);
      const { movingMs } = ride.extra.snap;
      const oldTest = data.open === undefined && movingMs < 60000; // before ADR 0046 a stop under a minute was meant to leave nothing
      if (shouldKeep({ demo: false, movingMs }) && !oldTest) {
        const had = await history.get(ride.startedAt);
        if ((had?.samples?.length ?? 0) < data.samples.length) {
          await history.save(ride);
          const back = await history.get(ride.startedAt);
          if (back?.samples?.length !== data.samples.length) throw new Error('it did not read back whole');
          out.push({ id: ride.startedAt, sum: ride.sum });
        }
      }
      RideLog.filed(storage, key, data.startedAt);
    } catch (err) {
      note('history-error', { error: String(err), at: 'leftover' });
    }
  }
  return out;
}

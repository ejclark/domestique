/**
 * No ride is lost (ADR 0045). The ride under way is written to localStorage every few seconds (ride-log.js); Past rides
 * live in IndexedDB (history.js). Between the two a ride used to be able to vanish: the phone or browser closed
 * mid-ride and came back more than half an hour later, or the rider tapped Start instead of Resume, or the save at
 * Stop failed, and the next ride wrote over the only copy. Now each log is filed into Past rides when the app opens,
 * and a log that isn't filed is set aside before a new ride starts (RideLog.start). It is only let go once it reads
 * back from Past rides whole.
 */
import { RideLog } from './ride-log.js';
import { summarize } from './metrics.js';
import { rideSummary } from './summary.js';
import { shouldKeep } from './history.js';

/**
 * A ride built from its log alone, as Past rides stores one. The workout it followed isn't in the log, so it reads as
 * a free ride.
 * @param {object} data a RideLog's data @param {{ftp: number, maxHr: number, lthr?: number|null, kg?: number|null}} rider
 */
export function rideFromLog(data, { ftp, maxHr, lthr = null, kg = null }) {
  const snap = summarize(data.samples);
  const sum = rideSummary({ samples: data.samples, np: snap.np, movingMs: snap.movingMs, elapsedMs: snap.elapsedMs, driftPct: snap.driftPct, ftp, maxHr, lthr, kg, free: true });
  return { startedAt: Date.parse(data.startedAt), sum, samples: data.samples, extra: { snap, inBand: null, totals: null, events: data.events } };
}

/**
 * File every log that isn't in Past rides yet. A log whose save fails stays where it is, for the next time.
 * @param {{storage: Storage, history: import('./history.js').History, rider: object, riding?: boolean, note?: Function}} o
 *   riding: a ride is under way, so the current log is not a leftover
 * @returns {Promise<{id: number, sum: object, snap: object, kind?: string, cutOff: boolean, data: object}[]>} the ones filed now
 */
export async function fileLeftovers({ storage, history, rider, riding = false, note = () => {} }) {
  const out = [];
  for (const { key, data } of RideLog.leftovers(storage)) {
    if (riding && key === RideLog.KEY) continue;
    try {
      const ride = rideFromLog(data, rider);
      if (!shouldKeep({ demo: false, movingMs: ride.extra.snap.movingMs })) continue;
      const had = await history.get(ride.startedAt);
      const longer = !had || (had.samples?.length ?? 0) < data.samples.length;
      if (longer) {
        await history.save({ ...ride, extra: { ...ride.extra, ...(had?.kind ? { kind: had.kind } : {}) } });
        const back = await history.get(ride.startedAt);
        if (back?.samples?.length !== data.samples.length) throw new Error('it did not read back whole');
        out.push({ id: ride.startedAt, sum: ride.sum, snap: ride.extra.snap, kind: had?.kind, had: had?.sum ?? null, cutOff: !RideLog.stopped(data), data });
      }
      RideLog.filed(storage, key, data.startedAt);
    } catch (err) {
      note('history-error', { error: String(err), at: 'leftover' });
    }
  }
  return out;
}

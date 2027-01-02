/**
 * What else changes on this device when a ride or lift comes in from another one (ADR 0067): a ride's bests count here too, so
 * the next ride isn't told it beat a record it didn't. What a lift changes is the lifting page's business (settleLift in strength/settle.js).
 */
import { loadBests, saveBests, saveSteady } from '../summary.js';
import { uncountRide } from '../ride-keep.js';
import { localDay } from '../day.js';

/** @param {Storage} storage @param {object} row @param {object|null} had what this device had of it @param {object[]} [kept] the sums of the other rides kept here */
export function rideCame(storage, row, had, kept = []) {
  if (!row.sum) return;
  const counted = Boolean(had && !had.discarded);
  if (row.discarded) { if (counted) uncountRide(storage, row.sum, kept); return; }
  if (counted) return;
  // a saved best with no ride behind it here is still a best: only ever raised
  saveBests(storage, (row.sum.bests ?? []).filter((b) => b.w > (loadBests(storage)[b.sec] ?? 0)));
  if (row.sum.steady) saveSteady(storage, { zone: row.sum.steady.zone, drift: row.sum.steady.drift, minutes: row.sum.steady.minutes }, localDay(row.id));
}

/**
 * What else changes on this device when a ride or lift comes in from another one (ADR 0067): a ride's bests count here too, so
 * the next ride isn't told it beat a record it didn't; a lift joins the lifting page's list, and the newest one sets the weights.
 */
import { loadBests, saveBests, saveSteady } from '../summary.js';
import { uncountRide } from '../ride-keep.js';
import { KEEP, StrengthStore, mergeLifts } from '../strength/store.js';

/** What the lifting page's list holds of a lift; the rest is the row's own (liftDetail in lift-rows.js). */
const LISTED = ['dayId', 'name', 'at', 'coached', 'minutes', 'setsDone', 'setsPlanned', 'reps', 'upCount', 'lifts', 'changed', 'counted'];

/** @param {Storage} storage @param {object} row @param {object|null} had what this device had of it @param {object[]} [kept] the sums of the other rides kept here */
export function rideCame(storage, row, had, kept = []) {
  if (!row.sum) return;
  const counted = Boolean(had && !had.discarded);
  if (row.discarded) { if (counted) uncountRide(storage, row.sum, kept); return; }
  if (counted) return;
  // a saved best with no ride behind it here is still a best: only ever raised
  saveBests(storage, (row.sum.bests ?? []).filter((b) => b.w > (loadBests(storage)[b.sec] ?? 0)));
  if (row.sum.steady) saveSteady(storage, { zone: row.sum.steady.zone, drift: row.sum.steady.drift, minutes: row.sum.steady.minutes }, new Date(row.id).toISOString().slice(0, 10));
}

/** @param {Storage} storage @param {object} row @returns {boolean} whether the list took it */
export function liftCame(storage, row) {
  if (!row.at) return false;
  return new StrengthStore(storage).edit((d) => {
    const said = Object.fromEntries(LISTED.filter((k) => row[k] !== undefined).map((k) => [k, row[k]]));
    const others = d.sessions.filter((s) => s.at !== row.at);
    const newest = others.every((s) => s.at < row.at);
    // a full list drops nothing of its own for an old one: that one has its row
    if (others.length >= KEEP && !newest) return;
    d.sessions = [...others, said].sort((a, b) => b.at - a.at);
    if (newest && row.weights) mergeLifts(d, row.weights);
  }, { again: false });
}

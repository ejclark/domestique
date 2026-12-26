/**
 * What else changes on this device when a ride or lift comes in from another one (ADR 0067): a ride's bests count here too, so
 * the next ride isn't told it beat a record it didn't; a lift joins the lifting page's list, and the newest one sets the weights.
 */
import { loadBests, saveBests, saveSteady } from '../summary.js';
import { uncountRide } from '../ride-keep.js';
import { K } from '../saved.js';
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

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Off the list the lifting page reads. @param {Storage} storage @param {number} at */
export const offTheList = (storage, at) => new StrengthStore(storage).edit((d) => {
  d.sessions = d.sessions.filter((s) => s.at !== at);
  if (d.forRows) d.forRows = d.forRows.filter((x) => x.at !== at);
}, { again: false });

/**
 * The next weights it had set go back to what the newest other lift left, or to the start. One changed since, by a later lift or by
 * hand, stays. @param {Storage} storage @param {{id: number, weights?: object}} row @param {object[]} rows the lifts kept here
 */
export const weightsBack = (storage, row, rows) => new StrengthStore(storage).edit((d) => {
  const others = rows.filter((r) => !r.discarded && r.id !== row.id).sort((a, b) => b.id - a.id);
  for (const [ex, set] of Object.entries(row.weights ?? {})) {
    const now = d.lifts[ex];
    if (!now || !Object.entries(set).every(([k, v]) => same(now[k], v))) continue;
    const was = others.find((r) => r.weights?.[ex])?.weights[ex];
    if (was) d.lifts[ex] = was;
    else delete d.lifts[ex];
  }
}, { again: false });

/** @param {Storage} storage @param {object} row @returns {boolean} whether the list took it */
export function liftCame(storage, row) {
  if (row.discarded) return offTheList(storage, row.id); // its weights go back once the round is over (follow.js)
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

/**
 * The list and the rows say the same again (ADR 0103): a lift that came while the phone had no room, or just before the page closed, joins the
 * list now; one thrown away meanwhile leaves it. A round fetches nothing twice, so nobody else would. Lifts older than a full list stay out.
 * @param {Storage} storage @param {object[]} rows every lift kept here @returns {boolean} whether the list changed
 */
export function settleLifts(storage, rows) {
  if (storage.getItem(K.liftOpen)) return false; // a full phone keeps a finished lift open: finishing it again adds it
  const { sessions } = new StrengthStore(storage);
  const listed = new Set(sessions.map((s) => s.at));
  const oldest = sessions.length >= KEEP ? Math.min(...listed) : 0;
  let changed = false;
  for (const row of [...rows].sort((a, b) => a.id - b.id)) {
    if (row.discarded ? !listed.has(row.id) : listed.has(row.id) || !(row.id > oldest)) continue;
    const did = liftCame(storage, row);
    if (did && row.discarded) weightsBack(storage, row, rows);
    changed ||= did;
  }
  return changed;
}

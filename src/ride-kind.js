/**
 * Test or ride (ADR 0045). Eric stops and starts many short rides to try the app out; they are kept, but apart: a test
 * sets no record, moves no average and is no "last time". The app decides by itself (under 10 moving minutes is a
 * test), says so on the finish screen, and one tap changes it. The rider's own choice is stored with the ride (`kind`);
 * the app's guess is not, so the rule can change without touching a stored ride.
 */
import { BESTS_KEY, STEADY_KEY, loadBests, saveBests, loadSteady, saveSteady } from './summary.js';

/** Our own line: a warm-up song is a test, a short class is a ride. */
export const TEST_UNDER_MS = 10 * 60000;

/** @param {number} movingMs @returns {'test'|'ride'} the app's guess */
export const guessKind = (movingMs) => (movingMs < TEST_UNDER_MS ? 'test' : 'ride');

/**
 * A stored ride's kind: the rider's choice, else the guess from its moving time. One with no time to judge by (an
 * old shape) counts as a ride, so nothing real is hidden.
 * @param {{kind?: string, snap?: {movingMs?: number}, sum?: {moveHours?: number}}} row
 * @returns {'test'|'ride'}
 */
export function kindOf({ kind, snap, sum }) {
  if (kind === 'test' || kind === 'ride') return kind;
  const ms = snap?.movingMs ?? (sum?.moveHours ?? NaN) * 3600000;
  return Number.isFinite(ms) ? guessKind(ms) : 'ride';
}

/** The rides that count toward records, averages, trends and "last time". @template T @param {T[]} rows @returns {T[]} */
export const counted = (rows) => rows.filter((r) => kindOf(r) === 'ride');

/** A ride now counts: its bests and its steady effort are kept for later rides. @param {Storage} storage @param {object} sum rideSummary @param {string} date YYYY-MM-DD */
export function countRide(storage, sum, date) {
  saveBests(storage, sum.bests ?? []);
  if (sum.steady) saveSteady(storage, { zone: sum.steady.zone, drift: sum.steady.drift, minutes: sum.steady.minutes }, date);
}

/**
 * It no longer counts: a best it holds goes back to the best of the rides that still do, or to what stood before it.
 * @param {Storage} storage @param {object} sum @param {{sum: object}[]} others the rides that still count, without this one
 */
export function uncountRide(storage, sum, others) {
  const saved = loadBests(storage);
  for (const { sec, w } of sum.bests ?? []) {
    if (saved[sec] !== w) continue; // someone else's record
    const rest = [sum.saved?.[sec], ...others.map((r) => r.sum?.bests?.find((b) => b.sec === sec)?.w)].filter(Number.isFinite);
    if (rest.length) saved[sec] = Math.max(...rest);
    else delete saved[sec];
  }
  storage.setItem(BESTS_KEY, JSON.stringify(saved));
  if (!sum.steady) return;
  const list = loadSteady(storage);
  const i = list.findLastIndex((r) => r.zone === sum.steady.zone && r.drift === sum.steady.drift && r.minutes === sum.steady.minutes);
  if (i >= 0) storage.setItem(STEADY_KEY, JSON.stringify(list.toSpliced(i, 1)));
}

/**
 * Has a kept ride reached the rider's record (Garmin or Strava), or does it live only on this phone? Garmin is the
 * record (CLAUDE.md), so the start screen says in one small line when a ride never got there, and leads to that ride
 * (Eric, Dec 22: the last ride's buttons are "only relevant at a key window", so they live with the ride, not here).
 *
 * What the app can know: the file was made here (a tap on Save for Garmin or Strava), the rider said their watch has
 * it, or intervals.icu, which Garmin feeds, lists a ride at that time. Without any of these it says it can't tell.
 * Pure but for the two storage helpers; numbers in, words out.
 */
import { dayLabel } from './format.js';
import { SPAN_DAYS } from './icu.js';
import { K } from './saved-keys.js';

/** Start times of rides whose file was made here, or that the rider said are there already. */
export const HOME_KEY = K.rideHome;
const HOUR = 3600000;
/** Our own choices: how far back the line looks, and how long a watch may take to sync before "not there" is said. */
export const LOOK_BACK = 14 * 24 * HOUR;
export const SYNC_WAIT = 6 * HOUR;
/** A phone and a watch are rarely started on the same second. Our own margin. */
const EARLY = 20 * 60000;

/** @param {{getItem: (k: string) => string|null}} storage @returns {number[]} */
export function loadHome(storage) {
  try {
    const kept = JSON.parse(storage.getItem(HOME_KEY));
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
}

/** Note a ride as gone home. @param {Storage} storage @param {number} id its start, as history.js keeps it */
export function markHome(storage, id) {
  storage.setItem(HOME_KEY, JSON.stringify([...new Set([...loadHome(storage), id])].slice(-50)));
}

/**
 * Where one kept ride stands.
 * @param {number} id its start
 * @param {{home: number[], read: {at: number, rideSpans?: [number, number][]|null}|null}} o read: the last good intervals.icu read
 * @returns {'home'|'waiting'|'missing'|'unknown'} missing: intervals.icu was read well after it and doesn't list it
 */
export function whereIs(id, { home, read }) {
  if (home.includes(id)) return 'home';
  if (!read?.rideSpans) return 'unknown';
  if (read.rideSpans.some(([from, to]) => id >= from - EARLY && id <= to)) return 'home';
  if (read.at - id > SPAN_DAYS * 24 * HOUR) return 'unknown'; // older than what was read
  return read.at >= id + SYNC_WAIT ? 'missing' : 'waiting';
}

/**
 * The start screen's line, or null when every recent ride is home or may still be on its way.
 * @param {{id: number, sum: {moving?: string}}[]} rides newest first
 * @param {{home: number[], read: object|null, now: number, timeZone?: string}} o
 * @returns {{text: string, ids: number[]}|null}
 */
export function homeLine(rides, { home, read, now, timeZone }) {
  const out = rides.filter((r) => now - r.id < LOOK_BACK).map((r) => ({ ...r, at: whereIs(r.id, { home, read }) })).filter((r) => r.at === 'missing' || r.at === 'unknown');
  if (!out.length) return null;
  const known = out.every((r) => r.at === 'missing');
  const what = out.length > 1 ? `${out.length} rides` : `${dayLabel(out[0].id, timeZone, { weekday: true })}, ${out[0].sum.moving}`;
  return { text: `${what}: ${known ? 'not on Garmin yet' : 'saved to Garmin? I can\u2019t tell'}`, ids: out.map((r) => r.id) };
}

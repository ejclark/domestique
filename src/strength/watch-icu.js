/**
 * The watch's own count of a workout, fetched by itself (ADR 0039): Garmin already sends every activity to
 * intervals.icu, and intervals.icu hands back the file the watch wrote. So: find the activity that was recorded while
 * this workout ran, open its file, read its sets. Uses the key saved on the ride page (src/icu.js); it goes only to
 * intervals.icu, in the header.
 */
import { authHeader, viaStrava } from '../icu.js';
import { parseFit, fitsFromZip } from '../fit.js';

const API = 'https://intervals.icu/api/v1';
/** The watch can be started this long before the first set, or stopped this long after the last. */
export const LOOSE_MS = 20 * 60000;
const DAY = 86400000;
const day = (ms) => new Date(ms).toISOString().slice(0, 10);

/** The activity's start on the world's clock. @param {{start_date?: string}} a */
const startOf = (a) => Date.parse(a?.start_date ?? '');

/**
 * The activity that covers most of the workout, or null. Strava copies are skipped: their files can't be read.
 * @param {object[]} acts intervals.icu's activity list @param {{at: number, end: number}} workout
 */
export function findActivity(acts, { at, end }) {
  const shared = (a) => {
    const from = startOf(a);
    const to = from + (a.elapsed_time ?? a.icu_recording_time ?? 0) * 1000;
    return Math.min(end, to) - Math.max(at, from);
  };
  const near = (acts ?? []).filter((a) => a?.id && !viaStrava(a) && !/Ride|Run|Walk|Swim/.test(a.type ?? '') && shared(a) > 0);
  return near.sort((a, b) => shared(b) - shared(a))[0] ?? null;
}

/** The FIT file inside whatever arrived: plain, gzipped (as intervals.icu stores it) or a zip. @param {ArrayBuffer} buf */
export async function unpackFit(buf) {
  const b = new Uint8Array(buf);
  if (b[0] === 0x1f && b[1] === 0x8b) return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (b[0] === 0x50 && b[1] === 0x4b) return (await fitsFromZip(buf))[0] ?? new ArrayBuffer(0);
  return buf;
}

/** The lifting sets in a file, or null when it isn't one we can read. @param {ArrayBuffer} buf */
export async function setsInFile(buf) {
  try {
    return parseFit(await unpackFit(buf)).sets;
  } catch {
    return null;
  }
}

/**
 * Ask intervals.icu for the sets the watch counted during a workout.
 * @param {{athlete: string, key: string}} creds @param {{at: number, end: number}} workout
 * @param {{fetchFn?: typeof fetch}} [o]
 * @returns {Promise<{state: 'found'|'waiting'|'no-sets'|'key'|'offline', sets?: object[]}>} waiting: not there yet; no-sets: recorded, but it isn't a Strength activity
 */
export async function readWatch({ athlete, key }, workout, { fetchFn = globalThis.fetch } = {}) {
  const headers = { Authorization: authHeader(key) };
  try {
    const list = await fetchFn(`${API}/athlete/${encodeURIComponent(athlete || '0')}/activities?oldest=${day(workout.at - DAY)}&newest=${day(workout.end + DAY)}`, { headers });
    if (list.status === 401 || list.status === 403) return { state: 'key' };
    if (!list.ok) return { state: 'offline' };
    const act = findActivity(await list.json(), workout);
    if (!act) return { state: 'waiting' };
    const file = await fetchFn(`${API}/activity/${encodeURIComponent(act.id)}/file`, { headers });
    if (!file.ok) return { state: 'offline' };
    const sets = await setsInFile(await file.arrayBuffer());
    return sets?.length ? { state: 'found', sets } : { state: 'no-sets' };
  } catch {
    return { state: 'offline' };
  }
}

/**
 * intervals.icu, read with the rider's own personal API key (Eric, Dec 19:
 * "Intervals.icu is setup"; it syncs his Garmin rides as an official Garmin
 * partner). First slice: FTP and threshold heart rate from his cycling sport
 * settings, the day that FTP took effect, and his power curve for the last
 * 6 weeks (or the last year when those weeks hold no curve).
 *
 * The key: intervals.icu's API terms say credentials "must not be ...
 * embedded in publicly distributed code or client-side assets". So the key
 * is never in the app's code: the rider types it into Settings, it is kept
 * only in this phone's storage under one name, sent only to intervals.icu
 * in the Authorization header (basic auth, user API_KEY, as its guide says),
 * never in an address, the event log, a ride file or memory, and Forget
 * removes it.
 *
 * Browser calls: intervals.icu's developer said its /api/v1/ endpoints
 * support CORS (forum, Feb 2023); the internal ones don't.
 */

import { quarters, historyPath, parseHistory, eftpPoints } from './icu-history.js';
import { parseWellness } from './readiness.js';
import { isoDayLabel } from './format.js';
import { K } from './saved-keys.js';

export const ICU_KEY = K.icu;
/** The last read, never the key (icu-ui.js writes it; the Today page reads it). */
export const ICU_LAST = K.icuLast;
const BASE = 'https://intervals.icu/api/v1/athlete/';
const DAY = 86400000;
/** The app's curve lengths (summary.js BEST_WINDOWS), kept here to avoid an import cycle. */
const LENGTHS = [10, 30, 60, 180, 600, 1200, 1800, 3600];

/** @param {Storage} storage @returns {{athlete: string, key: string}|null} */
export function loadIcu(storage) {
  try {
    const v = JSON.parse(storage.getItem(ICU_KEY));
    return v?.key ? { athlete: v.athlete || '0', key: v.key } : null;
  } catch {
    return null;
  }
}

/** Keep the athlete ID and key on this phone; an empty key keeps nothing. */
export function saveIcu(storage, { athlete, key }) {
  const k = String(key ?? '').trim();
  if (!k) return forgetIcu(storage);
  storage.setItem(ICU_KEY, JSON.stringify({ athlete: String(athlete ?? '').trim() || '0', key: k }));
}

/** @param {Storage} storage */
export function forgetIcu(storage) {
  storage.removeItem(ICU_KEY);
}

/** "•••• 6789": enough to recognise the key, not enough to use it. */
export const maskKey = (key) => `•••• ${String(key).slice(-4)}`;

/** Basic auth as intervals.icu documents it for a personal key. */
export const authHeader = (key) => `Basic ${btoa(`API_KEY:${key}`)}`;

/** FTP and threshold heart rate from the cycling sport settings. */
export function parseAthlete(json) {
  const ride = (json?.sportSettings ?? []).find((s) => (s.types ?? []).some((t) => /Ride/.test(t)));
  const num = (v) => (Number.isFinite(v) && v > 0 ? v : null);
  return { ftp: num(ride?.ftp), lthr: num(ride?.lthr) };
}

/**
 * The power curve at the app's lengths; values or watts, whichever it sends.
 * The response shape is unverified against a real account: read a curve
 * inside `list` or at the top level.
 */
export function parseCurve(json) {
  const c = json?.list?.[0] ?? (json?.secs ? json : null);
  if (!c?.secs) return { bests: [] };
  const w = c.watts ?? c.values ?? []; // the live answer carries both; watts names the unit (contract check, Dec 19)
  const bests = LENGTHS.map((sec) => ({ sec, w: w[c.secs.indexOf(sec)] })).filter((b) => Number.isFinite(b.w) && b.w > 0);
  return { bests };
}

/**
 * The day FTP took effect: the first ride of the newest unbroken run of rides
 * that carry it (each intervals.icu ride keeps the FTP used for it).
 * @param {{start_date_local: string, icu_ftp?: number}[]} acts
 * @returns {string|null} YYYY-MM-DD
 */
export function ftpSince(acts, ftp) {
  return sinceRun(acts, 'icu_ftp', ftp);
}

/** The same rule for any per-ride field (threshold heart rate rides as `lthr`, unverified). */
export function sinceRun(acts, field, value) {
  const rides = (acts ?? []).filter((a) => a?.start_date_local && Number.isFinite(a[field])).sort((a, b) => b.start_date_local.localeCompare(a.start_date_local));
  let since = null;
  for (const a of rides) {
    if (a[field] !== value) break;
    since = a.start_date_local.slice(0, 10);
  }
  return since;
}

/** A ride intervals.icu got from Strava: Strava's API terms stop it passing these on to other apps (intervals.icu forum, 2024-25). */
export const viaStrava = (a) => a?.source === 'STRAVA' || /strava/i.test(String(a?._note ?? ''));
const hasPower = (a) => [a?.icu_average_watts, a?.average_watts, a?.icu_weighted_avg_watts].some((w) => Number.isFinite(w) && w > 0) || a?.device_watts === true;

/**
 * Why a power curve might be empty: the rides intervals.icu shared for the
 * last `days`, how many came through Strava, and how many carry power.
 * @returns {{recent: number, strava: number, power: number}}
 */
export function rideCounts(acts, now, days = 42) {
  const from = new Date(now - days * DAY).toISOString().slice(0, 10);
  const all = (acts ?? []).filter((a) => a && (!a.type || /Ride/.test(a.type)) && String(a.start_date_local ?? '9').slice(0, 10) >= from);
  const readable = all.filter((a) => !viaStrava(a));
  // The same ride can arrive twice (Eric's Peloton rides reach both Garmin and Strava): a Strava ride
  // starting within 10 minutes of a readable one is that ride's copy, so it isn't counted again or as hidden.
  const t = (a) => Date.parse(`${String(a.start_date_local ?? '').slice(0, 19)}Z`);
  const twin = (a) => readable.some((r) => Math.abs(t(r) - t(a)) <= TWIN_MS);
  const strava = all.filter(viaStrava);
  const dupes = strava.filter(twin).length;
  return { recent: all.length - dupes, strava: strava.length - dupes, power: readable.filter(hasPower).length, dupes };
}
const TWIN_MS = 10 * 60000;

/** Plain words for a failed call; never the key. */
function failure(status) {
  if (status === 401 || status === 403) return 'intervals.icu turned the key down. Check the key and athlete ID in its Developer Settings.';
  if (status === 429) return 'intervals.icu asked to slow down. Try again in a minute.';
  return `intervals.icu answered with an error (${status}). Try again later.`;
}

/** How far back rideSpans lists rides. */
export const SPAN_DAYS = 30;
/** Start and end of each ride listed lately, so a ride kept here can be found there (ride-home.js); null when one can't be read, so nothing is called missing.
 * @returns {[number, number][]|null} */
export function rideSpans(acts, now) {
  // a ride that came through Strava can lack its type, its length and the world's time: then the phone's own clock, and up to 3 h
  const spans = (acts ?? []).filter((a) => a && (!a.type || /Ride/.test(a.type)))
    .map((a) => [Date.parse(a.start_date ?? String(a.start_date_local ?? '').slice(0, 19)), a.elapsed_time ?? a.icu_recording_time ?? a.moving_time ?? 3 * 3600]);
  if (spans.some(([from]) => Number.isNaN(from))) return null;
  return spans.filter(([from]) => now - from < SPAN_DAYS * DAY).map(([from, sec]) => [from, from + sec * 1000]);
}

/**
 * Read FTP, threshold heart rate, when FTP took effect, and the 6-week power curve.
 * @param {{athlete: string, key: string}} creds
 * @param {{fetchFn?: typeof fetch, now?: number}} [opts]
 */
export async function readIcu({ athlete, key }, { fetchFn = globalThis.fetch, now = Date.now() } = {}) {
  const get = async (path) => {
    const res = await fetchFn(`${BASE}${encodeURIComponent(athlete || '0')}${path}`, { headers: { Authorization: authHeader(key), Accept: 'application/json' } });
    if (!res.ok) throw Object.assign(new Error('http'), { status: res.status });
    return res.json();
  };
  try {
    const { ftp, lthr } = parseAthlete(await get(''));
    let curve = { ...parseCurve(await get('/power-curves.json?type=Ride&curves=42d')), window: '42d' };
    if (!curve.bests.length) {
      // Eric's fitness chart was flat since late October: an empty 6 weeks may just mean few rides.
      // Fall back to the last year ("1y", unverified id: a refusal leaves the curve empty).
      const year = await get('/power-curves.json?type=Ride&curves=1y').then(parseCurve, () => ({ bests: [] }));
      curve = { ...year, window: '1y' };
    }
    const oldest = new Date(now - 365 * DAY).toISOString().slice(0, 10);
    const newest = new Date(now).toISOString().slice(0, 10);
    const acts = await get(`/activities?oldest=${oldest}&newest=${newest}`);
    const since = ftp ? ftpSince(acts, ftp) : null;
    const rides = (acts ?? []).filter((a) => Number.isFinite(a?.icu_ftp));
    const atLeast = !!since && rides.length > 0 && rides.every((a) => a.icu_ftp === ftp); // the run reaches back past the rides read
    const lthrSince = lthr ? sinceRun(acts, 'lthr', lthr) : null;
    // bests per quarter and the eFTP trend (icu-history.js); a refused history leaves it empty
    const qs = quarters(now);
    const history = await get(historyPath(qs)).then((j) => parseHistory(j, qs), () => null);
    // Garmin sleep, HRV and resting heart rate for readiness (readiness.js); a refused read leaves it empty
    const wellness = await get(`/wellness?oldest=${new Date(now - 90 * DAY).toISOString().slice(0, 10)}&newest=${newest}`).then(parseWellness, () => []);
    return { ok: true, at: now, ftp, lthr, ftpSince: since, ftpAtLeast: atLeast, lthrSince, curve, rides: rideCounts(acts, now, curve.window === '1y' ? 365 : 42), history, eftp: eftpPoints(acts), wellness, rideSpans: rideSpans(acts, now), ridesWithPower90: rideCounts(acts, now, 90).power };
  } catch (err) {
    return { ok: false, at: now, error: err?.status ? failure(err.status) : "Couldn't reach intervals.icu from this page: no connection, or it didn't let this page read the answer." };
  }
}

const day = (iso) => isoDayLabel(iso);
const len = (sec) => (sec === 3600 ? 'hour' : '20 min');

/** One line for Settings. @param {Awaited<ReturnType<typeof readIcu>>} r @param {number} mine the FTP set here */
export function icuText(r, mine) {
  if (!r?.ok) return r?.error ?? '';
  const parts = [];
  if (r.ftp) parts.push(`FTP ${r.ftp} W${r.ftpSince ? ` since ${r.ftpAtLeast ? 'at least ' : ''}${day(r.ftpSince)}` : ''}${mine && mine !== r.ftp ? ` (yours here is ${mine} W)` : ''}`);
  if (r.lthr) parts.push(`threshold heart rate ${r.lthr} bpm`);
  const head = parts.length ? `intervals.icu: ${parts.join(', ')}.` : 'intervals.icu: no cycling FTP set there yet.';
  const pick = (r.curve?.bests ?? []).filter((b) => b.sec === 1200 || b.sec === 3600);
  const tail = pick.length ? ` ${pick.map((b, i) => `${i ? 'best' : 'Best'} ${len(b.sec)}${i ? '' : ' in 6 weeks'} ${b.w} W`).join(', ')}.` : ' No power curve for the last 6 weeks yet.';
  return head + tail;
}

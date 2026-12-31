/**
 * Your usual week, typed once and kept on this phone: which days you ride, lift and work, and at what time. The first step
 * toward a calendar, with no sign-in. A day is 0 (Monday) to 6. Times are "HH:MM" or empty: an empty time means any time.
 */
import { K } from '../saved-keys.js';

export const WEEK_KEY = K.week;
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const KINDS = ['lift', 'ride', 'work'];

const blank = () => ({ set: false, lift: { days: [], at: '', weekend: '' }, ride: { days: [], at: '', weekend: '' }, work: { days: [], from: '', to: '', back: '' } });
const time = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v ?? '') ? v : '');
const days = (v) => [...new Set((Array.isArray(v) ? v : []).filter((d) => Number.isInteger(d) && d >= 0 && d < 7))].sort();

/** Anything at all in, a whole week out. */
export function cleanWeek(v) {
  const b = blank();
  if (!v || typeof v !== 'object') return b;
  const session = (k) => ({ days: days(v[k]?.days), at: time(v[k]?.at), weekend: time(v[k]?.weekend) });
  return { set: Boolean(v.set), lift: session('lift'), ride: session('ride'),
    work: { days: days(v.work?.days), from: time(v.work?.from), to: time(v.work?.to), back: /^\d{4}-\d\d-\d\d$/.test(v.work?.back ?? '') ? v.work.back : '' } };
}

/** @param {Storage} storage */
export function loadWeek(storage) {
  try {
    return cleanWeek(JSON.parse(storage.getItem(WEEK_KEY)));
  } catch {
    return blank();
  }
}

/** Keep it; false when the phone won't. @param {Storage} storage */
export function saveWeek(storage, week) {
  try {
    storage.setItem(WEEK_KEY, JSON.stringify({ ...cleanWeek(week), set: true }));
    return true;
  } catch {
    return false;
  }
}

/** "18:00" as minutes after midnight, or null. */
export const minutesOf = (hhmm) => (time(hhmm) ? Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)) : null);

/** Is this kind of session on that day? null while the week hasn't been set: the page doesn't know. */
export const plannedOn = (week, kind, dow) => (week.set ? week[kind].days.includes(dow) : null);

/** Its time that day, in minutes, or null for any time. */
export const timeOn = (week, kind, dow) => minutesOf(dow > 4 && week[kind].weekend ? week[kind].weekend : week[kind].at);

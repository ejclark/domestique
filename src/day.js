/**
 * Which day it is for the rider, by the clock on their own wall. Pure, and the only place that works it out (test/lessons/a-day-of-its-own.js).
 * Two days have a name, and a screen asks for the one it means:
 *   localDay: the calendar's. Garmin files sleep and rides under it, and a tape reading is written down under it.
 *   liftDay: a day of lifting, which ends at 3 at night. Every "today", "that day" and "that week" of a workout goes by it.
 */

/**
 * The calendar day a moment falls on where the rider is, "YYYY-MM-DD": the day Garmin and intervals.icu file a night's sleep
 * under. Never toISOString's day, which is the day in Greenwich: in Iowa that one is tomorrow from 6 PM (7 PM in summer).
 * @param {number} at ms
 */
export function localDay(at) {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Midnight by this phone's calendar, n days on. @param {number} t ms @returns {number} ms */
export function dayAt(t, n = 0) {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}
/** A day of lifting ends at this hour, by this phone's clock, not at midnight (our own number). */
export const NIGHT = 3;
/** The day of lifting a moment belongs to, as its midnight: 1 at night is still the evening before. Written down, it is localDay(liftDay(t)). @param {number} t ms */
export const liftDay = (t) => dayAt(t, new Date(t).getHours() < NIGHT ? -1 : 0);
/** A moment in the middle of a day, to look at the plan as it stands on that day: midnight itself still belongs to the evening before. */
export const noonOf = (day) => new Date(day).setHours(12);
/** 0 = Monday. */
export const dowOf = (t) => (new Date(t).getDay() + 6) % 7;
/** The midnight that the week of a moment begins at. For a workout: mondayOf(liftDay(t)). */
export const mondayOf = (t) => dayAt(t, -dowOf(t));

/**
 * How many calendar days a kept day lies before today: 0 today, 1 yesterday, below 0 still to come. Counted in days, not
 * in hours, so neither the time of day nor a day of 23 or 25 hours moves it.
 * @param {string} iso "YYYY-MM-DD" @param {number} now ms
 */
export const daysAgo = (iso, now) => (Date.parse(`${localDay(now)}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86400000;

/**
 * The day in Greenwich. Nobody's own day, and never one to keep or to show: for the edge of a range asked of a service, which has a day to
 * spare, and to count on from a written day at noon there. Who may ask for it is listed in test/day.test.js.
 * @param {number} at ms
 */
export const greenwichDay = (at) => new Date(at).toISOString().slice(0, 10);

/** Which day it is for the rider, by the clock on their own wall. Pure. */

/**
 * The calendar day a moment falls on where the rider is, "YYYY-MM-DD": the day Garmin and intervals.icu file a night's sleep
 * under. Never toISOString's day, which is the day in Greenwich: in Iowa that one is tomorrow from 6 PM (7 PM in summer).
 * @param {number} at ms
 */
export function localDay(at) {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * How many calendar days a kept day lies before today: 0 today, 1 yesterday, below 0 still to come. Counted in days, not
 * in hours, so neither the time of day nor a day of 23 or 25 hours moves it.
 * @param {string} iso "YYYY-MM-DD" @param {number} now ms
 */
export const daysAgo = (iso, now) => (Date.parse(`${localDay(now)}T00:00:00Z`) - Date.parse(`${iso}T00:00:00Z`)) / 86400000;

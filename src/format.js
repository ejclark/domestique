/**
 * One place for how Domestique writes dates, clock times, ride lengths and
 * durations, so every screen says the same thing the same way (parts
 * inventory: 6+ date builders and 5 length labels had drifted, and two dates
 * ignored the rider's time zone). Pure; every date takes the time zone
 * explicitly, and undefined means the device's own zone.
 */

/**
 * A day: "Dec 19", or "Sat, Dec 19" with weekday.
 * @param {number|Date} at ms or Date @param {string|undefined} timeZone
 * @param {{weekday?: boolean}} [o]
 */
export function dayLabel(at, timeZone, { weekday = false } = {}) {
  return new Date(at).toLocaleDateString('en-US', { ...(weekday ? { weekday: 'short' } : {}), month: 'short', day: 'numeric', timeZone });
}

/**
 * A calendar day kept as "YYYY-MM-DD" (wellness, intervals.icu): read at
 * noon UTC so no time zone can move it to the day before or after.
 * @param {string} iso @param {{weekday?: boolean}} [o]
 */
export function isoDayLabel(iso, o = {}) {
  return dayLabel(Date.parse(`${iso}T12:00:00Z`), 'UTC', o);
}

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

/**
 * A clock time: "7:05 PM", or "7:05:09 PM" with seconds.
 * @param {number|Date} at @param {string|undefined} timeZone @param {{seconds?: boolean}} [o]
 */
export function clockLabel(at, timeZone, { seconds = false } = {}) {
  return new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...(seconds ? { second: '2-digit' } : {}), timeZone });
}

/**
 * A ride length for bests and records: "30 s", "5 min", "1 hour"; short
 * writes "1 h" (chart ticks); adjective writes "5-minute", "1-hour".
 * @param {number} sec @param {{short?: boolean, adjective?: boolean}} [o]
 */
export function lengthLabel(sec, { short = false, adjective = false } = {}) {
  if (adjective) return sec < 60 ? `${sec}-second` : sec < 3600 ? `${sec / 60}-minute` : `${sec / 3600}-hour`;
  if (sec < 60) return `${sec} s`;
  if (sec < 3600) return `${sec / 60} min`;
  const h = sec / 3600;
  return short ? `${h} h` : `${h} ${h === 1 ? 'hour' : 'hours'}`;
}

/**
 * A duration in words: "7 h 25 min", "45 min".
 * @param {number} secs
 */
export function hoursMinutes(secs) {
  const min = Math.round(secs / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/**
 * The same duration as a clock reading for a big number: "7:25".
 * @param {number} hours
 */
export function clockDuration(hours) {
  const min = Math.round(hours * 60);
  return `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`;
}

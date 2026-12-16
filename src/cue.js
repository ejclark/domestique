/**
 * Builds the words the coach speaks. Kept separate from speech output so the
 * wording can be tested and tuned without a phone.
 */

/**
 * Short status cue from the live numbers. Skips anything not reading.
 * @param {{hr: number|null, watts: number|null, rpm: number|null, mph: number|null}} live
 * @returns {string}
 */
export function statusCue({ hr, watts, rpm, mph }) {
  const parts = [];
  if (hr) parts.push(`Heart rate ${Math.round(hr)}`);
  if (watts !== null && watts !== undefined) parts.push(`${Math.round(watts)} watts`);
  if (rpm) parts.push(`cadence ${Math.round(rpm)}`);
  if (mph) parts.push(`${Math.round(mph)} miles an hour`);
  if (!parts.length) return 'No sensor data yet.';
  return parts.join('. ') + '.';
}

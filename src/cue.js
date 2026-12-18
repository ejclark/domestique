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
  if (rpm) parts.push(`Cadence ${Math.round(rpm)}`);
  if (mph) parts.push(`${Math.round(mph)} miles an hour`);
  if (!parts.length) return 'No sensor data yet.';
  return parts.join('. ') + '.';
}

/**
 * Left/right split line for the power tile, from 3 s power and the 10 s
 * smoothed left share. Empty until the pedals report balance. If the
 * pedals don't say which side the share belongs to, the sides are shown
 * as A and B rather than guessed.
 * @param {number|null} watts
 * @param {number|null} leftPct share of the reference (usually left) pedal
 * @param {boolean} [sideKnown]
 * @returns {string}
 */
export function balanceText(watts, leftPct, sideKnown = true) {
  if (leftPct === null || !watts) return '';
  const [a, b] = sideKnown ? ['L', 'R'] : ['A', 'B'];
  const l = Math.round(leftPct);
  const lw = Math.round((watts * leftPct) / 100);
  return `${a} ${lw} W ${l}%  ·  ${b} ${Math.round(watts) - lw} W ${100 - l}%`;
}

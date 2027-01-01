/**
 * Builds the words the coach speaks. Kept separate from speech output so the
 * wording can be tested and tuned without a phone.
 */

/**
 * Short status cue from the live numbers. Skips anything not reading.
 * */
export function statusCue({ hr, watts, rpm, mph }: {hr: number|null, watts: number|null, rpm: number|null, mph: number|null}): string {
  const parts = [];
  if (hr) parts.push(`Heart rate ${Math.round(hr)}`);
  if (watts !== null && watts !== undefined) parts.push(`${Math.round(watts)} watts`);
  if (rpm) parts.push(`Cadence ${Math.round(rpm)}`);
  if (mph) parts.push(`${Math.round(mph)} miles an hour`);
  if (!parts.length) return 'No sensor data yet.';
  return parts.join('. ') + '.';
}

/**
 * The whole periodic status cue. Out of the band it leads with the fix, then
 * the numbers (P-351); in the band, numbers first as before.
 * @param lost the fallback while the coached sensor is lost
 * @returns "Ease under 180 watts. Heart rate 156. 210 watts. Cadence 88. 7 minutes in band so far."
 */
export function minuteCue(live: Parameters<typeof statusCue>[0], coach: {outLine: () => string, statusLine: (lost?: Loose|null, o?: Loose) => string}, lost: {say: string}|null = null): string {
  const fix = lost ? '' : coach.outLine();
  return [fix, statusCue(live), coach.statusLine(lost, { where: !fix })].filter(Boolean).join(' ');
}

/**
 * Left/right split line for the power tile, from 3 s power and the 10 s
 * smoothed left share. Empty until the pedals report balance. If the
 * pedals don't say which side the share belongs to, the sides are shown
 * as A and B rather than guessed.
 * @param leftPct share of the reference (usually left) pedal
 * */
export function balanceText(watts: number|null, leftPct: number|null, sideKnown: boolean = true): string {
  if (leftPct === null || !watts) return '';
  const [a, b] = sideKnown ? ['L', 'R'] : ['A', 'B'];
  const l = Math.round(leftPct);
  const lw = Math.round((watts * leftPct) / 100);
  return `${a} ${lw} W ${l}%  ·  ${b} ${Math.round(watts) - lw} W ${100 - l}%`;
}

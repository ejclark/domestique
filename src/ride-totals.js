/**
 * Distance and calories, the two totals riders coming from bike and watch
 * apps look for first (F-44, held-out v2: all three blind riders looked for
 * both). Both are said plainly as estimates where they are estimates.
 *
 * Calories: a power meter measures the work done at the pedals in kilojoules.
 * The body turns only about 20-25% of food energy into that work, and one
 * kilocalorie is 4.184 kJ, so the two nearly cancel: "generally 1 kilojoule
 * equating to 1 Calorie is widely accepted in cycling" (TrainingPeaks, "How
 * accurate is that calorie reading?", sources.js 'kj-calories'). With heart
 * rate alone, the published formulas (e.g. Keytel et al. 2005) also need age
 * and sex, which the app doesn't ask for, so no number is shown: the line says
 * calories need a power reading.
 *
 * Distance: an indoor bike has no road speed. With a wheel sensor the miles
 * are measured; with power only, they are the app's live estimate (rates.js
 * virtualMph, the cube-root shape of the road power model on flat ground,
 * Martin et al. 1998, sources.js 'road-power-model'), so the line says
 * "as if on a flat road". The live screen already shows these miles as
 * "miles est.", so the summary keeps the same number and the same honesty.
 */
import { ran } from './kit/time/clock.js';

/**
 * Work done at the pedals, in kJ, counted exactly as the ride stats count it
 * (metrics.js: watts x seconds, gaps capped at 5 s, paused seconds left out),
 * so the calories match the kJ tile under More. Null when power never reported:
 * a missing sensor is not zero work.
 * @param {{t?: number, watts?: number|null, held?: boolean}[]} samples
 * @returns {number|null}
 */
export function workKj(samples) {
  let joules = 0;
  let seen = false;
  let lastT = null;
  for (const s of samples) {
    const dt = lastT === null || !Number.isFinite(s.t) ? 1000 : ran(s.t, lastT);
    lastT = Number.isFinite(s.t) ? s.t : lastT;
    if (s.held) continue;
    if (Number.isFinite(s.watts)) seen = true;
    joules += ((s.watts ?? 0) * dt) / 1000;
  }
  return seen ? joules / 1000 : null;
}

/** Said where the app can't give a number (F-44). */
export const NEEDS_POWER = 'a power reading (a smart bike or power pedals)';

/**
 * The summary's one totals line: distance, then calories, each marked as an
 * estimate where it is one.
 * @param {{miles: string|null, speedEst: boolean, kj: number|null}} s miles as the summary shows them (one decimal)
 * @returns {string} HTML, or '' when there is nothing honest to say
 */
export function totalsLine({ miles, speedEst, kj }) {
  const cal = Number.isFinite(kj) ? Math.round(kj) : null;
  if (cal !== null && miles != null) {
    return speedEst
      ? `<b>About ${miles} miles · about ${cal} calories</b> (both estimated from your power; miles as if on a flat road)`
      : `<b>${miles} miles · about ${cal} calories</b> (calories estimated from your power)`;
  }
  if (cal !== null) return `<b>About ${cal} calories</b> (estimated from your power)`;
  if (miles != null) return `<b>${miles} miles</b> · calories need ${NEEDS_POWER}`;
  return `Distance and calories need ${NEEDS_POWER}`;
}

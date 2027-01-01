/**
 * A simulated heart for the couch demo (demo.ts, show.ts): heart rate that
 * follows power on a line anchored to the rider's own FTP and threshold
 * heart rate, lags it, creeps up slowly, and never passes max.
 *
 * The same model the replay riders use (tools/replay/riders.mts heartAt,
 * P-33), kept here because src/ never imports from tools/. The old demo heart
 * (95 + 0.42 x W plus up to 18 bpm of drift) read 170 bpm at 170 W on a
 * 200 W FTP, so a demo ride kept flashing "near max" (P-193).
 *
 * Pure: no DOM.
 */

/** Soft-pedal heart rate at 0 W, the line's foot. */
export const REST_HR = 60;

/**
 * Cardiac drift: heart rate creeping up at the same power, as a share of the
 * settled heart rate per hour. TrainingPeaks' decoupling article (sources.ts
 * decoupling): first half against second half under 5% is strong aerobic
 * endurance; 2% an hour (about 3.5 bpm an hour at 175) is a fit rider.
 */
export const DRIFT_PCT_PER_HOUR = 2;

/** Seconds heart rate takes to close about 63% of a gap to a new effort: 95% in 75 s (it answers in 90-120 s, TrainerRoad). */
export const LAG_SEC = 25;

/** Threshold heart rate as a share of max when the rider never set one: our own starting guess. */
export const LTHR_OF_MAX = 0.91;

/**
 * The heart rate a rider settles at for a power, before drift: a straight
 * line from REST_HR at 0 W to threshold heart rate at FTP. Coggan's power
 * levels (sources.ts power-levels) pair each level with an average heart
 * rate as a share of threshold: level 2 (56-75% FTP) 69-83%, level 3
 * (76-90%) 84-94%, level 4 (91-105%) 95-105%, level 5 (106-120%) over 106%.
 * With threshold at 0.91 of a 190 max, this line gives 77%, 89%, 99% and 108% at
 * those levels' middles, inside every band.
 * @returns bpm
 */
export function heartAt(watts: number, { ftp, lthr, restHr = REST_HR }: {ftp: number, lthr: number, restHr?: number}): number {
  return restHr + ((lthr - restHr) * watts) / ftp;
}

/**
 * The simulated body for a coach's anchors: FTP, threshold heart rate and
 * max, with the app's starting values where the rider set none.
 * @param anchors coach.anchors
 * */
export function bodyOf(anchors: {hr?: number, power?: number, lthr?: number}|null = null): {ftp: number, lthr: number, maxHr: number, restHr: number} {
  const maxHr = anchors?.hr > 0 ? anchors.hr : 190;
  const ftp = anchors?.power > 0 ? anchors.power : 200;
  const lthr = anchors?.lthr > 0 ? anchors.lthr : Math.round(maxHr * LTHR_OF_MAX);
  return { ftp, lthr, maxHr, restHr: REST_HR };
}

/**
 * One second of heart rate: toward the settled heart rate for these watts
 * (plus drift for the time ridden), LAG_SEC behind, never above max.
 * Stopped (0 W), it heads for a little over the soft-pedal rate.
 * @param hr heart rate the second before
 * @param s
 *   sec: seconds ridden so far, for drift
 * @returns bpm, unrounded
 */
export function heartStep(hr: number, { watts, sec, body, driftPct = DRIFT_PCT_PER_HOUR }: {watts: number, sec: number, body: ReturnType<typeof bodyOf>, driftPct?: number}): number {
  const aim = watts > 0 ? heartAt(watts, body) * (1 + (driftPct / 100) * (sec / 3600)) : body.restHr + 15;
  return Math.min(hr + (Math.min(aim, body.maxHr) - hr) / LAG_SEC, body.maxHr);
}

/**
 * Power load checked against heart-rate load (research backlog: "as the
 * cross-check for item 1"). TrainingPeaks' "TSS vs hrTSS" article: power
 * load is the most accurate picture; heart-rate load suits steady efforts and
 * falls away on short, intense ones because heart rate lags them. Both scales
 * put an hour at threshold at 100 ("Thresholds 411": threshold is about the
 * best effort held for an hour), so on a steady ride a gap means one of the
 * two thresholds is off. Heart rate also climbs with heat and dehydration
 * (Montain and Coyle 1992).
 */

/**
 * Two loads agree when they are within one row of Friel's table an hour
 * apart: the table's smallest step is 10 an hour (50, 60, 70, 80), so a
 * smaller gap is inside what the heart-rate estimate can resolve.
 */
export const AGREE_PER_HOUR = 10;

/** Shorter rides get no check: the first minutes of heart rate lag the effort. */
export const MIN_CHECK_MS = 20 * 60000;

/**
 * @param {{tss: number|null, hr: number|null, movingMs: number, hardEfforts: number}} r
 *   hardEfforts: efforts above FTP, which heart rate can't follow
 * @returns {{hr: number, kind: 'agree'|'lags'|'hr-low'|'hr-high'}|null}
 */
export function loadCheck({ tss, hr, movingMs, hardEfforts }) {
  if (!Number.isFinite(tss) || !Number.isFinite(hr) || movingMs < MIN_CHECK_MS) return null;
  const gap = (hr - tss) / (movingMs / 3600000);
  if (Math.abs(gap) <= AGREE_PER_HOUR) return { hr, kind: 'agree' };
  if (gap < 0) return { hr, kind: hardEfforts > 0 ? 'lags' : 'hr-low' };
  return { hr, kind: 'hr-high' };
}

/** The sentence that follows the load in the summary. @param {ReturnType<typeof loadCheck>} c */
export function loadCheckText(c) {
  if (!c) return '';
  if (c.kind === 'agree') return `Heart rate agrees: ${c.hr}.`;
  if (c.kind === 'lags') return `Heart rate says ${c.hr}. It lags short, hard efforts, so it reads low on a ride like this; the power load is the one to go by.`;
  if (c.kind === 'hr-low') return `Heart rate says ${c.hr}, lower than power on a steady ride. Your FTP may be set low, or your threshold heart rate high.`;
  return `Heart rate says ${c.hr}, higher than power. Heat and dehydration raise heart rate, or your threshold heart rate may be set low, or your FTP high.`;
}

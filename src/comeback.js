/**
 * Comeback zones: after a long break from riding with power, offer to set
 * zones from intervals.icu's estimated FTP instead of the old setting, with a
 * plain reason, Undo, and a retest date (coordinator brief, Dec 19: Eric's
 * zones run off 200 W while intervals.icu estimated 154 W after his last ride
 * with power on Sep 11, so next week's targets would likely be too hard).
 *
 * Offer, never switch on its own: the rider taps to use it and can undo.
 * Source 'detraining' (sources.js): within 4 weeks without training, trained
 * athletes lose VO2max and endurance performance quickly. The 28-day gap
 * matches that review's short-term boundary; the 5% gap and the 2 to 3 week
 * retest (17 days) are our own starting rules and say so.
 * Pure: numbers in, words and dates out.
 */

const DAY = 86400000;
export const GAP_DAYS = 28; // the review's 4-week boundary
export const RETEST_DAYS = 17; // our own: middle of 2 to 3 weeks
const MIN_DROP = 0.05; // our own: smaller gaps are within a test's own error
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const words = (ms) => { const d = new Date(ms); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`; };
const noon = (iso) => Date.parse(`${iso}T12:00:00Z`);

function ago(days) {
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  return `${Math.round(days / 30.4)} months ago`;
}

/**
 * @param {{ftp: number, eftp: {day: string, w: number}[], now: number}} p ftp is the FTP Domestique coaches by now
 * @returns {{estimate: number, from: number, lastDay: string, gapDays: number, text: string, label: string, keep: string}|null}
 */
export function comebackOffer({ ftp, eftp, now }) {
  const last = (eftp ?? []).at(-1);
  if (!last || !Number.isFinite(ftp) || ftp <= 0) return null;
  const gapDays = Math.floor((now - noon(last.day)) / DAY);
  if (gapDays < GAP_DAYS || last.w >= ftp * (1 - MIN_DROP)) return null;
  return {
    estimate: last.w,
    from: ftp,
    lastDay: last.day,
    gapDays,
    // Wording checked with two blind riders Dec 19 (8/8 right, ease 6.4): they asked whether heart rate
    // zones move, whether a 3-month-old estimate is still right, and how to retest.
    text: `Your last ride with power was ${words(noon(last.day))}, ${ago(gapDays)}. Your power targets are set from ${ftp} W, your FTP setting, but intervals.icu estimated ${last.w} W after that ride, so targets would likely feel too hard. Fitness drops within 4 weeks off the bike, so ${last.w} W may still be a little high: ride by feel too. Heart rate zones stay as they are.`,
    label: `Use ${last.w} W for 2 to 3 weeks`,
    keep: `Keep ${ftp} W`,
  };
}

/**
 * Where a comeback stands once used: the line under the start-screen card.
 * @param {{from: number, to: number, at: number}} cb @param {number} now
 * @returns {{text: string, due: boolean}}
 */
export function comebackState(cb, now) {
  const due = now >= cb.at + RETEST_DAYS * DAY;
  const how = 'an FTP test (Peloton has one), or a few hard rides so intervals.icu updates its estimate';
  return due
    ? { due, text: `You've ridden by ${cb.to} W since ${words(cb.at)}. Retest now: ${how}.` }
    : { due, text: `Power targets set from ${cb.to} W while you come back (was ${cb.from} W). Retest around ${words(cb.at + RETEST_DAYS * DAY)}: ${how}.` };
}

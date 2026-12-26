/**
 * Comeback zones: after a long break from riding with power, offer to set
 * zones from intervals.icu's estimated FTP instead of the old setting, with a
 * plain reason, Undo, and a retest date (coordinator brief, Dec 19: Eric's
 * zones run off 200 W while intervals.icu estimated 154 W after his last ride
 * with power on Sep 11, so next week's targets would likely be too hard).
 *
 * Since Dec 22 (ADR 0055) it eases by itself, once per break, and says so on
 * the workout's target line; one tap on the power page takes it back, and a
 * number the rider set after the break is never touched (easeNow).
 * Source 'detraining' (sources.js): within 4 weeks without training, trained
 * athletes lose VO2max and endurance performance quickly. The 28-day gap
 * matches that review's short-term boundary; the 5% gap and the 2 to 3 week
 * retest (17 days) are our own starting rules and say so.
 * Pure: numbers in, words and dates out.
 */

import { localDay } from './day.js';
import { K } from './saved.js';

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
    // zones move, whether an old estimate is still right, and how to retest. Shortened after Eric saw it live.
    text: `Your last ride with power was ${words(noon(last.day))}, ${ago(gapDays)}. intervals.icu estimated ${last.w} W after it, and your targets use ${ftp} W, so they'd likely feel too hard. ${last.w} W may still be a little high after the break. Heart rate zones don't change.`,
    label: `Use ${last.w} W for 2 to 3 weeks`,
    keep: `Keep ${ftp} W`,
  };
}

/** Where the easing is kept on this phone: {from, to, at, prevAt} in use, or {skip: 'day:watts'} set aside. */
export const COMEBACK = K.comeback;

/** What is kept, or {}. @param {{getItem: (k: string) => string|null}} storage */
export function loadComeback(storage) {
  try {
    return JSON.parse(storage.getItem(COMEBACK)) ?? {};
  } catch {
    return {};
  }
}

/** How old a read may be and still ease by itself. Our own choice. */
export const READ_FRESH = 6 * 3600000;

/** Is the FTP in use the eased one? @param {{to?: number}} cb @param {number} ftp */
export const isEased = (cb, ftp) => Boolean(cb?.to) && cb.to === ftp;

/**
 * Ease by itself now? Once per break: not after the rider took it back or set it aside, and not over an FTP they set
 * since that last ride (a test yesterday knows more than an estimate from before the break).
 * @param {ReturnType<typeof comebackOffer>} offer
 * @param {{to?: number, at?: number, skip?: string}} cb what is kept (loadComeback)
 * @param {number|null} setAt when the FTP in use was set or took effect
 * @param {number} readAge ms since intervals.icu was read: an old read can't tell a break from rides it hasn't seen
 */
export function easeNow(offer, cb, setAt = null, readAge = 0) {
  if (!offer || readAge > READ_FRESH) return false;
  const last = noon(offer.lastDay);
  return !(cb?.at >= last) && !cb?.skip?.startsWith(`${offer.lastDay}:`) && !(setAt > last);
}

/**
 * Where a comeback stands once used: what the power page says under the FTP.
 * @param {{from: number, to: number, at: number}} cb @param {number} now
 * @returns {{text: string, due: boolean}}
 */
export function comebackState(cb, now) {
  const due = now >= cb.at + RETEST_DAYS * DAY;
  const how = 'an FTP test (Peloton has one), or a few hard rides so intervals.icu updates its estimate';
  return due
    ? { due, text: `You've ridden by ${cb.to} W since ${words(noon(localDay(cb.at)))}. Retest now: ${how}.` }
    : { due, text: `Eased from ${cb.from} W after your break: intervals.icu estimated ${cb.to} W from your last ride with power. Retest around ${words(noon(localDay(cb.at + RETEST_DAYS * DAY)))}: ${how}.` };
}

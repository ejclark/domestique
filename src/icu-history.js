/**
 * How your bests changed, from intervals.icu (Eric, Dec 19: build the
 * bests-over-time history; Garmin is the source of truth). Two dated sources,
 * both confirmed against his real account by the live contract check:
 * - power curves for date ranges ("r.YYYY-MM-DD.YYYY-MM-DD", several in one
 *   call), one per calendar quarter for the last four quarters;
 * - each readable ride's rolling FTP estimate (`icu_rolling_ftp`), the
 *   intervals.icu eFTP as it stood after that ride.
 * Strava-only rides carry neither, so they are left out (icu.js viaStrava).
 * Pure: given answers and a clock, returns numbers and words.
 */
import { viaStrava } from './icu.js';
import { localDay } from './format.js';

const LENGTHS = [60, 600, 1200, 3600]; // the lengths the history shows: short, threshold-ish and long
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const lastDay = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

/**
 * The last four calendar quarters, oldest first, the newest cut at today.
 * @param {number} now today is the rider's own day @returns {{id: string, label: string, from: string, to: string}[]}
 */
export function quarters(now) {
  const d = new Date(now);
  let y = d.getFullYear();
  let q = Math.floor(d.getMonth() / 3);
  const out = [];
  for (let i = 0; i < 4; i++) {
    const m0 = q * 3;
    const from = iso(y, m0, 1);
    const to = i === 0 ? localDay(now) : iso(y, m0 + 2, lastDay(y, m0 + 2));
    out.unshift({ id: `r.${from}.${to}`, label: `${MONTHS[m0]}–${MONTHS[m0 + 2]}${i === 3 || q === 0 ? ` ${y}` : ''}`, from, to });
    q -= 1;
    if (q < 0) { q = 3; y -= 1; }
  }
  return out;
}

/** The curve address for those quarters, in one call. */
export const historyPath = (qs) => `/power-curves.json?type=Ride&curves=${qs.map((q) => q.id).join(',')}`;

/**
 * Bests per quarter at the history's lengths, matched by curve id (or order).
 * @returns {{label: string, bests: Record<number, number|null>}[]}
 */
export function parseHistory(json, qs) {
  const list = Array.isArray(json?.list) ? json.list : [];
  return qs.map((q, i) => {
    const c = list.find((x) => x?.id === q.id) ?? (list.length === qs.length ? list[i] : null);
    const w = c?.watts ?? c?.values ?? [];
    const bests = Object.fromEntries(LENGTHS.map((sec) => {
      const v = c?.secs ? w[c.secs.indexOf(sec)] : undefined;
      return [sec, Number.isFinite(v) && v > 0 ? v : null];
    }));
    return { label: q.label, bests };
  });
}

/**
 * The eFTP after each readable ride, oldest first.
 * @returns {{day: string, w: number}[]}
 */
export function eftpPoints(acts) {
  return (acts ?? [])
    .filter((a) => a && !viaStrava(a) && Number.isFinite(a.icu_rolling_ftp) && a.icu_rolling_ftp > 0 && a.start_date_local)
    .map((a) => ({ day: a.start_date_local.slice(0, 10), w: Math.round(a.icu_rolling_ftp) }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

const dayWords = (dayIso) => {
  const [, m, d] = dayIso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
};
const LEN = { 60: '1 min', 600: '10 min', 1200: '20 min', 3600: '1 hour' };

/**
 * The headline: estimated FTP's peak and where it stands now, and why, in plain words.
 * @param {{day: string, w: number}[]} points @param {number|null} ftpSet the FTP set on intervals.icu
 */
export function eftpWords(points, ftpSet) {
  if (!points.length) return { text: 'No estimated FTP yet: intervals.icu estimates it from rides with power that it can share.', peak: null, now: null };
  const peak = points.reduce((a, b) => (b.w > a.w ? b : a));
  const now = points[points.length - 1];
  const parts = [`Estimated FTP peaked at ${peak.w} W on ${dayWords(peak.day)}`];
  parts.push(now === peak ? 'and that is where it stands' : `and was ${now.w} W after your last ride with power, on ${dayWords(now.day)}`);
  let text = `${parts.join(' ')}.`;
  if (ftpSet && Math.abs(ftpSet - now.w) / ftpSet > 0.05) text += ` Your FTP setting is ${ftpSet} W, ${Math.abs(ftpSet - now.w)} W ${ftpSet > now.w ? 'above' : 'below'} that estimate.`;
  return { text, peak, now };
}

/**
 * Rows for the history: one per length, a cell per quarter, and the change from the previous
 * quarter that had a ride. A quarter with no rides with power says so instead of a zero.
 */
export function historyRows(history) {
  return LENGTHS.map((sec) => {
    let prev = null;
    const cells = history.map((h) => {
      const w = h.bests[sec];
      const change = w != null && prev != null ? w - prev : null;
      if (w != null) prev = w;
      return { label: h.label, w, change };
    });
    return { sec, name: LEN[sec], cells };
  });
}

/** True when no quarter holds any best: the history has nothing to show. */
export const historyEmpty = (history) => !history?.some((h) => Object.values(h.bests).some((w) => w != null));

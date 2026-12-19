/**
 * "How your bests changed" in Your power curve: the words for icu-history.js.
 * Chosen by a blind round (Dec 19, 3 variants x 2 riders): one sentence per
 * length (10/10 right, ease 6.0) beat a quarter-by-quarter table (10/10, 5.8)
 * and an FTP line chart (8/10, 5.2: riders couldn't read the 1-minute
 * change). Graft from every rider's lowest-ease answer: say what to do with
 * the FTP gap, and how long ago the last ride with power was.
 */
import { eftpWords } from './icu-history.js';

const LEN = { 60: '1 min', 600: '10 min', 1200: '20 min', 3600: '1 hour' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayWords = (iso) => `${MONTHS[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
const shortLabel = (l) => l.replace(/ \d{4}$/, '');

/** One sentence for one length across the quarters, or null when no quarter has it. */
function lengthLine(history, sec) {
  const had = history.map((h) => ({ label: shortLabel(h.label), w: h.bests[sec] })).filter((x) => x.w != null);
  if (!had.length) return null;
  const name = LEN[sec];
  if (had.length === 1) return `${name}: ${had[0].w} W in ${had[0].label}, the only quarter with an effort that long.`;
  const best = had.reduce((a, b) => (b.w > a.w ? b : a));
  const last = had[had.length - 1];
  if (best === last) return `${name}: best ${best.w} W, in ${best.label}, the latest quarter with one.`;
  return `${name}: best ${best.w} W in ${best.label}, then ${last.w} W in ${last.label} (${best.w - last.w} W lower).`;
}

/**
 * @param {{ok: boolean, history?: {label: string, bests: Record<number, number|null>}[]|null, eftp?: {day: string, w: number}[], ftp?: number|null}|null} read
 * @param {number} now
 * @returns {{head: string, lines: string[], action: string}|null} null when there is nothing to show
 */
export function historyView(read, now) {
  if (!read?.ok) return null;
  const history = read.history ?? [];
  const eftp = read.eftp ?? [];
  const lines = [60, 600, 1200, 3600].map((sec) => lengthLine(history, sec)).filter(Boolean);
  if (!lines.length && !eftp.length) return null;
  const head = eftpWords(eftp, read.ftp ?? null);
  const lastDay = eftp.length ? eftp[eftp.length - 1].day : null;
  const newest = history[history.length - 1];
  if (lastDay && newest && Object.values(newest.bests).every((w) => w == null)) lines.push(`No rides with power since ${dayWords(lastDay)}, so ${shortLabel(newest.label)} has no bests yet.`);
  let action = '';
  if (head.now && read.ftp && Math.abs(read.ftp - head.now.w) / read.ftp > 0.05) {
    const months = Math.round((now - Date.parse(`${head.now.day}T12:00:00Z`)) / (30 * 86400000));
    action = `To match it, set FTP to ${head.now.w} W in Settings${months >= 1 ? `, or test again first: your last ride with power was ${months === 1 ? 'a month' : `${months} months`} ago` : ''}.`;
  }
  return { head: head.text, lines, action };
}

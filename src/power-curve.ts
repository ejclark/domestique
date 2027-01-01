/**
 * Your power curve (Eric, Dec 18: "best power at 10 s to 60 min, PRs,
 * gamify"): the best average power you have held for each length of effort,
 * across every kept ride (mean-maximal power, TrainingPeaks power levels),
 * with the day each record was set. It lives in its own place under Past
 * rides; the ride summary only flags a new record.
 *
 * The light game is your own numbers: how many records the last 6 weeks set,
 * and the record your recent riding came closest to. Only sustained lengths
 * (10 minutes and up) are offered as the record to chase, so the app never
 * nudges toward short all-out bursts, where heart rate climbs highest.
 */
import { BEST_WINDOWS } from './summary.ts';
import { dayLabel, lengthLabel } from './format.ts';

/** How far back "recent" reaches: the 42 days TrainingPeaks uses for fitness. */
export const RECENT_DAYS = 42;
/** Lengths offered as a record to chase: sustained efforts only. */
export const CHASE_MIN_SEC = 600;
const DAY = 86400000;

export const label = (sec) => lengthLabel(sec);
const tick = (sec) => (sec < 60 ? `${sec}s` : `${sec / 60}m`);

/**
 * The best for each length across the rides, with the day it was set (the
 * earlier ride wins a tie). A best saved before rides were kept, and higher
 * than any kept ride, still counts, with no date.
 * @param saved all-time bests by length
 * */
export function curveFromRides(rides: {at: number, bests: {sec: number, w: number}[]}[], saved: Record<number, number> = {}): Record<number, {w: number, at: number|null}> {
  const out: Loose = {};
  for (const r of [...rides].sort((a, b) => a.at - b.at)) {
    for (const { sec, w } of r.bests ?? []) {
      if (Number.isFinite(w) && w > 0 && (!out[sec] || w > out[sec].w)) out[sec] = { w, at: r.at };
    }
  }
  for (const sec of BEST_WINDOWS) {
    const w = saved[sec];
    if (Number.isFinite(w) && w > 0 && (!out[sec] || w > out[sec].w)) out[sec] = { w, at: null };
  }
  return out;
}

/** A ride, and its best average power over each length. best: the longest record; was: what it beat. */
type PastBest = {at: number, bests?: {sec: number, w: number, best?: boolean, was?: number|null}[]};

const recentOf = (rides: PastBest[], now: number) => rides.filter((r) => r.at <= now && now - r.at <= RECENT_DAYS * DAY);

/**
 * The record your last 6 weeks came closest to without beating, among the
 * sustained lengths, or null. Closest is by share of the record.
 * */
export function chaseRecord(curve, rides, now): {sec: number, record: number, recent: number, short: number}|null {
  const recent = recentOf(rides, now);
  let pick = null;
  for (const sec of BEST_WINDOWS.filter((s) => s >= CHASE_MIN_SEC)) {
    const record = curve[sec]?.w;
    if (!record) continue;
    const best = Math.max(0, ...recent.flatMap((r) => (r.bests ?? []).filter((b) => b.sec === sec).map((b) => b.w)));
    if (!best || best >= record) continue;
    if (!pick || best / record > pick.recent / pick.record) pick = { sec, record, recent: best, short: record - best };
  }
  return pick;
}

export const chaseText = (c: {sec: number, record: number, recent: number, short: number}) => `Closest record to beat: ${label(c.sec)}. Your best is ${c.record} W; in the last 6 weeks you held ${c.recent} W, ${c.short} W short.`;

/** Records set in the last 6 weeks, counted from the rides that set them; a length's first value isn't one. */
export function recentRecords(rides, now) {
  return recentOf(rides, now).reduce((n, r) => n + (r.bests ?? []).filter((b) => b.best && b.was).length, 0);
}

/** The lengths whose record the last 6 weeks set, shortest first. */
export function recentRecordSecs(rides: PastBest[], now: number) {
  return [...new Set(recentOf(rides, now).flatMap((r) => (r.bests ?? []).filter((b) => b.best && b.was).map((b) => b.sec)))].sort((a, b) => a - b);
}

/** All-time line with record dots and watts, last ride dashed. Lengths on a log scale. */
function curveSvg(curve, last) {
  const W = 360;
  const H = 160;
  const x0 = 20;
  const x1 = W - 20;
  const top = 24;
  const bottom = H - 26;
  const pts = BEST_WINDOWS.filter((sec) => curve[sec]).map((sec) => [sec, curve[sec].w]);
  const lastPts = (last ?? []).filter((b) => BEST_WINDOWS.includes(b.sec)).map((b) => [b.sec, b.w]);
  const all = [...pts, ...lastPts].map(([, w]) => w);
  const hi = Math.max(...all) * 1.1;
  const lo = Math.min(...all) * 0.85;
  const lx = (sec) => x0 + ((Math.log(sec) - Math.log(10)) / (Math.log(3600) - Math.log(10))) * (x1 - x0);
  const ly = (w) => bottom - ((w - lo) / (hi - lo)) * (bottom - top);
  const line = (p, cls) => (p.length > 1 ? `<polyline class="${cls}" points="${p.map(([s, w]) => `${lx(s).toFixed(1)},${ly(w).toFixed(1)}`).join(' ')}"/>` : '');
  const dots = pts.map(([s, w]) => `<circle class="pc-dot" cx="${lx(s).toFixed(1)}" cy="${ly(w).toFixed(1)}" r="4"/><text class="pc-v" x="${lx(s).toFixed(1)}" y="${(ly(w) - 9).toFixed(1)}" text-anchor="middle">${w}</text>`).join('');
  const ticks = BEST_WINDOWS.map((s) => `<text class="pc-t" x="${lx(s).toFixed(1)}" y="${H - 6}" text-anchor="middle">${tick(s)}</text>`).join('');
  return `<svg class="pc-curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="your best power for each length of effort">${line(lastPts, 'pc-last')}${line(pts, 'pc-all')}${dots}${ticks}</svg>`;
}

/**
 * The power curve page, or '' with no bests yet.
 * */
export function powerCurveHtml({ curve, last, lastAt = null, chase, records, recordSecs = [], timeZone }: {curve: Record<number, {w: number, at: number|null}>, last: {sec: number, w: number}[], chase: ReturnType<typeof chaseRecord>, records: number, recordSecs?: number[], timeZone?: string; lastAt?: any }) {
  const secs = BEST_WINDOWS.filter((sec) => curve[sec]);
  if (!secs.length) return '';
  const day = (at) => (at == null ? 'date not kept' : dayLabel(at, timeZone));
  // a record still standing from the last 6 weeks is marked in the list, so the count names its rides' work
  const rows = secs.map((sec) => `<li${recordSecs.includes(sec) ? ' data-recent="true"' : ''}><b>${label(sec)}</b> ${curve[sec].w} W · ${day(curve[sec].at)}</li>`).join('');
  const key = last?.length ? `<p class="pc-key">Solid: your best ever. Dashed: your last ride${lastAt != null ? `, ${day(lastAt)}` : ''}.</p>` : '';
  const which = recordSecs.length && recordSecs.length <= 3 ? `: ${recordSecs.map(label).join(recordSecs.length === 2 ? ' and ' : ', ')}` : '';
  const count = records ? `<p class="pc-count">${records === 1 ? '1 record' : `${records} records`} in the last 6 weeks${which}.</p>` : '';
  const chaseLine = chase ? `<p class="pc-chase">${chaseText(chase)}</p>` : '';
  return `${count}${chaseLine}${curveSvg(curve, last)}${key}<ol class="pc-list">${rows}</ol>`;
}

/**
 * The ride share card's content (brand idea C1, "ride art"): indoor rides
 * have no map, so the ride's own shape is the picture. The power trace (or
 * heart rate, with no power) is cut into slices, each drawn as a bar in its
 * zone's color. Every word on the card comes from the ride: its verdict,
 * date, moving time, load, average power and what it trained ("Risk: pretty
 * but empty. Fix: every line on the card is a real number from the ride").
 * Drawing lives in share-card-draw.js; this part is plain data, so it's tested.
 */
import { zoneIndex, POWER_ZONES, HR_ZONES } from './zones.js';

/** Slices of the ride drawn across the card. */
export const BARS = 60;

const avgOf = (vals) => {
  const ok = vals.filter((v) => Number.isFinite(v) && v > 0);
  return ok.length ? ok.reduce((a, b) => a + b, 0) / ok.length : null;
};

/**
 * Cut a trace into BARS slices: each bar's height is its slice's average over
 * the highest slice average, and its zone is that average's zone.
 * @param {(number|null)[]} values one a second
 * @param {number} anchor FTP or max heart rate
 * @param {typeof POWER_ZONES} zones
 */
export function slices(values, anchor, zones) {
  const n = values.length;
  const avgs = Array.from({ length: BARS }, (_, i) => avgOf(values.slice(Math.floor((i * n) / BARS), Math.floor(((i + 1) * n) / BARS))));
  const top = Math.max(0, ...avgs.filter((a) => a !== null));
  return avgs.map((a) => ({ h: a && top ? a / top : 0, zone: a ? zoneIndex(a, anchor, zones) : -1 }));
}

/**
 * Everything the card shows.
 * @param {{sum: ReturnType<typeof import('./summary.js').rideSummary>, samples: {watts?: number|null, hr?: number|null, held?: boolean}[], ftp: number, maxHr: number, date: Date, sample?: boolean}} r
 */
export function shareModel({ sum, samples, ftp, maxHr, date, sample = false }) {
  const ridden = samples.filter((s) => !s.held);
  const watts = ridden.map((s) => s.watts ?? null);
  const hrs = ridden.map((s) => s.hr ?? null);
  const byPower = watts.some((w) => Number.isFinite(w) && w > 0);
  const load = sum.tss ?? sum.hrLoad?.value ?? null;
  const avgHr = avgOf(hrs);
  const stats = [['moving', sum.moving]];
  if (load !== null) stats.push(['load', String(load)]);
  if (byPower && sum.avgW !== null) stats.push(['avg power', `${sum.avgW} W`]);
  else if (avgHr !== null) stats.push(['avg heart rate', `${Math.round(avgHr)} bpm`]);
  return {
    by: byPower ? 'power' : 'heart rate',
    bars: byPower ? slices(watts, ftp, POWER_ZONES) : slices(hrs, maxHr, HR_ZONES),
    // the ride's title leads; the effort word says how hard, under it
    title: sum.title ?? sum.effort ?? 'Ride done',
    verdict: sum.title ? sum.effort ?? null : null,
    // a made-up ride says so on the picture, in place of a date it never happened on
    date: sample ? 'Sample ride' : date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
    stats,
    trained: sum.trained ? sum.trained.text.replace(/ \(.*$/, '') : null,
  };
}

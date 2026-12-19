/**
 * Heart rate at your usual power, ride to ride (research backlog item 9).
 * Buchheit 2014 (Frontiers in Physiology, "Monitoring training status with
 * HR measures"): heart rate during submaximal exercise needs 3 to 4 minutes
 * to settle and is read over the last 30 to 60 seconds of a 4 to 5 minute
 * bout; its day-to-day typical error is about 3%; a lower heart rate at the
 * same work is linked to better cardiorespiratory fitness, while a higher one
 * "doesn't necessarily indicate decreased performance capacity", and
 * environment and hydration need to be considered.
 */

/** A steady bout: 5 minutes, heart rate read over the last minute. */
export const BOUT_S = 300;
const READ_S = 60;
const BLOCK_S = 30;
/** Power counts as steady when every 30 seconds sits within 5% of the bout's average (our tolerance). */
export const STEADY_SHARE = 0.05;
/** Submaximal only: at or under 90% of FTP. */
export const MAX_SHARE = 0.9;
/** Under this share apart, ride to ride, is inside Buchheit's typical error. */
export const NOISE_PCT = 3;

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Steady-power buckets of this ride (10 W wide) and the heart rate read in them.
 * @param {{watts?: number|null, hr?: number|null, held?: boolean}[]} samples one a second
 * @param {number} ftp
 * @returns {Record<number, number>} bucket watts -> median heart rate
 */
export function steadyHr(samples, ftp) {
  const ridden = samples.filter((s) => !s.held);
  const found = {};
  for (let start = 0; start + BOUT_S <= ridden.length; start += 60) {
    const bout = ridden.slice(start, start + BOUT_S);
    const w = bout.map((s) => s.watts);
    if (!w.every((x) => Number.isFinite(x) && x > 0)) continue;
    const m = mean(w);
    if (m > MAX_SHARE * ftp) continue;
    let steady = true;
    for (let b = 0; b < BOUT_S; b += BLOCK_S) if (Math.abs(mean(w.slice(b, b + BLOCK_S)) - m) > STEADY_SHARE * m) steady = false;
    if (!steady) continue;
    const hrs = bout.slice(-READ_S).map((s) => s.hr).filter((h) => Number.isFinite(h) && h > 0);
    if (hrs.length < READ_S / 2) continue;
    (found[Math.round(m / 10) * 10] ??= []).push(mean(hrs));
  }
  return Object.fromEntries(Object.entries(found).map(([k, v]) => [k, Math.round(median(v))]));
}

/**
 * Today's heart rate at a steady power against the last three rides that held
 * the same power (two at least). The power with the most such rides wins.
 * @param {Record<number, number>} today  @param {{at: number, hrAt?: Record<number, number>}[]} past
 */
export function hrAtPower(today, past) {
  let best = null;
  for (const [k, hr] of Object.entries(today ?? {})) {
    const prev = past.filter((r) => Number.isFinite(r.hrAt?.[k])).sort((a, b) => b.at - a.at).slice(0, 3).map((r) => r.hrAt[k]);
    if (prev.length < 2) continue;
    if (!best || prev.length > best.rides || (prev.length === best.rides && Number(k) > best.watts)) {
      const before = Math.round(median(prev));
      best = { watts: Number(k), hr, before, rides: prev.length, pct: Math.round(((hr - before) / before) * 1000) / 10 };
    }
  }
  return best;
}

/** The summary's sentence. @param {ReturnType<typeof hrAtPower>} c */
export function hrAtPowerText(c) {
  if (!c) return '';
  const head = `At a steady ${c.watts} W your heart rate was ${c.hr}`;
  const there = `your last ${c.rides} rides there (${c.before})`;
  const p = Math.round(Math.abs(c.pct));
  if (Math.abs(c.pct) < NOISE_PCT) return `${head}, about the same as ${there}. Day to day it varies by about 3%, so this is within that.`;
  if (c.pct < 0) return `${head}, ${p}% under ${there}. A lower heart rate at the same power is a sign of better fitness (Buchheit); day to day it varies by about 3%.`;
  return `${head}, ${p}% over ${there}. Higher alone doesn’t mean less fit (Buchheit); heat and hydration affect it too.`;
}

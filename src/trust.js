/**
 * "Can you trust these numbers?" after the ride (research backlog, top idea 1):
 * at most three lines, worst first. An anchor that the ride argues with comes
 * first, because it skews every number built on it; then sensor dropouts,
 * spikes left out, and what was estimated rather than measured. A clean ride
 * says so in one line, so the check can pass as well as fail.
 *
 * Threshold is about the most a rider can hold for an hour (TrainingPeaks,
 * sources.js 'threshold-hour'), so riding at or over it for longer says the
 * setting is low.
 */
import { clock } from './zones.js';

/** Glitch ceiling, the same as the summary's: no rider holds 2500 W. */
export const SPIKE_W = 2500;
/** A dropout worth a line: more than this share of the ridden seconds. */
export const GAP_SHARE = 0.02;
/** "About an hour": past 63 minutes (5% over), the same margin the load note uses, so a ride just over the hour doesn't cry wolf. */
export const ABOUT_HOUR_S = 3780;

/** The one-minute stretch with the most missing seconds, as minutes in. */
function worstMinute(missing) {
  const per = new Map();
  for (const i of missing) per.set(Math.floor(i / 60), (per.get(Math.floor(i / 60)) ?? 0) + 1);
  let best = 0;
  let at = 0;
  for (const [m, n] of per) if (n > best || (n === best && m < at)) [best, at] = [n, m];
  return at;
}

/**
 * @param {{samples: {watts?: number|null, hr?: number|null}[], np: number|null, movingMs: number,
 *   ftp: number, lthr?: number|null, speedEst?: boolean}} r  samples are the ridden seconds (paused ones left out)
 * @returns {{kind: string, text: string}[]}
 */
export function trustLines({ samples, np, movingMs, ftp, lthr = null, speedEst = false, hrOnlyLoad = false }) {
  const lines = [];
  const n = samples.length;
  // anchors the ride argues with
  if (lthr > 0) {
    const above = samples.filter((s) => Number.isFinite(s.hr) && s.hr >= lthr).length;
    if (above > ABOUT_HOUR_S) lines.push({ kind: 'lthr', text: `You rode at or above your threshold heart rate (${lthr}) for ${clock(above * 1000)}. Threshold is about the most you can hold for an hour, so your threshold heart rate may be set low.` });
  }
  if (ftp > 0 && Number.isFinite(np) && np >= ftp && movingMs > ABOUT_HOUR_S * 1000) {
    lines.push({ kind: 'ftp', text: `Your normalized power (${Math.round(np)} W) matched or beat your FTP (${ftp} W) over more than an hour. FTP is about the most you can hold for an hour, so it may be set low.` });
  }
  // dropouts, for a sensor that was there at all
  for (const [key, kind, name] of [['hr', 'gap-hr', 'Heart rate'], ['watts', 'gap-power', 'Power']]) {
    if (!samples.some((s) => Number.isFinite(s[key]))) continue;
    const missing = [];
    samples.forEach((s, i) => { if (!Number.isFinite(s[key])) missing.push(i); });
    if (n && missing.length / n > GAP_SHARE) {
      lines.push({ kind, text: `${name} dropped out for ${clock(missing.length * 1000)} (${Math.round((missing.length / n) * 100)}% of the ride), mostly around ${worstMinute(missing)} min in.` });
    }
  }
  const spikes = samples.filter((s) => Number.isFinite(s.watts) && s.watts >= SPIKE_W).length;
  if (spikes) lines.push({ kind: 'spike', text: `${spikes} power spike${spikes === 1 ? '' : 's'} over ${SPIKE_W} W ${spikes === 1 ? 'was' : 'were'} left out.` });
  const clean = !lines.length;
  if (speedEst) lines.push({ kind: 'estimated', text: 'Speed and distance are estimated from power, not measured.' });
  // TrainingPeaks (TSS vs hrTSS): a load from heart rate suits steady rides and reads low on short, hard efforts
  if (hrOnlyLoad) lines.push({ kind: 'hr-load', text: 'With no power, the load comes from heart rate: close on steady riding, low on short, hard efforts.' });
  if (clean) lines.unshift({ kind: 'clean', text: 'Sensors steady: no dropouts or spikes.' });
  return lines.slice(0, 3);
}

/** The block's markup. @param {{kind: string, text: string}[]} lines */
export function trustHtml(lines) {
  if (!lines?.length) return '';
  return `<div class="sm-trust"><p class="sm-trust-h">Can you trust these numbers?</p><ul>${lines.map((l) => `<li data-kind="${l.kind}">${l.text}</li>`).join('')}</ul></div>`;
}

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
import { zoneIndex, POWER_ZONES, HR_BY_THRESHOLD } from './zones.js';
import { rideLength } from './kit/time/clock.js';

/** Glitch ceiling, the same as the summary's: no rider holds 2500 W. */
export const SPIKE_W = 2500;
/** A dropout worth a line: more than this share of the ridden seconds. */
export const GAP_SHARE = 0.02;
/** "About an hour": past 63 minutes (5% over), the same margin the load note uses, so a ride just over the hour doesn't cry wolf. */
export const ABOUT_HOUR_S = 3780;

/**
 * Heart rate and power disagree (H8). Each 5-minute stretch of steady
 * pedalling gets a power level (Coggan, % of FTP) and a heart-rate level
 * read over its last minute, after heart rate has settled: Buchheit 2014
 * (sources.js hr-at-power) has heart rate settle in 3 to 4 minutes and read
 * over the last 30 to 60 seconds of a 4 to 5 minute bout. A stretch counts
 * only when the one before it was at the same power level, so heart rate
 * isn't still catching up from a change.
 *
 * With a threshold heart rate, Coggan's levels pair heart rate (% of
 * threshold) with power level for level (sources.js power-levels), so two
 * levels apart is a disagreement. With only max heart rate the zones line up
 * with power only roughly (sources.js hr-engine), so it takes three. Coggan
 * gives no heart rate past level 5, so power above it counts as level 5.
 */
export const BLOCK_S = 300;
export const READ_S = 60;
/** At least 20 steady minutes to judge, the load check's floor; and two thirds of them apart, our margin, so one odd stretch can't flag a ride. */
export const MIN_BLOCKS = 4;
export const MOST = 2 / 3;
/** Garmin's default heart-rate zones as % of max (sources.js hr-zones), the edges used without a threshold. */
const BY_MAX = [0.6, 0.7, 0.8, 0.9];

/** Heart-rate level 0 to 4, on threshold zones when it is usable (zones.js applyHrThreshold's rule), else % of max. */
function hrLevel(hr, maxHr, lthr) {
  const edges = lthr >= 80 && maxHr > lthr ? HR_BY_THRESHOLD.map((f) => f * lthr) : BY_MAX.map((f) => f * maxHr);
  const i = edges.findIndex((e) => hr < e);
  return i === -1 ? edges.length : i;
}

/**
 * @param {{samples: {watts?: number|null, hr?: number|null}[], ftp: number, maxHr: number, lthr?: number|null}} r
 * @returns {{dir: 'hr-high'|'hr-low', hrZone: number, powerZone: number, minutes: number, of: number, byThreshold: boolean}|null} zones 1-based
 */
export function zoneDisagreement({ samples, ftp, maxHr, lthr = null }) {
  if (!(ftp > 0) || !(maxHr > 0)) return null;
  const byThreshold = lthr >= 80 && maxHr > lthr;
  const need = byThreshold ? 2 : 3;
  const blocks = [];
  for (let at = 0; at + BLOCK_S <= samples.length; at += BLOCK_S) {
    const part = samples.slice(at, at + BLOCK_S);
    const w = part.map((s) => s.watts).filter((v) => Number.isFinite(v) && v > 0 && v < SPIKE_W);
    const h = part.slice(-READ_S).map((s) => s.hr).filter((v) => Number.isFinite(v) && v > 0);
    if (w.length < BLOCK_S * 0.8 || h.length < READ_S / 2) {
      blocks.push(null);
      continue;
    }
    const p = Math.min(4, zoneIndex(w.reduce((a, b) => a + b, 0) / w.length, ftp, POWER_ZONES));
    blocks.push({ p, h: hrLevel(h.reduce((a, b) => a + b, 0) / h.length, maxHr, lthr) });
  }
  const settled = blocks.filter((b, i) => b && blocks[i - 1] && blocks[i - 1].p === b.p);
  if (settled.length < MIN_BLOCKS) return null;
  for (const dir of ['hr-high', 'hr-low']) {
    const apart = settled.filter((b) => (dir === 'hr-high' ? b.h - b.p : b.p - b.h) >= need);
    if (apart.length >= settled.length * MOST) {
      const most = (key) => {
        const n = new Map();
        for (const b of apart) n.set(b[key], (n.get(b[key]) ?? 0) + 1);
        return [...n].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0] + 1;
      };
      return { dir, hrZone: most('h'), powerZone: most('p'), minutes: (apart.length * BLOCK_S) / 60, of: (settled.length * BLOCK_S) / 60, byThreshold };
    }
  }
  return null;
}

/** Heart rate held over max heart rate for this long; a shorter blip is likely the strap (our margin). */
export const MAX_HOLD_S = 5;

/** The highest heart rate held for MAX_HOLD_S seconds, when it is over max heart rate. @returns {number|null} */
export function overMax(samples, maxHr) {
  if (!(maxHr > 0)) return null;
  let best = -Infinity;
  for (let i = 0; i + MAX_HOLD_S <= samples.length; i++) {
    let low = Infinity;
    for (let j = i; j < i + MAX_HOLD_S; j++) low = Math.min(low, Number.isFinite(samples[j].hr) ? samples[j].hr : -Infinity);
    best = Math.max(best, low);
  }
  return best > maxHr ? best : null;
}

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
 *   ftp: number, lthr?: number|null, maxHr?: number|null, speedEst?: boolean, when?: {ftp?: string, hr?: string, lthr?: string}}} r
 *   samples are the ridden seconds (paused ones left out); when: the day each setting was last changed, in words (baseline.js anchorWhen)
 * @returns {{kind: string, text: string}[]}
 */
export function trustLines({ samples, np, movingMs, ftp, lthr = null, maxHr = null, speedEst = false, hrOnlyLoad = false, when = {} }) {
  const lines = [];
  const n = samples.length;
  const dated = (value, w) => (w ? `${value}, ${w}` : `${value}`);
  // anchors the ride argues with
  const z = maxHr > 0 ? zoneDisagreement({ samples, ftp, maxHr, lthr }) : null;
  if (z) {
    const high = z.dir === 'hr-high';
    const pz = z.powerZone === 5 ? 'Z5 or higher' : `Z${z.powerZone}`;
    const hrAnchor = z.byThreshold ? `threshold heart rate (${dated(lthr, when.lthr)})` : `max heart rate (${dated(maxHr, when.hr)})`;
    const pair = z.byThreshold ? "Coggan's levels pair the two by your threshold" : 'Without a threshold heart rate the two line up only roughly, but three zones apart is more than that';
    lines.push({ kind: 'zones-disagree', text: `Heart rate and power disagree: for ${z.minutes} of ${z.of} steady minutes, heart rate sat in Z${z.hrZone} while power sat in ${pz}. ${pair}, so your FTP (${dated(`${ftp} W`, when.ftp)}) may be set ${high ? 'high' : 'low'}, or your ${hrAnchor} ${high ? 'low' : 'high'}.${high ? ' Heat and dehydration raise heart rate too.' : ''}` }); // heat: sources.js heat-thirst
  }
  const peak = overMax(samples, maxHr);
  // max heart rate is the highest your heart reaches, so one held above it means the setting is low
  if (peak) lines.push({ kind: 'max-hr', text: `Heart rate held ${peak} for ${MAX_HOLD_S} seconds or more, over your max of ${maxHr}${when.hr ? ` (${when.hr})` : ''}. Max heart rate is the highest your heart reaches, so yours is at least ${peak}: raise it in Settings so your heart-rate numbers fit.` });
  if (lthr > 0) {
    const above = samples.filter((s) => Number.isFinite(s.hr) && s.hr >= lthr).length;
    if (above > ABOUT_HOUR_S) lines.push({ kind: 'lthr', text: `You rode at or above your threshold heart rate (${lthr}) for ${rideLength(above * 1000)}. Threshold is about the most you can hold for an hour, so your threshold heart rate may be set low.` });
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
      lines.push({ kind, text: `${name} dropped out for ${rideLength(missing.length * 1000)} (${Math.round((missing.length / n) * 100)}% of the ride), mostly around ${worstMinute(missing)} min in.` });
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

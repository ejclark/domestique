/**
 * Efforts found on a free ride (research backlog, top idea 3). Eric rides
 * free-form: hard efforts by feel, no plan. After the ride, find each hard
 * effort the way interval-detection tools do: seconds at threshold power
 * and up (Coggan level 4, 91% of FTP), short dips merged into the effort
 * around them, stops kept apart, and anything under 20 s left out as a
 * spike. Then tell the set's story: how many, how long, which zone, whether
 * the last faded against the first, and how far heart rate fell in the
 * minute after each. Facts from the ride only.
 */
import { POWER_ZONES, zoneIndex } from './zones.js';

/** Hard means threshold and up: Coggan level 4 starts at 91% of FTP. */
export const HARD_SHARE = 0.91;
/** Shorter than this is a spike or a surge, not an effort. */
export const MIN_EFFORT_S = 20;
/** A dip this short inside an effort is part of it. */
export const MAX_DIP_S = 15;
/** Under this is not pedalling: a stop splits efforts. */
const STOP_W = 15;
/** Heart rate recovery is read this long after an effort ends. */
export const RECOVERY_S = 60;

/**
 * @param {{watts?: number|null, hr?: number|null}[]} samples one a second, paused seconds left out
 * @param {number} ftp
 * @returns {{start: number, sec: number, watts: number, zone: number, hr: number|null, peakHr: number|null, hrDrop: number|null}[]}
 */
export function findEfforts(samples, ftp) {
  if (!(ftp > 0)) return [];
  const hard = (s) => Number.isFinite(s.watts) && s.watts >= ftp * HARD_SHARE;
  const stop = (s) => Number.isFinite(s.watts) && s.watts < STOP_W;
  const runs = [];
  samples.forEach((s, i) => {
    if (!hard(s)) return;
    const last = runs[runs.length - 1];
    const gap = last ? i - last.end - 1 : Infinity;
    if (last && gap <= MAX_DIP_S && !samples.slice(last.end + 1, i).some(stop)) last.end = i;
    else runs.push({ start: i, end: i });
  });
  return runs
    .filter((r) => r.end - r.start + 1 >= MIN_EFFORT_S)
    .map(({ start, end }) => {
      const part = samples.slice(start, end + 1);
      const w = part.map((s) => s.watts).filter(Number.isFinite);
      const hrs = part.map((s) => s.hr).filter((h) => Number.isFinite(h) && h > 0);
      const watts = Math.round(w.reduce((a, b) => a + b, 0) / w.length);
      const endHr = samples[end]?.hr;
      const afterHr = samples[end + RECOVERY_S]?.hr;
      return {
        start,
        sec: end - start + 1,
        watts,
        zone: zoneIndex(watts, ftp, POWER_ZONES) + 1,
        hr: hrs.length ? Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length) : null,
        peakHr: hrs.length ? Math.max(...hrs) : null,
        hrDrop: Number.isFinite(endHr) && Number.isFinite(afterHr) && endHr > 0 && afterHr > 0 ? endHr - afterHr : null,
      };
    });
}

const span = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

/** The set's story in a few sentences, or '' with no efforts. @param {ReturnType<typeof findEfforts>} efforts */
export function effortsStory(efforts) {
  const n = efforts.length;
  if (!n) return '';
  const secs = efforts.map((e) => e.sec);
  const [lo, hi] = [Math.min(...secs), Math.max(...secs)];
  const avg = secs.reduce((a, b) => a + b, 0) / n;
  const same = hi - lo <= hi * 0.1 || span(lo) === span(hi); // "4 min to 4 min" reads as each
  const length = n === 1 ? span(hi) : same ? `${span(avg)} each` : `${span(lo)} to ${span(hi)}`;
  const count = new Map();
  for (const e of efforts) count.set(e.zone, (count.get(e.zone) ?? 0) + 1);
  const zone = [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
  const parts = [`${n} hard effort${n === 1 ? '' : 's'}, ${length}, ${n === 1 ? '' : 'mostly '}Z${zone}.`];
  if (n >= 2) {
    const pct = Math.round(((efforts[n - 1].watts - efforts[0].watts) / efforts[0].watts) * 100);
    parts.push(pct <= -3 ? `The last was ${-pct}% under the first.` : pct >= 3 ? `The last was ${pct}% over the first.` : 'They held steady, first to last.');
  }
  const drops = efforts.map((e) => e.hrDrop).filter(Number.isFinite);
  if (drops.length) parts.push(`Heart rate came down ${Math.round(drops.reduce((a, b) => a + b, 0) / drops.length)} bpm in the minute after ${n === 1 ? 'it' : 'each, on average'}.`);
  return parts.join(' ');
}

/** The block: the story, then one row per effort (up to 10). */
export function effortsHtml(efforts) {
  if (!efforts?.length) return '';
  const clockS = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const rows = efforts.slice(0, 10).map((e, i) => `<li><b>${i + 1}</b> ${clockS(e.sec)} · ${e.watts} W · Z${e.zone}${e.peakHr ? ` · heart rate up to ${e.peakHr}` : ''}${Number.isFinite(e.hrDrop) ? `, down ${e.hrDrop} after` : ''}</li>`).join('');
  return `<div class="sm-efforts"><p class="sm-efforts-h">${effortsStory(efforts)}</p><ol>${rows}</ol></div>`;
}

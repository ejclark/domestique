/**
 * After the ride: was it productive and how hard was it? (Eric, Dec 19: "I want
 * to feel like I have been productive... as long as the measurements are
 * accurate"). Every word here rests on a published method, named in
 * sources.js: the effort word on intensity factor and the recovery line on
 * training stress score (both TrainingPeaks, Coggan), the zones on Coggan's
 * power levels, and best efforts on mean-maximal power. Garmin's 0 to 5
 * training effect is their own model, so it isn't imitated.
 */
import { POWER_ZONES, HR_ZONES, zoneIndex, stress, clock } from './zones.js';

/** Best-effort windows, in seconds: a minute, five, twenty. */
export const BEST_WINDOWS = [60, 300, 1200];
const BESTS_KEY = 'domestique:bests';
/** A reading past this is a sensor glitch, not a rider. */
const MAX_SANE_W = 2500;

/**
 * How hard the ride was, from intensity factor (NP / FTP), in TrainingPeaks'
 * ranges for a whole ride.
 * @param {number|null} ifactor
 */
export function effortWord(ifactor) {
  if (!Number.isFinite(ifactor)) return null;
  if (ifactor < 0.75) return 'Easy ride, recovery pace';
  if (ifactor < 0.85) return 'Endurance ride';
  if (ifactor < 0.95) return 'Hard ride, tempo to intervals';
  if (ifactor < 1.05) return 'Very hard ride, threshold effort';
  return 'All-out ride, harder than threshold';
}

/**
 * What the training load means for recovery, in TrainingPeaks' TSS ranges.
 * @param {number|null} tss
 */
export function recoveryLine(tss) {
  if (!Number.isFinite(tss)) return null;
  if (tss < 150) return 'low: usually recovered by tomorrow';
  if (tss < 300) return 'medium: some tiredness tomorrow, gone in 2 days';
  if (tss < 450) return 'high: tiredness may last past 2 days';
  return 'very high: tiredness for several days is likely';
}

/**
 * Best average power over a window, from 1 Hz samples (mean-maximal power).
 * @param {(number|null)[]} watts one a second
 * @param {number} sec
 * @returns {number|null} null when the ride is shorter than the window
 */
export function meanMax(watts, sec) {
  if (watts.length < sec) return null;
  let sum = 0;
  let best = -Infinity;
  for (let i = 0; i < watts.length; i++) {
    sum += sane(watts[i]);
    if (i >= sec) sum -= sane(watts[i - sec]);
    if (i >= sec - 1) best = Math.max(best, sum / sec);
  }
  return Math.round(best);
}

const sane = (w) => (Number.isFinite(w) && w > 0 && w < MAX_SANE_W ? w : 0);

/**
 * Seconds in each zone, from 1 Hz samples.
 * @param {(number|null)[]} values
 * @param {number} anchor FTP or max heart rate
 * @param {{lo: number, hi: number}[]} zones
 */
export function zoneSeconds(values, anchor, zones) {
  const s = new Array(zones.length).fill(0);
  for (const v of values) {
    const i = zoneIndex(v, anchor, zones);
    if (i >= 0) s[i] += 1;
  }
  return s;
}

/**
 * Compare this ride's best efforts with the rider's saved bests.
 * @param {Record<number, number|null>} now by window
 * @param {Record<number, number>} saved
 * @returns {{sec: number, w: number, best: boolean, was: number|null}[]}
 */
export function compareBests(now, saved = {}) {
  return BEST_WINDOWS.filter((sec) => now[sec]).map((sec) => ({ sec, w: now[sec], was: saved[sec] ?? null, best: !saved[sec] || now[sec] > saved[sec] }));
}

/** Saved bests, or none. @param {Storage|null} storage */
export function loadBests(storage) {
  try {
    const v = JSON.parse(storage?.getItem(BESTS_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** Keep the higher of saved and new. @param {Storage} storage @param {{sec: number, w: number}[]} efforts */
export function saveBests(storage, efforts) {
  const saved = loadBests(storage);
  for (const e of efforts) if (!saved[e.sec] || e.w > saved[e.sec]) saved[e.sec] = e.w;
  storage.setItem(BESTS_KEY, JSON.stringify(saved));
}

/**
 * The summary as plain facts, ready to draw or say.
 * @param {{samples: {watts?: number|null, hr?: number|null}[], np: number|null, movingMs: number,
 *   ftp: number, maxHr: number, saved?: Record<number, number>}} r
 */
export function rideSummary({ samples, np, movingMs, ftp, maxHr, saved = {} }) {
  const watts = samples.map((s) => s.watts ?? null);
  const hrs = samples.map((s) => s.hr ?? null);
  const { tss, ifactor } = stress(np, ftp, movingMs);
  const power = zoneSeconds(watts, ftp, POWER_ZONES);
  const heart = zoneSeconds(hrs, maxHr, HR_ZONES);
  const best = Object.fromEntries(BEST_WINDOWS.map((sec) => [sec, meanMax(watts, sec)]));
  return {
    effort: effortWord(ifactor),
    moving: clock(movingMs),
    tss: Number.isFinite(tss) ? Math.round(tss) : null,
    recovery: recoveryLine(tss),
    power,
    heart,
    hardSec: power.slice(4).reduce((a, b) => a + b, 0), // Z5 and up: VO2 max, anaerobic, sprint
    topHrSec: heart[4],
    bests: compareBests(best, saved),
  };
}

/**
 * One or two things to take away, each tied to the rider's own numbers and to
 * a source (Eric, Dec 19: "any thoughts I can take with me after the workout
 * helps me ask better questions"). Facts, not advice.
 * @param {ReturnType<typeof rideSummary>} s
 * @returns {{text: string, source: string}[]}
 */
export function takeaways(s) {
  const out = [];
  const vo2 = s.power[4];
  if (vo2 >= 60) out.push({ source: 'power-levels', text: `You spent ${span(vo2)} in Z5, VO2 max power. Coggan's guide says more than 30 to 40 minutes of it in one session is hard to manage.` });
  if (s.power[5] + s.power[6] >= 10) out.push({ source: 'hr-engine', text: `Your hardest bursts (Z6 and up, ${span(s.power[5] + s.power[6])}) are judged by power: heart rate lags too much to guide efforts that short.` });
  return out.slice(0, 2);
}

const span = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : sec >= 60 ? `${Math.round(sec / 60)} min` : `${sec} s`);
const label = (sec) => ({ 60: '1 min', 300: '5 min', 1200: '20 min' })[sec];

/** Zone bar: one segment per zone, sized by time. @param {'power'|'hr'} m @param {number[]} secs */
export function zoneBar(m, secs) {
  const total = secs.reduce((a, b) => a + b, 0);
  if (!total) return '';
  const segs = secs
    .map((s, i) => (s ? `<span class="sm-seg" data-m="${m}" data-z="${i + 1}" style="flex:${s}" title="Z${i + 1} ${span(s)}"></span>` : ''))
    .join('');
  return `<div class="sm-bar" role="img" aria-label="${m === 'power' ? 'power' : 'heart rate'} time in zones">${segs}</div>`;
}

/**
 * The summary card's HTML: a headline that answers "how hard was it", the
 * load and what it means for recovery, time in zones, best efforts.
 * @param {ReturnType<typeof rideSummary>} s
 */
export function summaryHtml(s) {
  const head = s.effort ? `<p class="sm-head">${s.effort} <span>${s.moving} moving</span></p>` : `<p class="sm-head">Ride done <span>${s.moving} moving</span></p>`;
  const load = s.tss === null ? '' : `<p class="sm-load"><b>Load ${s.tss}</b> ${s.recovery}</p>`;
  const hard = s.hardSec ? `<p class="sm-hard"><b>${span(s.hardSec)}</b> in Z5 power or higher, the hardest efforts</p>` : '';
  const zones = [
    s.power.some(Boolean) ? `<div class="sm-zones"><span class="sm-k">Power zones</span>${zoneBar('power', s.power)}</div>` : '',
    s.heart.some(Boolean) ? `<div class="sm-zones"><span class="sm-k">Heart rate zones${s.topHrSec ? ` · ${span(s.topHrSec)} in Z5` : ''}</span>${zoneBar('hr', s.heart)}</div>` : '',
  ].join('');
  const bests = s.bests.length
    ? `<ul class="sm-bests">${s.bests.map((b) => `<li${b.best ? ' data-best="true"' : ''}><span class="sm-k">best ${label(b.sec)}</span><b>${b.w} W</b>${b.best ? `<em>${b.was ? `new best, was ${b.was}` : 'first record'}</em>` : ''}</li>`).join('')}</ul>`
    : '';
  const take = takeaways(s);
  const notes = take.length ? `<div class="sm-take"><span class="sm-k">To take with you</span>${take.map((t) => `<p data-source="${t.source}">${t.text}</p>`).join('')}</div>` : '';
  return `${head}${load}${hard}${zones}${bests}${notes}`;
}

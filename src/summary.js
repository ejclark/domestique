/**
 * After the ride: was it productive and how hard was it? (Eric, Dec 19: "I want
 * to feel like I have been productive... as long as the measurements are
 * accurate"). Every word here rests on a published method, named in
 * sources.js: the effort word on intensity factor and the recovery line on
 * training stress score (both TrainingPeaks, Coggan), the zones on Coggan's
 * power levels, and best efforts on mean-maximal power. Garmin's 0 to 5
 * training effect is their own model, so it isn't imitated.
 */
import { lapsHtml } from './laps.js';
import { POWER_ZONES, HR_ZONES, zoneIndex, stress, clock } from './zones.js';
import { wkg } from './weight.js';
import { trustLines, trustHtml } from './trust.js';
import { trainedLine } from './trained.js';
import { findEfforts, effortsHtml } from './efforts.js';
import { loadCheck, loadCheckText } from './load-check.js';
import { rideTitle } from './titles.js';
import { relativeLoad, relativeWhy, relativeDays } from './relative-load.js';
import { lastTimeText } from './last-time.js';
import { steadyHr, hrAtPower, hrAtPowerText } from './hr-at-power.js';
import { ridePurpose } from './purpose.js';
import { baselineCheck } from './baseline.js';

/** Best-effort windows, in seconds: Garmin's power curve lengths (Eric, Dec 19), plus 20 minutes, the length FTP is estimated from (TrainingPeaks help: best recent 20 min x 95%). */
export const BEST_WINDOWS = [10, 30, 60, 180, 600, 1200, 1800, 3600];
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
  // plain words; the share of FTP beside them carries the detail the old tags did ("tempo to intervals")
  if (ifactor < 0.75) return 'Easy ride';
  if (ifactor < 0.85) return 'Endurance ride';
  if (ifactor < 0.95) return 'Hard ride';
  if (ifactor < 1.05) return 'Very hard ride';
  return 'Harder than threshold';
}

/**
 * What the training load means for recovery, in TrainingPeaks' TSS ranges.
 * @param {number|null} tss
 */
export function recoveryLine(tss) {
  if (!Number.isFinite(tss)) return null;
  // TrainingPeaks' recovery bands, said as what to expect: the band names (low, medium,
  // high) read as a verdict on effort and argued with "hard ride" above them
  if (tss < 150) return 'most riders recover by tomorrow';
  if (tss < 300) return 'some tiredness tomorrow, gone in 2 days';
  if (tss < 450) return 'tiredness may last past 2 days';
  return 'tiredness for several days is likely';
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
export function compareBests(now, saved = {}, practice = false) {
  return BEST_WINDOWS.filter((sec) => now[sec]).map((sec) => ({ sec, w: now[sec], was: saved[sec] ?? null, best: !practice && (!saved[sec] || now[sec] > saved[sec]) }));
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
 * Load from heart rate when there's no power (research backlog T2): Friel's
 * cycling heart rate zones as a share of threshold heart rate, and the TSS
 * an hour TrainingPeaks' "Estimating Training Stress Score" table gives each
 * one. Zone 2's low and high rows split it in halves (our split).
 */
const HR_TSS_HOUR = [[0.81, 30], [0.85, 50], [0.90, 60], [0.94, 70], [1.0, 80], [1.03, 100], [1.07, 120], [Infinity, 140]];

/** Load from heart rate, or null with no threshold heart rate or no heart rate. @param {(number|null)[]} hrs one a second @param {number|null} lthr */
export function hrLoad(hrs, lthr) {
  if (!(lthr > 0)) return null;
  let sum = 0;
  let n = 0;
  for (const h of hrs) {
    if (!Number.isFinite(h) || h <= 0) continue;
    sum += HR_TSS_HOUR.find(([top]) => h / lthr < top)[1] / 3600;
    n += 1;
  }
  return n >= 60 ? { value: Math.round(sum), from: 'hr' } : null;
}

const STEADY_KEY = 'domestique:steady';
const STEADY_MIN_MS = 20 * 60000;

/**
 * A steady ride, or null: 20 moving minutes or more with 70% of the pedalling
 * time in two neighbouring power zones, and a drift reading. Its zone is the
 * heart rate zone it spent most time in, which says whether TrainingPeaks'
 * 5% mark applies (it is for steady rides at easy aerobic pace).
 * @param {{power: number[], heart: number[], movingMs: number, driftPct: number|null}} r
 */
export function steadyRide({ power, heart, movingMs, driftPct }) {
  if (!Number.isFinite(driftPct) || movingMs < STEADY_MIN_MS) return null;
  const all = power.reduce((a, b) => a + b, 0);
  if (!all) return null;
  const pair = Math.max(...power.slice(0, -1).map((s, i) => s + power[i + 1]));
  if (pair / all < 0.7) return null;
  const zone = heart.indexOf(Math.max(...heart)) + 1;
  return { zone, drift: Math.round(driftPct * 10) / 10, minutes: Math.round(movingMs / 60000) };
}

/** Steady rides kept for comparing drift ride to ride, newest last. @param {Storage} storage */
export function loadSteady(storage) {
  try {
    const v = JSON.parse(storage?.getItem(STEADY_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Keep this steady ride, the last 20. @param {Storage} storage @param {{zone: number, drift: number, minutes: number}} ride @param {string} date */
export function saveSteady(storage, ride, date) {
  const list = [...loadSteady(storage), { ...ride, date }].slice(-20);
  storage.setItem(STEADY_KEY, JSON.stringify(list));
}

/**
 * The summary as plain facts, ready to draw or say.
 * @param {{samples: {watts?: number|null, hr?: number|null}[], np: number|null, movingMs: number,
 *   ftp: number, maxHr: number, saved?: Record<number, number>}} r
 */
export function rideSummary({ samples, np, movingMs, ftp, maxHr, saved = {}, practice = false, elapsedMs = null, miles = null, speedEst = false, driftPct = null, steadyBefore = [], laps = [], lthr = null, kg = null, free = false, planName = null, recent = null, intervals = [], lastRun = null, pastHrAt = [], aim = null, checks = [], pastPurpose = [], timeZone, baselineRides = null, ftpAt = null, lthrAt = null, now = Date.now() }) {
  const ridden = samples.filter((s) => !s.held); // seconds the rider paused count for nothing
  const watts = ridden.map((s) => s.watts ?? null);
  const hrs = ridden.map((s) => s.hr ?? null);
  const rpms = ridden.map((s) => s.rpm).filter((r) => Number.isFinite(r) && r > 0 && r < 250);
  const pw = watts.filter((w) => Number.isFinite(w) && w > 0 && w < MAX_SANE_W);
  const { tss, ifactor } = stress(np, ftp, movingMs);
  const power = zoneSeconds(watts, ftp, POWER_ZONES);
  const heart = zoneSeconds(hrs, maxHr, HR_ZONES);
  const best = Object.fromEntries(BEST_WINDOWS.map((sec) => [sec, meanMax(watts, sec)]));
  const efforts = findEfforts(ridden, ftp);
  // drift compares halves of a steady effort; a ride with two or more hard efforts isn't one
  const steady = efforts.length >= 2 ? null : steadyRide({ power, heart, movingMs, driftPct });
  if (steady) steady.prev = [...steadyBefore].reverse().find((r) => r.zone === steady.zone) ?? null;
  const byHr = Number.isFinite(tss) ? null : hrLoad(hrs, lthr);
  const check = Number.isFinite(tss)
    ? loadCheck({ tss: Math.round(tss), hr: hrLoad(hrs, lthr)?.value ?? null, movingMs, hardEfforts: efforts.filter((e) => e.watts > ftp).length })
    : null;
  const out = {
    title: rideTitle({ movingMs, planName: free ? null : planName, free, efforts, steady, power, heart }),
    trained: trainedLine(power),
    efforts: free ? efforts : [],
    trust: trustLines({ samples: ridden, np, movingMs, ftp, lthr, speedEst, hrOnlyLoad: !!byHr }),
    laps,
    hrLoad: byHr,
    loadCheck: check,
    plan: free ? null : planName, // saved with the ride, so the next run of this workout can race it
    intervals: free ? [] : intervals,
    lastRun,
    hrAt: steadyHr(samples, ftp), // saved with the ride, so later rides can compare
    hrAtPower: null,
    ftp,
    maxHr,
    relative: relativeLoad(Number.isFinite(tss) ? Math.round(tss) : byHr?.value ?? null, recent),
    hasHr: hrs.some((h) => Number.isFinite(h) && h > 0),
    lthrSet: lthr > 0,
    moveHours: movingMs / 3600000,
    steady,
    // with no power, how hard comes from the heart-rate load: TSS = hours x IF squared x 100 (TrainingPeaks),
    // so a load per hour gives an intensity the same effort words can read; 20 min or more, as the load check asks
    effort: effortWord(Number.isFinite(ifactor) ? ifactor : byHr && movingMs >= 1200000 ? Math.sqrt(byHr.value / (movingMs / 3600000) / 100) : null),
    effortBy: Number.isFinite(ifactor) ? 'power' : byHr && movingMs >= 1200000 ? 'hr' : null,
    intensityPct: Number.isFinite(ifactor) ? Math.round(ifactor * 100) : null,
    np: Number.isFinite(ifactor) && np > 0 ? Math.round(np) : null,
    lthr: lthr > 0 ? lthr : null,
    moving: clock(movingMs),
    tss: Number.isFinite(tss) ? Math.round(tss) : null,
    recovery: recoveryLine(tss),
    power,
    heart,
    hardSec: power.slice(4).reduce((a, b) => a + b, 0), // Z5 and up: VO2 max, anaerobic, sprint
    topHrSec: heart[4],
    bests: compareBests(best, saved, practice),
    saved,
    practice,
    // pedalling time only, as Garmin counts averages
    avgW: pw.length ? Math.round(pw.reduce((a, b) => a + b, 0) / pw.length) : null,
    avgWkg: pw.length ? wkg(pw.reduce((a, b) => a + b, 0) / pw.length, kg) : null,
    maxW: pw.length ? Math.round(Math.max(...pw)) : null,
    avgRpm: rpms.length ? Math.round(rpms.reduce((a, b) => a + b, 0) / rpms.length) : null,
    maxRpm: rpms.length ? Math.round(Math.max(...rpms)) : null,
    total: Number.isFinite(elapsedMs) && elapsedMs - movingMs >= 60000 ? clock(elapsedMs) : null,
    miles: Number.isFinite(miles) && miles >= 0.05 ? miles.toFixed(1) : null,
    avgMph: Number.isFinite(miles) && movingMs > 60000 ? (miles / (movingMs / 3600000)).toFixed(1) : null,
    speedEst,
  };
  out.hrAtPower = hrAtPower(out.hrAt, pastHrAt);
  // what the ride was meant to do, and how it went against that and your own past rides (purpose.js)
  // are FTP and threshold heart rate still right? Checked against the last 6 weeks, today included (baseline.js)
  if (baselineRides) {
    const b = baselineCheck({ ftp, ftpAt, lthr, lthrAt, rides: [...baselineRides, { at: now, bests: out.bests }], now, timeZone });
    out.baseline = b;
    out.ftpSet = Number.isFinite(ftpAt) ? new Date(ftpAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone }) : null;
    out.trust = [...out.trust, { kind: b.ftp.problem ? 'ftp-drift' : 'baseline', text: b.ftp.text }, ...(b.lthr ? [{ kind: 'baseline-hr', text: b.lthr.text }] : [])];
  }
  out.purpose = ridePurpose({ aim: free ? aim : null, checks: free ? [] : checks, efforts: out.efforts, lastRun, past: pastPurpose, curve: baselineRides ? { rides: baselineRides, today: out.bests, now } : null, maxHr, ftp, timeZone });
  return out;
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
  const d = s.steady;
  if (d) {
    const rose = `Heart rate ${d.drift >= 0 ? 'rose' : 'fell'} ${Math.abs(d.drift)}% against your power from the first half to the second.`;
    const last = d.prev ? ` Your last steady Z${d.zone} ride: ${d.prev.drift}% over ${d.prev.minutes} min.` : '';
    if (d.zone <= 2) {
      const read = d.drift < 5 ? 'TrainingPeaks reads under 5% as strong aerobic endurance at that effort.' : d.drift <= 10 ? 'TrainingPeaks reads 5 to 10% as some fatigue or a limit at that effort; heat and thirst raise it too.' : 'TrainingPeaks reads over 10% as an effort above easy aerobic pace or past what you are built for yet; heat and thirst raise it too.';
      out.push({ source: 'decoupling', text: `${rose} ${read}${last}` });
    } else {
      out.push({ source: 'decoupling', text: `${rose} Your heart rate sat mostly in Z${d.zone}, above easy aerobic pace, where TrainingPeaks expects more drift, so its 5% mark doesn't apply. Compare it with your own steady Z${d.zone} rides.${last}` });
    }
  }
  const vo2 = s.power[4];
  // when the trained line already names the Z5 time, don't say it twice
  const said = s.trained?.level === 5;
  if (vo2 >= 60) out.push({ source: 'power-levels', text: said ? 'Coggan’s guide says more than 30 to 40 minutes of VO2 max work in one session is hard to manage.' : `You spent ${span(vo2)} in Z5, VO2 max power. Coggan's guide says more than 30 to 40 minutes of it in one session is hard to manage.` });
  // a real burst, not scattered seconds: the best 30 seconds reached Z6 (Coggan: 30 s to 3 min efforts)
  if (s.power[5] + s.power[6] >= 10 && (s.bests?.find((b) => b.sec === 30)?.w ?? 0) >= POWER_ZONES[5].lo * s.ftp) out.push({ source: 'hr-engine', text: `Your hardest bursts (Z6 and up, ${span(s.power[5] + s.power[6])}) are judged by power: heart rate lags too much to guide efforts that short.` });
  return out.slice(0, 2);
}

const span = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min` : sec >= 60 ? `${Math.round(sec / 60)} min` : `${sec} s`);
const label = (sec) => (sec < 60 ? `${sec} s` : sec < 3600 ? `${sec / 60} min` : '1 hour');

/** Zone bar: one segment per zone, sized by time. @param {'power'|'hr'} m @param {number[]} secs */
export function zoneBar(m, secs) {
  const total = secs.reduce((a, b) => a + b, 0);
  if (!total) return '';
  const segs = secs
    .map((s, i) => (s ? `<span class="sm-seg" data-m="${m}" data-z="${i + 1}" style="flex:${s}" title="Z${i + 1} ${span(s)}"></span>` : ''))
    .join('');
  // the times in words under the bar, so the colours aren't the only way to read it (round 12: no tester could read zone times)
  const said = secs.map((t, i) => (t >= 60 ? `Z${i + 1} ${span(t)}` : null)).filter(Boolean).join(' · ');
  return `<div class="sm-bar" role="img" aria-label="${m === 'power' ? 'power' : 'heart rate'} time in zones">${segs}</div><p class="sm-bar-k">${said}</p>`;
}

/** With no power zones to name what it trained, where heart rate spent most of the ride. @param {{heart: number[]}} s */
function hrMost(s, paced = false) {
  const h = s.heart ?? [];
  const total = h.reduce((a, b) => a + b, 0);
  if (!total || (s.power?.some(Boolean) && !paced)) return '';
  const i = h.indexOf(Math.max(...h));
  const lo = Math.round(HR_ZONES[i].lo * s.maxHr);
  const hi = Number.isFinite(HR_ZONES[i].hi) ? Math.round(HR_ZONES[i].hi * s.maxHr) : null;
  const range = s.maxHr ? ` (${hi ? `${lo}–${hi}` : `${lo}+`} bpm)` : ''; // round 15: a band and a zone are different ranges
  return `<p class="sm-trained">Heart rate zones: mostly Z${i + 1}${range}, ${Math.round(h[i] / 60)} of ${Math.round(total / 60)} min.</p>`;
}

/**
 * A key to the words a new rider meets at the top (round 11 and 14: FTP, load
 * and Z5 went unexplained), folded so it costs an experienced rider nothing.
 * Sources: power-levels (Coggan's levels), training-load (an hour at FTP is 100).
 */
const KEY = '<details class="sm-key"><summary>What FTP, load and the zones mean</summary><p><b>FTP:</b> the power you can hold for about an hour. Your power zones and how hard a ride counts come from it.</p><p><b>Load:</b> how much the ride asked of you. An hour at FTP scores 100.</p><p><b>Zones:</b> power zones run Z1, easy, to Z7, all-out sprints; Z4 is about your hour effort, Z5 the very hard 3 to 8 minute efforts. Heart-rate zones run Z1 to Z5.</p></details>';

/** Trust problems that a rider should see before the numbers (trust.js kinds). */
const TRUST_PROBLEMS = ['lthr', 'ftp', 'ftp-drift', 'gap-hr', 'gap-power', 'spike'];

/**
 * The summary in two parts (round 11: the old summary showed about 45
 * numbers where about 7 answer Eric's question, and three lines each said
 * how hard). The top answers "was that a productive, hard ride, and is it
 * accurate?" in one line each: how hard (effort word, share of FTP, load
 * against your own average, time), what it trained, how the efforts or the
 * intervals went, whether the numbers can be trusted, and a new record.
 * Above them all, the "productive" headline: how the ride went against
 * what it was meant to do (purpose.js; Eric, Dec 19: "it depends").
 * Everything else, cited and in full, goes to the collapsed part.
 * @param {ReturnType<typeof rideSummary>} s
 * @returns {{top: string, more: string}}
 */
export function summaryParts(s) {
  const { recLine, more } = moreHtml(s);
  const time = `${s.moving} moving${s.total ? ` · ${s.total} in all` : ''}`;
  const pct = s.effort && Number.isFinite(s.intensityPct) ? ` · ${s.intensityPct}% of FTP${s.baseline?.ftp.problem && Number.isFinite(s.np) ? `, which may be set low (about ${Math.round((s.np / s.baseline.ftp.estimate) * 100)}% at ${s.baseline.ftp.estimate} W)` : ''}` : s.effort && s.effortBy === 'hr' ? ' · by heart rate' : '';
  const loadValue = Number.isFinite(s.tss) ? s.tss : s.hrLoad?.value ?? null;
  const loadPart = loadValue == null ? '' : s.relative ? `load ${loadValue} · ${relativeDays(s.relative)} · ` : `load ${loadValue}${Number.isFinite(s.tss) ? ' (an hour at FTP is 100)' : ' from heart rate'} · `;
  const head = `<p class="sm-head">${s.effort ?? (s.title ? s.title : 'Ride done')}${pct} <span>${loadPart}${time}</span></p>`;
  // a ride paced by heart rate is credited by heart rate (round 14: "60 min in Z2" by power hid a heart-rate miss);
  // otherwise the power line says which zones it counts
  const paced = s.purpose?.mode === 'hr' && s.hasHr;
  const trained = paced ? hrMost(s, true) : s.trained ? `<p class="sm-trained">Trained, by power zones: ${s.trained.name}, ${s.trained.sec < 60 ? `${Math.round(s.trained.sec)} s` : `${Math.round(s.trained.sec / 60)} min`} in Z${s.trained.level}.</p>` : hrMost(s);
  // how the work went: the efforts on a free ride, last time on a workout ridden before
  let went = '';
  const purpose = s.purpose ? `<p class="sm-purpose"><b>${s.purpose.headline}</b>${s.purpose.growth ? ` ${s.purpose.growth}` : ''}</p>` : '';
  const covered = ['intervals', 'push'].includes(s.purpose?.kind); // the headline already says how the work went
  if (covered) went = '';
  else if (s.lastRun) {
    const d = s.lastRun.avgDiff;
    const day = new Date(s.lastRun.at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    went = `<p class="sm-last1">${d === 0 ? 'The same per interval as' : `${Math.abs(d)} W ${d > 0 ? 'more' : 'less'} per interval than`} last time (${day}).</p>`;
  } else if (s.efforts?.length >= 2) {
    const e = s.efforts;
    const lens = e.map((x) => Math.round(x.sec / 60));
    const len = Math.min(...lens) === Math.max(...lens) ? `${lens[0]} min` : `${Math.min(...lens)} to ${Math.max(...lens)} min`;
    const p = Math.round(((e[e.length - 1].watts - e[0].watts) / e[0].watts) * 100);
    went = `<p class="sm-efforts1">${e.length} hard efforts of ${len}; ${p <= -3 ? `the last was ${-p}% under the first` : p >= 3 ? `the last was ${p}% over the first` : 'they held steady, first to last'}.</p>`;
  }
  // whether to trust it: a problem first, by name; otherwise one line saying what the numbers rest on
  const problems = (s.trust ?? []).filter((l) => TRUST_PROBLEMS.includes(l.kind));
  let trust = '';
  if (problems.length) {
    trust = `<p class="sm-trust1" data-ok="false"><b>Check the numbers:</b> ${problems[0].text}${problems.length > 1 ? ` (and ${problems.length - 1} more below)` : ''}</p>`;
  } else if (s.hasHr || Number.isFinite(s.np)) {
    const rest = Number.isFinite(s.np) && Number.isFinite(s.intensityPct)
      ? `; the share of FTP weighs surges more than a plain average: ${s.np} W against your FTP of ${s.ftp} W${s.ftpSet ? `, set ${s.ftpSet}` : ''}${Number.isFinite(s.avgW) && s.avgW !== s.np ? ` (plain average ${s.avgW} W)` : ''}`
      : s.effortBy === 'hr' || s.hrLoad ? `; load from heart rate and your threshold of ${s.lthr}, close on steady riding` : '';
    trust = `<p class="sm-trust1" data-ok="true"><b>Numbers look sound:</b> sensors steady${rest}.</p>`;
  }
  const key = s.effort || s.trained ? KEY : '';
  return { top: `${purpose}${head}${key}${trained}${went}${trust}${recLine}`, more };
}

/** The summary's heading: the ride's title (round 11: a title line above the effort was a third headline). @param {{title?: string|null}} s @param {string} fallback */
export const rideHeading = (s, fallback) => s?.title ?? fallback;

/**
 * The whole summary as one piece: the top, then the rest.
 * @param {ReturnType<typeof rideSummary>} s
 */
export function summaryHtml(s) {
  const { top, more } = summaryParts(s);
  return `${top}${more}`;
}

function moreHtml(s) {
  const time = `${s.moving} moving${s.total ? ` · ${s.total} in all` : ''}`;
  const title = s.title ? `<p class="sm-title">${s.title}</p>` : '';
  // the share of FTP is of the weighted average (normalized power), named beside it so it isn't read as the plain average
  const pct = s.effort && Number.isFinite(s.intensityPct) ? ` · ${s.intensityPct}% of FTP` : s.effort && s.effortBy === 'hr' ? ' · by heart rate' : '';
  const weighted = s.effort && Number.isFinite(s.intensityPct) && Number.isFinite(s.np) ? `weighted average ${s.np} W · ` : '';
  const head = `${title}<p class="sm-head">${s.effort ?? (s.title ? '' : 'Ride done')}${pct} <span>${weighted}${time}</span></p>`;
  // the load's number is at the top; here, its scale and what it means for recovery
  let load = s.tss === null ? '' : `<p class="sm-load">Load: an hour at FTP scores 100. Recovery, on TrainingPeaks' scale for a load of ${s.tss}: ${s.recovery}.</p>`;
  if (s.tss === null && s.hrLoad) {
    // Friel: a whole workout over an hour can't average 100 an hour, so more says the threshold is set low
    // said once: the trust block already says so when the ride sat over threshold for more than an hour
    const tooHigh = s.moveHours > 1.05 && s.hrLoad.value / s.moveHours >= 100 && !s.trust?.some((l) => l.kind === 'lthr');
    const note = tooHigh ? ' That is more than an hour at threshold, which by definition can only last about an hour, so your threshold heart rate may be set low.' : '';
    load = `<p class="sm-load">Load from heart rate. Recovery, on TrainingPeaks' scale for a load of ${s.hrLoad.value}: ${recoveryLine(s.hrLoad.value)}.${note}</p>`;
  } else if (s.tss === null && s.hasHr && !s.lthrSet) {
    load = '<p class="sm-load">Set your threshold heart rate to get a load from heart rate.</p>';
  }
  const est = s.speedEst ? ', est.' : '';
  const perKilo = Number.isFinite(s.avgWkg) ? s.avgWkg.toFixed(1) : null;
  const nums = [['avg power', s.avgW, 'W'], ['avg power per kilo', perKilo, 'W/kg'], ['max power', s.maxW, 'W'], ['avg cadence', s.avgRpm, 'rpm'], ['max cadence', s.maxRpm, 'rpm'], [`distance${est}`, s.miles ?? null, 'mi'], [`avg speed${est}`, s.avgMph ?? null, 'mph']]
    .filter(([, v]) => v !== null)
    .map(([k, v, u]) => `<li><b>${v}</b> ${u}<span class="sm-k">${k}</span></li>`)
    .join('');
  const numbers = nums ? `<ul class="sm-nums">${nums}</ul>` : '';
  const hard = s.hardSec ? `<p class="sm-hard"><b>${span(s.hardSec)}</b> in Z5 power or higher, the hardest efforts</p>` : '';
  const zones = [
    s.power.some(Boolean) ? `<div class="sm-zones"><span class="sm-k">Power zones</span>${zoneBar('power', s.power)}</div>` : '',
    s.heart.some(Boolean) ? `<div class="sm-zones"><span class="sm-k">Heart rate zones${s.topHrSec ? ` · ${span(s.topHrSec)} in Z5` : ''}</span>${zoneBar('hr', s.heart)}</div>` : '',
  ].join('');
  // the curve itself lives in its own place (power-curve.js); the summary only flags a new record
  const records = s.bests.filter((b) => b.best);
  // a practice ride's note goes last: it explains an absence, so it shouldn't push the top down
  const practiceLine = s.practice ? '<p class="sm-rec">Practice and sample rides don’t set records.</p>' : '';
  // a record beats an earlier best; a length's first value is only a start, so it isn't listed as one
  const beats = records.filter((b) => b.was);
  const link = '<a href="#curve" class="sm-curve-link">See your power curve</a>';
  const recLine = s.practice || !records.length
    ? ''
    : beats.length
      ? `<p class="sm-rec" data-best="true"><b>${beats.length === 1 ? 'New record' : `${beats.length} new records`}:</b> ${beats.map((b) => `${label(b.sec)} ${b.w} W (was ${b.was})`).join(', ')}. ${link}</p>`
      : `<p class="sm-rec">Your first bests are saved. ${link}</p>`;
  const take = takeaways(s).filter((t) => !(t.source === 'power-levels' && s.trained?.level === 5)); // said with the trained line
  const notes = take.length ? `<div class="sm-take"><span class="sm-k">To take with you</span>${take.map((t) => `<p data-source="${t.source}">${t.text}</p>`).join('')}</div>` : '';
  // the top says what it trained and for how long; here, why that counts
  // with VO2 max trained, Coggan's dose sits with it, right under the top (round 12: at the bottom, no tester found it)
  const dose = s.trained?.level === 5 ? '; his guide says more than 30 to 40 minutes of it in one session is hard to manage' : '';
  const trained = s.trained ? `<p class="sm-trained-why">Why ${s.trained.name}: Coggan's level ${s.trained.level}, ${s.trained.why}${dose}.</p>` : '';
  // read top down, it answers "was that a productive, hard ride, and is it accurate?": what it was,
  // how hard (and against your own riding), what it trained, the load, then whether to trust the numbers
  const relative = s.relative ? `<p class="sm-relative">${relativeWhy(s.relative)}</p>` : '';
  const hardOrTrained = trained || hard; // the Z5-or-higher line only when the trained line says nothing
  // what the numbers were worked out from, so a rider can check them against their own settings
  const from = [Number.isFinite(s.np) && s.ftp ? `FTP ${s.ftp} W` : null, s.lthr && (s.hrLoad || s.effortBy === 'hr' || s.loadCheck) ? `threshold heart rate ${s.lthr}` : null].filter(Boolean);
  const basis = from.length ? [{ kind: 'basis', text: `Worked out from your ${from.join(' and ')}, set in Settings.` }] : [];
  // the first problem is named at the top (summaryParts); the rest of the list sits here, so nothing is said twice
  const shownAbove = (s.trust ?? []).find((l) => TRUST_PROBLEMS.includes(l.kind));
  const trust = trustHtml([...(s.trust ?? []).filter((l) => l !== shownAbove && (l.kind !== 'estimated' || s.miles != null || s.avgMph != null)), ...(s.loadCheck ? [{ kind: 'load-check', text: loadCheckText(s.loadCheck) }] : []), ...basis]);
  const last = s.lastRun ? `<p class="sm-last">${lastTimeText(s.lastRun)}</p>` : '';
  const hrat = s.hrAtPower ? `<p class="sm-hrat">${hrAtPowerText(s.hrAtPower)}</p>` : '';
  return { head, recLine, more: `${relative}${hardOrTrained}${load}${trust}${last}${hrat}${numbers}${effortsHtml(s.efforts)}${lapsHtml(s.laps ?? [])}${zones}${notes}${practiceLine}` };
}

/**
 * The ride's numbers as the summary's stats grid shows them: heart-rate drift
 * only on a steady ride, since decoupling compares the halves of a steady
 * effort (TrainingPeaks); on intervals it reads the rests and efforts instead.
 * @param {object} snap RideStats snapshot  @param {{steady: object|null}|null} sum
 */
export function gridSnap(snap, sum) {
  return sum?.steady ? snap : { ...snap, driftPct: null };
}

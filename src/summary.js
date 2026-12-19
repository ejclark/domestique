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
import { relativeLoad, relativeText } from './relative-load.js';
import { lastTimeText } from './last-time.js';
import { steadyHr, hrAtPower, hrAtPowerText } from './hr-at-power.js';

/** Best-effort windows, in seconds: Garmin's power curve lengths (Eric, Dec 19). */
export const BEST_WINDOWS = [10, 30, 60, 180, 600, 1800, 3600];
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
export function rideSummary({ samples, np, movingMs, ftp, maxHr, saved = {}, practice = false, elapsedMs = null, miles = null, speedEst = false, driftPct = null, steadyBefore = [], laps = [], lthr = null, kg = null, free = false, planName = null, recent = null, intervals = [], lastRun = null, pastHrAt = [] }) {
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
    relative: relativeLoad(Number.isFinite(tss) ? Math.round(tss) : byHr?.value ?? null, recent),
    hasHr: hrs.some((h) => Number.isFinite(h) && h > 0),
    lthrSet: lthr > 0,
    moveHours: movingMs / 3600000,
    steady,
    effort: effortWord(ifactor),
    intensityPct: Number.isFinite(ifactor) ? Math.round(ifactor * 100) : null,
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
const label = (sec) => (sec < 60 ? `${sec} s` : `${sec / 60} min`);
const tick = (sec) => (sec < 60 ? `${sec}s` : `${sec / 60}m`);

/**
 * The power curve: best power held for each length of effort, this ride's
 * line over the all-time bests, records lit. Lengths sit on a log scale so
 * 10 seconds and an hour both get room.
 * @param {ReturnType<typeof rideSummary>} s
 */
export function curveSvg(s) {
  if (!s.bests.length) return '';
  const W = 360;
  const H = 150;
  const x0 = 18;
  const x1 = W - 18;
  const top = 26;
  const bottom = H - 26;
  const all = [...s.bests.map((b) => b.w), ...BEST_WINDOWS.map((sec) => s.saved[sec]).filter(Boolean)];
  const hi = Math.max(...all) * 1.08;
  const lo = Math.min(...all) * 0.85;
  const lx = (sec) => x0 + ((Math.log(sec) - Math.log(10)) / (Math.log(3600) - Math.log(10))) * (x1 - x0);
  const ly = (w) => bottom - ((w - lo) / (hi - lo)) * (bottom - top);
  const line = (pts, cls) => (pts.length > 1 ? `<polyline class="${cls}" points="${pts.map(([sec, w]) => `${lx(sec).toFixed(1)},${ly(w).toFixed(1)}`).join(' ')}"/>` : '');
  const savedPts = BEST_WINDOWS.filter((sec) => s.saved[sec]).map((sec) => [sec, s.saved[sec]]);
  const ridePts = s.bests.map((b) => [b.sec, b.w]);
  const dots = s.bests.map((b) => `<circle class="sm-dot"${b.best ? ' data-best="true"' : ''} cx="${lx(b.sec).toFixed(1)}" cy="${ly(b.w).toFixed(1)}" r="${b.best ? 5 : 3.5}"/><text class="sm-cv" x="${lx(b.sec).toFixed(1)}" y="${(ly(b.w) - 9).toFixed(1)}" text-anchor="middle">${b.w}</text>`).join('');
  const ticks = BEST_WINDOWS.map((sec) => `<text class="sm-ct" x="${lx(sec).toFixed(1)}" y="${H - 6}" text-anchor="middle">${tick(sec)}</text>`).join('');
  return `<svg class="sm-curve" viewBox="0 0 ${W} ${H}" role="img" aria-label="best power held for each length of effort">${line(savedPts, 'sm-saved')}${line(ridePts, 'sm-ride')}${dots}${ticks}</svg>`;
}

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
  const time = `${s.moving} moving${s.total ? ` · ${s.total} in all` : ''}`;
  const title = s.title ? `<p class="sm-title">${s.title}</p>` : '';
  const pct = s.effort && Number.isFinite(s.intensityPct) ? ` · ${s.intensityPct}% of FTP` : '';
  const head = `${title}<p class="sm-head">${s.effort ?? (s.title ? '' : 'Ride done')}${pct} <span>${time}</span></p>`;
  let load = s.tss === null ? '' : `<p class="sm-load"><b>Load ${s.tss}</b> (an hour at FTP is 100) · ${s.recovery}.</p>`;
  if (s.tss === null && s.hrLoad) {
    // Friel: a whole workout over an hour can't average 100 an hour, so more says the threshold is set low
    // said once: the trust block already says so when the ride sat over threshold for more than an hour
    const tooHigh = s.moveHours > 1.05 && s.hrLoad.value / s.moveHours >= 100 && !s.trust?.some((l) => l.kind === 'lthr');
    const note = tooHigh ? ' That is more than an hour at threshold, which by definition can only last about an hour, so your threshold heart rate may be set low.' : '';
    load = `<p class="sm-load"><b>Load ${s.hrLoad.value}</b> from heart rate · ${recoveryLine(s.hrLoad.value)}.${note}</p>`;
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
  const records = s.bests.filter((b) => b.best);
  const recLine = s.practice
    ? '<p class="sm-rec">Practice and sample rides don’t set records.</p>'
    : records.length
      ? `<p class="sm-rec" data-best="true"><b>${records.length === 1 ? 'New record' : `${records.length} new records`}:</b> ${records.map((b) => `${label(b.sec)} ${b.w} W${b.was ? ` (was ${b.was})` : ''}`).join(', ')}</p>`
      : '';
  const bests = s.bests.length
    ? `<div class="sm-power"><span class="sm-k">Best power you held, by length of effort${Object.keys(s.saved).length ? ' · dashed: your all-time best' : ''}</span>${curveSvg(s)}${recLine}</div>`
    : '';
  const take = takeaways(s);
  const notes = take.length ? `<div class="sm-take"><span class="sm-k">To take with you</span>${take.map((t) => `<p data-source="${t.source}">${t.text}</p>`).join('')}</div>` : '';
  const trained = s.trained ? `<p class="sm-trained">${s.trained.text}</p>` : '';
  // read top down, it answers "was that a productive, hard ride, and is it accurate?": what it was,
  // how hard (and against your own riding), what it trained, the load, then whether to trust the numbers
  const relative = s.relative ? `<p class="sm-relative">${relativeText(s.relative)}</p>` : '';
  const hardOrTrained = trained || hard; // the Z5-or-higher line only when the trained line says nothing
  const trust = trustHtml([...(s.trust ?? []).filter((l) => l.kind !== 'estimated' || s.miles != null || s.avgMph != null), ...(s.loadCheck ? [{ kind: 'load-check', text: loadCheckText(s.loadCheck) }] : [])]);
  const last = s.lastRun ? `<p class="sm-last">${lastTimeText(s.lastRun)}</p>` : '';
  const hrat = s.hrAtPower ? `<p class="sm-hrat">${hrAtPowerText(s.hrAtPower)}</p>` : '';
  return `${head}${relative}${hardOrTrained}${load}${trust}${last}${hrat}${numbers}${effortsHtml(s.efforts)}${lapsHtml(s.laps ?? [])}${zones}${bests}${notes}`;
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

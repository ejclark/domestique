/**
 * After the ride: was it productive and how hard was it? (Eric, Dec 19: "I want
 * to feel like I have been productive... as long as the measurements are
 * accurate"). Every word here rests on a published method, named in
 * sources.ts: the effort word on intensity factor and the recovery line on
 * training stress score (both TrainingPeaks, Coggan), the zones on Coggan's
 * power levels, and best efforts on mean-maximal power. Garmin's 0 to 5
 * training effect is their own model, so it isn't imitated.
 */
import { bottomLineHtml } from './bottom-line.ts';
import { lapsHtml } from './laps.ts';
import { POWER_ZONES, POWER_RPE, HR_ZONES, zoneIndex, stress } from './zones.ts';
import { wkg } from './weight.ts';
import { trustLines, trustHtml } from './trust.ts';
import { trainedLine } from './trained.ts';
import { findEfforts, effortsHtml } from './efforts.ts';
import { loadCheck, loadCheckText } from './load-check.ts';
import { rideTitle } from './titles.ts';
import { relativeLoad, relativeWhy, relativeDays } from './relative-load.ts';
import { lastTimeText } from './last-time.ts';
import { steadyHr, hrAtPower, hrAtPowerText } from './hr-at-power.ts';
import { ridePurpose } from './purpose.ts';
import { repBarsHtml } from './rep-bars.ts';
import { baselineCheck, anchorWhen, GUESS } from './baseline.ts';
import { PLANS } from './plan.ts';
import { workKj, totalsLine } from './ride-totals.ts';
import { dayLabel, lengthLabel } from './format.ts';
import { K } from './saved-keys.ts';
import { rideLength } from './kit/time/clock.ts';
import type { Sample } from './metrics.ts';

/** Best-effort windows, in seconds: Garmin's power curve lengths (Eric, Dec 19), plus 20 minutes, the length FTP is estimated from (TrainingPeaks help: best recent 20 min x 95%). */
export const BEST_WINDOWS = [10, 30, 60, 180, 600, 1200, 1800, 3600];
const BESTS_KEY = K.bests;
/** A reading past this is a sensor glitch, not a rider. */
const MAX_SANE_W = 2500;

/**
 * How hard the ride was, from intensity factor (NP / FTP), in TrainingPeaks'
 * ranges for a whole ride.
 * */
export function effortWord(ifactor: number|null) {
  if (!Number.isFinite(ifactor)) return null;
  // F-39: one plain scale everywhere (easy, moderate, hard, very hard), on TrainingPeaks' whole-ride ranges
  if (ifactor < 0.75) return 'Easy ride';
  if (ifactor < 0.85) return 'Moderate ride';
  if (ifactor < 0.95) return 'Hard ride';
  return 'Very hard ride';
}

/**
 * What the training load means for recovery, in TrainingPeaks' TSS ranges.
 * */
export function recoveryLine(tss: number|null) {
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
 * @param watts one a second
 * @returns null when the ride is shorter than the window
 */
export function meanMax(watts: (number|null)[], sec: number): number|null {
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
 * @param anchor FTP or max heart rate
 * */
export function zoneSeconds(values: (number|null)[], anchor: number, zones: {lo: number, hi: number}[]) {
  const s = new Array(zones.length).fill(0);
  for (const v of values) {
    const i = zoneIndex(v, anchor, zones);
    if (i >= 0) s[i] += 1;
  }
  return s;
}

/**
 * Compare this ride's best efforts with the rider's saved bests.
 * @param now by window
 * */
export function compareBests(now: Record<number, number|null>, saved: Record<number, number> = {}, practice = false): {sec: number, w: number, best: boolean, was: number|null}[] {
  return BEST_WINDOWS.filter((sec) => now[sec]).map((sec) => ({ sec, w: now[sec], was: saved[sec] ?? null, best: !practice && (!saved[sec] || now[sec] > saved[sec]) }));
}

/** Saved bests, or none. */
export function loadBests(storage: ReadsShelf|null) {
  try {
    const v = JSON.parse(storage?.getItem(BESTS_KEY) ?? '{}');
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

/** Keep the higher of saved and new. */
export function saveBests(storage: KeepsShelf, efforts: {sec: number, w: number}[]) {
  const saved = loadBests(storage);
  for (const e of efforts) if (!saved[e.sec] || e.w > saved[e.sec]) saved[e.sec] = e.w;
  setBests(storage, saved);
}
/** @param bests watts by length in seconds */
export const setBests = (storage: KeepsShelf, bests: Record<number, number>) => storage.setItem(BESTS_KEY, JSON.stringify(bests));

/**
 * Load from heart rate when there's no power (research backlog T2): Friel's
 * cycling heart rate zones as a share of threshold heart rate, and the TSS
 * an hour TrainingPeaks' "Estimating Training Stress Score" table gives each
 * one. Zone 2's low and high rows split it in halves (our split).
 */
const HR_TSS_HOUR = [[0.81, 30], [0.85, 50], [0.90, 60], [0.94, 70], [1.0, 80], [1.03, 100], [1.07, 120], [Infinity, 140]];

/** Load from heart rate, or null with no threshold heart rate or no heart rate. @param hrs one a second */
export function hrLoad(hrs: (number|null)[], lthr: number|null) {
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

const STEADY_KEY = K.steady;
const STEADY_MIN_MS = 20 * 60000;

/** A ride held in one heart rate zone: how far its heart rate drifted, over how long. */
type Steady = {zone: number, drift: number, minutes: number};

/**
 * A steady ride, or null: 20 moving minutes or more with 70% of the pedalling
 * time in two neighbouring power zones, and a drift reading. Its zone is the
 * heart rate zone it spent most time in, which says whether TrainingPeaks'
 * 5% mark applies (it is for steady rides at easy aerobic pace).
 * */
export function steadyRide({ power, heart, movingMs, driftPct }: {power: number[], heart: number[], movingMs: number, driftPct: number|null}) {
  if (!Number.isFinite(driftPct) || movingMs < STEADY_MIN_MS) return null;
  const all = power.reduce((a, b) => a + b, 0);
  if (!all) return null;
  const pair = Math.max(...power.slice(0, -1).map((s, i) => s + power[i + 1]));
  if (pair / all < 0.7) return null;
  const zone = heart.indexOf(Math.max(...heart)) + 1;
  const ride: Steady & {prev?: Steady|null} = { zone, drift: Math.round(driftPct * 10) / 10, minutes: Math.round(movingMs / 60000) };
  return ride;
}

/** Steady rides kept for comparing drift ride to ride, newest last. */
export function loadSteady(storage: ReadsShelf) {
  try {
    const v = JSON.parse(storage?.getItem(STEADY_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Keep this steady ride, the last 20. */
export function saveSteady(storage: KeepsShelf, ride: {zone: number, drift: number, minutes: number}, date: string) {
  const list = [...loadSteady(storage), { ...ride, date }].sort((a, b) => a.date.localeCompare(b.date)).slice(-20); // by day: a ride put back goes to its place
  storage.setItem(STEADY_KEY, JSON.stringify(list));
}
/** A discarded ride's own row goes: the last with its numbers, since a row holds no ride. */
export function dropSteady(storage, { zone, drift, minutes }) {
  const list = loadSteady(storage);
  const i = list.findLastIndex((r) => r.zone === zone && r.drift === drift && r.minutes === minutes);
  if (i >= 0) storage.setItem(STEADY_KEY, JSON.stringify(list.toSpliced(i, 1)));
}

/** How many intervals a workout plans, by its name (plan.ts), or null. */
export function plannedIntervals(name: string|null) {
  const plan = name ? Object.values(PLANS).find((p) => p.name === name) : null;
  const n = plan?.steps.filter((st) => st.kind === 'work').length ?? 0;
  return n || null;
}

/** The plain effort scale, easiest first (F-39). */
const EFFORTS = ['Easy ride', 'Moderate ride', 'Hard ride', 'Very hard ride'];
/**
 * How each power level feels, as a plain word: Coggan's perceived exertion
 * per level (zones.ts POWER_RPE: L1 under 2, L2 2-3, L3 3-4, L4 4-5, L5 6-7,
 * L6 over 7, L7 maximal) read on the 10-point scale's own words (3 moderate,
 * 5 hard, 7 very hard).
 */
const LEVEL_EFFORT = ['Easy ride', 'Easy ride', 'Moderate ride', 'Hard ride', 'Very hard ride', 'Very hard ride', 'Very hard ride'];
/** What each trained level works, in plain words (trained.ts, Coggan's descriptions). */
const PLAIN_TRAINED = {
  endurance: 'all-day pace',
  tempo: 'brisk group-ride pace',
  threshold: 'long efforts near your hour limit',
  'VO2 max': 'short intervals for top-end fitness',
  'anaerobic capacity': 'short all-out bursts',
};

/**
 * The ride's verdict: a plain effort word on a stated basis, then what it
 * trained in plain words, zone detail last (F-39: "Tempo work" and "VO2 max
 * work" left a beginner unable to tell easy rides from hard; F-20: a tempo
 * ride listed as "Easy ride"). A ride that trained tempo or harder (Coggan's
 * level 3 and up, trained.ts) is judged by how that level feels on Coggan's
 * 10-point scale (zones.ts POWER_RPE), since a warm-up and cool-down can make
 * 33 minutes of tempo read easy as a whole-ride average; else, or when the
 * whole-ride share of FTP is harder still, TrainingPeaks' whole-ride ranges
 * (effortWord); with no power, the heart-rate load. The summary headline,
 * past rides, the share card and the closing voice line all read it.
 * @returns
 *   label: word and what, the one phrase said and shown everywhere ("Moderate ride, brisk group-ride pace")
 */
export function rideVerdict(s: {trained: {level: number, name: string, sec: number}|null, effort: string|null, effortBy: string|null, intensityPct: number|null}): {word: string, basis: string, what: string|null, zone: string|null, label: string, by: 'trained'|'power'|'hr'}|null {
  const t = s.trained;
  const power = s.effortBy === 'power';
  const plain = power && t ? PLAIN_TRAINED[t.name] ?? null : null;
  const zone = power && t ? `${t.sec < 60 ? `${Math.round(t.sec)} s` : `${Math.round(t.sec / 60)} min`} in Z${t.level}, ${t.name}` : null;
  // the trained phrase is what the most-ridden zone works; when the whole ride reads harder than that zone feels,
  // it says so ("most time at all-day pace"), or 82% of FTP read as all-day pace (P-315, sourced-facts rule)
  const make = (word, basis, by) => {
    const harder = plain && t && EFFORTS.indexOf(word) > EFFORTS.indexOf(LEVEL_EFFORT[t.level - 1]);
    const what = plain && harder ? `most time at ${plain}` : plain;
    return { word, basis, what, zone, label: what ? `${word}, ${what}` : word, by };
  };
  const byLevel = power && t?.level >= 3 ? LEVEL_EFFORT[t.level - 1] : null;
  if (byLevel && EFFORTS.indexOf(byLevel) >= EFFORTS.indexOf(s.effort)) return make(byLevel, `feels ${POWER_RPE[t.level - 1]} of 10`, 'trained');
  if (!s.effort) return null;
  return power ? make(s.effort, `whole ride ${s.intensityPct}% of FTP`, 'power') : make(s.effort, 'by heart rate', 'hr');
}

/** The verdict as one line: "Moderate ride (feels 3–4 of 10) · brisk group-ride pace · 33 min in Z3, tempo". */
export function verdictLine(v: ReturnType<typeof rideVerdict>) {
  return [`${v.word} (${v.basis})`, v.what, v.zone].filter(Boolean).join(' · ');
}

/**
 * The summary as plain facts, ready to draw or say.
 * */
export function rideSummary({ samples, np, movingMs, ftp, maxHr, saved = {}, practice = false, elapsedMs = null, miles = null, speedEst = false, driftPct = null, steadyBefore = [], laps = [], lthr = null, kg = null, free = false, planName = null, recent = null, intervals = [], lastRun = null, pastHrAt = [], aim = null, checks = [], pastPurpose = [], timeZone, baselineRides = null, ftpAt = null, lthrAt = null, maxHrAt = null, pacedBy = 'power', now = Date.now() }: {samples: Omit<Sample, 't'>[], np: number|null, movingMs: number,   ftp: number, maxHr: number, saved?: Record<number, number>; practice?: boolean; elapsedMs?: any; miles?: any; speedEst?: boolean; driftPct?: any; steadyBefore?: any; laps?: any; lthr?: any; kg?: any; free?: boolean; planName?: any; recent?: any; intervals?: any; lastRun?: any; pastHrAt?: any; aim?: any; checks?: any; pastPurpose?: any; timeZone?: any; baselineRides?: any; ftpAt?: any; lthrAt?: any; maxHrAt?: any; pacedBy?: string; now?: any }) {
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
  // the day each setting was last changed, said beside it wherever the summary doubts it (baseline.ts)
  const when = { ftp: anchorWhen(ftp, ftpAt, GUESS.power, timeZone), hr: anchorWhen(maxHr, maxHrAt, GUESS.hr, timeZone), lthr: anchorWhen(lthr, lthrAt, null, timeZone) };
  const check = Number.isFinite(tss)
    ? loadCheck({ tss: Math.round(tss), hr: hrLoad(hrs, lthr)?.value ?? null, movingMs, hardEfforts: efforts.filter((e) => e.watts > ftp).length })
    : null;
  const facts = {
    title: rideTitle({ movingMs, planName: free ? null : planName, free, efforts, steady, power, heart }),
    trained: trainedLine(power),
    efforts: free ? efforts : [],
    trust: trustLines({ samples: ridden, np, movingMs, ftp, lthr, maxHr, speedEst, hrOnlyLoad: !!byHr, when }),
    laps,
    hrLoad: byHr,
    loadCheck: check,
    plan: free ? null : planName, // saved with the ride, so the next run of this workout can race it
    intervals: free ? [] : intervals,
    lastRun: lastRun && !lastRun.first && { ...lastRun, day: dayLabel(lastRun.at, timeZone, { weekday: true }) }, // the day in the rider's zone (was the device's)
    hrAt: steadyHr(samples, ftp), // saved with the ride, so later rides can compare
    hrAtPower: null,
    ftp,
    maxHr,
    when,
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
    moving: rideLength(movingMs),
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
    total: Number.isFinite(elapsedMs) && elapsedMs - movingMs >= 60000 ? rideLength(elapsedMs) : null,
    miles: Number.isFinite(miles) && miles >= 0.05 ? miles.toFixed(1) : null,
    avgMph: Number.isFinite(miles) && movingMs > 60000 ? (miles / (movingMs / 3600000)).toFixed(1) : null,
    speedEst,
    kj: workKj(samples), // work at the pedals; calories from it (ride-totals.ts)
  };
  const out: Flat<typeof facts & Judged> = facts;
  out.hrAtPower = hrAtPower(out.hrAt, pastHrAt);
  // what the ride was meant to do, and how it went against that and your own past rides (purpose.ts)
  // are FTP and threshold heart rate still right? Checked against the last 6 weeks, today included (baseline.ts)
  if (baselineRides) {
    const b = baselineCheck({ ftp, ftpAt, lthr, lthrAt, rides: [...baselineRides, { at: now, bests: out.bests }], now, timeZone, today: { np, movingMs } });
    out.baseline = b;
    out.ftpSet = Number.isFinite(ftpAt) ? dayLabel(ftpAt, timeZone) : null;
    out.trust = [...out.trust, { kind: b.ftp.problem ? 'ftp-drift' : 'baseline', text: b.ftp.text }, ...(b.lthr ? [{ kind: 'baseline-hr', text: b.lthr.text }] : [])];
  }
  out.purpose = ridePurpose({ aim: free ? aim : null, checks: free ? [] : checks, efforts: out.efforts, lastRun, past: pastPurpose, curve: baselineRides ? { rides: baselineRides, today: out.bests, now } : null, maxHr, ftp, timeZone, planned: free ? null : plannedIntervals(planName) });
  out.reps = free || pacedBy === 'hr' ? [] : checks.filter((c) => Number.isFinite(c.watts)).map(({ watts: w, band }) => ({ watts: w, band })); // saved, so a reopened ride draws its bars (rep-bars.ts); none by heart rate, whose target wasn't watts
  out.verdict = rideVerdict(out);
  out.effort = out.verdict?.label ?? null; // the one verdict phrase: headline, history label, share card and voice all read it (F-20, F-39)
  return out;
}

/**
 * One or two things to take away, each tied to the rider's own numbers and to
 * a source (Eric, Dec 19: "any thoughts I can take with me after the workout
 * helps me ask better questions"). Facts, not advice.
 * */
export function takeaways(s: Partial<Summary>): {text: string, source: string}[] {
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
const label = (sec) => lengthLabel(sec);

/** Zone bar: one segment per zone, sized by time. */
export function zoneBar(m: 'power'|'hr', secs: number[]) {
  const total = secs.reduce((a, b) => a + b, 0);
  if (!total) return '';
  const segs = secs
    .map((s, i) => (s ? `<span class="sm-seg" data-m="${m}" data-z="${i + 1}" style="flex:${s}" title="Z${i + 1} ${span(s)}"></span>` : ''))
    .join('');
  // the times in words under the bar, so the colours aren't the only way to read it (round 12: no tester could read zone times)
  const said = secs.map((t, i) => (t >= 60 ? `Z${i + 1} ${span(t)}` : null)).filter(Boolean).join(' · ');
  return `<div class="sm-bar" role="img" aria-label="${m === 'power' ? 'power' : 'heart rate'} time in zones">${segs}</div><p class="sm-bar-k">${said}</p>`;
}

/** With no power zones to name what it trained, where heart rate spent most of the ride. */
function hrMost(s: {heart?: number[], power?: number[], maxHr?: number}, paced = false) {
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
const KEY_OPEN = '<details class="sm-key"><summary>What FTP, load and the zones mean</summary>';
const KEY_BODY = '<p><b>Easy to very hard:</b> how its main work feels on Coggan\'s 10-point scale: easy under 3, moderate 3 to 4 (tempo), hard 4 to 5 (threshold), very hard 6 and up. A ride that trained nothing harder than endurance, or whose whole-ride share of FTP reads harder, goes by that share (TrainingPeaks): easy under 75%, moderate to 85%, hard to 95%, very hard above.</p><p><b>FTP:</b> the power you can hold for about an hour. Your power zones and how hard a ride counts come from it.</p><p><b>Load:</b> how much the ride asked of you. An hour at FTP scores 100.</p><p><b>Zones:</b> power zones run Z1, easy, to Z7, all-out sprints; Z4 is about your hour effort, Z5 the very hard 3 to 8 minute efforts. Heart-rate zones run Z1 to Z5.</p>';
/**
 * The key on a ride with no power (blind round, sum-06: FTP lines confused a
 * rider who wore only a strap). Source: hr-load (Friel: about 100 an hour at
 * threshold heart rate).
 */
const KEY_OPEN_HR = '<details class="sm-key"><summary>What load and the zones mean</summary>';
const KEY_BODY_HR = '<p><b>Load:</b> how much the ride asked of you. An hour at your threshold heart rate scores about 100.</p><p><b>Zones:</b> Heart-rate zones run Z1, easy, to Z5, your hardest.</p>';
/** TrainingPeaks (TSS vs hrTSS), beside the load so a strap-only rider sees it with the number (sum-06). */
const HR_LOAD_CAVEAT = 'Heart-rate load: close on steady riding, low on short, hard efforts.';

/** Trust problems that a rider should see before the numbers (trust.ts kinds). */
const TRUST_PROBLEMS = ['zones-disagree', 'max-hr', 'lthr', 'ftp', 'ftp-drift', 'gap-hr', 'gap-power', 'spike'];
/** Load-check verdicts that say a setting is off (load-check.ts), so the numbers can't be called sound. */
const LOAD_PROBLEMS = ['hr-low', 'hr-high'];
/** Trust lines that answer "Is my FTP still right?" instead, when that question shows. */
const BASELINE_KINDS = ['ftp-drift', 'baseline', 'baseline-hr'];

export type Summary = ReturnType<typeof rideSummary>;
type Checked = NonNullable<Judged['baseline']>;
/** A summary as an older build may have kept it: any part may be missing, and the FTP answer may have less in it. */
export type KeptSummary = Partial<Omit<Summary, 'baseline'>> & {baseline?: Omit<Checked, 'ftp'> & {ftp: Partial<Checked['ftp']>}};
type Flat<T> = {[K in keyof T]: T[K]};
/** What is added once the ride is judged against the plan, his past rides and his settings. */
type Judged = {baseline?: ReturnType<typeof baselineCheck>, ftpSet?: string|null, purpose?: ReturnType<typeof ridePurpose>, reps?: {watts: number, band: [number, number]}[], verdict?: ReturnType<typeof rideVerdict>};

/** TrainingPeaks' recovery bands by load (sources.ts training-load), the same as recoveryLine. */
const RECOVERY_BANDS: [number, string, string][] = [[150, 'under 150', 'Most likely'], [300, '150 to 300', 'Not fully'], [450, '300 to 450', 'Probably not'], [Infinity, 'over 450', 'No']];

/**
 * "Am I recovered tomorrow?" answered in its first words, then TrainingPeaks'
 * expectation for the load (its number sits in "How hard was it?" just above,
 * so it isn't said twice). */
export function recoveryAnswer(load: number|null) {
  if (!Number.isFinite(load)) return null;
  const [, , verdict] = RECOVERY_BANDS.find(([top]) => load < top);
  return `${verdict}: ${recoveryLine(load)} after a load like this one (TrainingPeaks' scale).`;
}

/** The whole recovery scale, the rider's band in bold, so they see how near the next band they are. */
function recoveryScale(load: number) {
  const bands = RECOVERY_BANDS.map(([top, words], i) => {
    const part = `${words}, ${recoveryLine(i ? RECOVERY_BANDS[i - 1][0] : 0)}${i < RECOVERY_BANDS.length - 1 ? ';' : '.'}`;
    return load < top && (i === 0 || load >= RECOVERY_BANDS[i - 1][0]) ? `<b>${part}</b>` : part;
  });
  return `TrainingPeaks' recovery scale, by load (this ride: ${Math.round(load)}): ${bands.join(' ')}`;
}

/**
 * One of the rider's own questions (round 3, direction 3b: blind riders had
 * to dig in More for "will I be recovered" and "did my FTP drop"): the
 * question as a heading, its answer in the first line, the working folded.
 */
function question(id, heading, lines, fold = '') {
  const body = lines.filter(Boolean).join('');
  return body ? `<section class="sm-q" data-q="${id}"><h3 class="sm-qh">${heading}</h3>${body}${fold}</section>` : '';
}
const folded = (label, html) => (html ? `<details class="sm-qd"><summary>${label}</summary>${html}</details>` : '');

/**
 * The summary in two parts (round 11: the old summary showed about 45
 * numbers where about 7 answer Eric's question). The top is the rider's
 * questions, in the order they ask them, each answered in its first line:
 * did it do its job (purpose.ts; Eric, Dec 19: "it depends") or what did it
 * train, how hard was it, am I recovered tomorrow, is my FTP still right, can
 * I trust the numbers; then a new record. Each question's working, cited, is
 * folded under it. The rest (averages, zones, each effort) goes to More.
 * @returns bottom: the big bottom line that opens the summary (bottom-line.ts, F-62)
 */
export function summaryParts(s: KeptSummary): {bottom: string, top: string, more: string} {
  // no power on this ride: FTP lines don't apply, and the load comes from heart rate
  const noPower = !(s.power ?? []).some((sec) => sec > 0) && !Number.isFinite(s.np) && !Number.isFinite(s.tss);
  const hrLoadOnly = !Number.isFinite(s.tss) && !!s.hrLoad;
  const time = `${s.moving} moving${s.total ? ` · ${s.total} in all` : ''}`;
  // The effort word is the whole ride's share of FTP (TrainingPeaks: under 75% easy, 75 to 85% endurance). A ride
  // that trained tempo or harder (Coggan level 3+, from 76% of FTP, trained.ts) is headed by what it trained, with
  // the whole-ride share beside it, so the headline can't argue with the trained line (sum-02: "Easy overall" over 33 min of tempo)
  // a ride saved before verdicts existed (history.ts reopens it) is lifted the old way
  const lifted = s.verdict ? s.verdict.by === 'trained' : ['Easy ride', 'Endurance ride'].includes(s.effort) && s.trained?.level >= 3;
  const pct = s.effort && Number.isFinite(s.intensityPct) ? ` · ${s.intensityPct}% of FTP${lifted ? ' overall' : ''}${s.baseline?.ftp.problem && Number.isFinite(s.np) ? `, which may be set low (about ${Math.round((s.np / s.baseline.ftp.estimate) * 100)}% at ${s.baseline.ftp.estimate} W)` : ''}` : s.effort && s.effortBy === 'hr' ? (hrLoadOnly && !s.relative ? '' : ' · by heart rate') : ''; // the load part says "from heart rate" itself
  const loadValue = Number.isFinite(s.tss) ? s.tss : s.hrLoad?.value ?? null;
  const loadPart = loadValue == null ? '' : s.relative ? `load ${loadValue} · ${relativeDays(s.relative)} · ` : `load ${loadValue}${Number.isFinite(s.tss) ? ' (an hour at FTP is 100)' : ' from heart rate'} · `;
  // F-39: the plain effort word on its basis, what it trained, zone detail last; the whole-ride share only when the basis isn't it
  // the heart-rate basis goes unsaid only where the load beside it already says "from heart rate" (sum-06: said once)
  const plain = s.verdict?.label ? (s.verdict.by === 'hr' && loadPart.includes('from heart rate') ? s.verdict.word : verdictLine({ ...s.verdict, zone: null })) : null; // the zone minutes are the trained line's, just above (said once)
  const word = plain ?? (s.verdict ? s.verdict.word : lifted ? `${s.trained.name[0].toUpperCase()}${s.trained.name.slice(1)} work` : s.effort);
  const shownPct = plain && s.verdict.by !== 'trained' ? '' : pct;
  const head = `<p class="sm-head">${word ?? (s.title ? s.title : 'Ride done')}${shownPct} <span>${loadPart}${time}</span></p>`;

  // 1. did it do its job, or, with no job set, what did it train
  // a ride paced by heart rate is credited by heart rate (round 14: "60 min in Z2" by power hid a heart-rate miss)
  const paced = s.purpose?.mode === 'hr' && s.hasHr;
  const trained = paced ? hrMost(s, true) : s.trained ? `<p class="sm-trained">Trained, by power zones: ${s.trained.name}, ${s.trained.sec < 60 ? `${Math.round(s.trained.sec)} s` : `${Math.round(s.trained.sec / 60)} min`} in Z${s.trained.level}.</p>` : hrMost(s);
  const purpose = s.purpose ? `<p class="sm-purpose"><b>${s.purpose.headline}</b>${s.purpose.growth ? ` ${s.purpose.growth}` : ''}</p>` : '';
  let went = ''; // how the work went: the efforts on a free ride, last time on a workout ridden before
  const covered = ['intervals', 'push'].includes(s.purpose?.kind); // the headline already says how the work went
  if (covered) went = '';
  else if (s.lastRun) {
    const d = s.lastRun.avgDiff;
    const day = s.lastRun.day ?? dayLabel(s.lastRun.at, undefined, { weekday: true });
    went = `<p class="sm-last1">${d === 0 ? 'The same per interval as' : `${Math.abs(d)} W ${d > 0 ? 'more' : 'less'} per interval than`} last time (${day}).</p>`;
  } else if (s.efforts?.length >= 2) {
    const e = s.efforts;
    const lens = e.map((x) => Math.round(x.sec / 60));
    const len = Math.min(...lens) === Math.max(...lens) ? `${lens[0]} min` : `${Math.min(...lens)} to ${Math.max(...lens)} min`;
    const p = Math.round(((e[e.length - 1].watts - e[0].watts) / e[0].watts) * 100);
    went = `<p class="sm-efforts1">${e.length} hard efforts of ${len}; ${p <= -3 ? `the last was ${-p}% under the first` : p >= 3 ? `the last was ${p}% over the first` : 'they held steady, first to last'}.</p>`;
  }
  // with VO2 max trained, Coggan's dose sits with it (round 12: at the bottom, no tester found it)
  const dose = s.trained?.level === 5 ? '; his guide says more than 30 to 40 minutes of it in one session is hard to manage' : '';
  const why = s.trained ? `<p class="sm-trained-why">Why ${s.trained.name}: Coggan's level ${s.trained.level}, ${s.trained.why}${dose}.</p>` : '';
  const jobQ = purpose ? 'Did it do its job?' : went ? 'How did the work go?' : 'What did it train?';
  const job = question('job', jobQ, [repBarsHtml(s.reps, s.lastRun?.before), purpose, went, trained], folded('Why it counts', why));

  // 2. how hard: the effort word, share of FTP, load and time; what the words mean, and the load against your own riding, folded
  const relative = s.relative ? `<p class="sm-relative">${relativeWhy(s.relative)}</p>` : '';
  const hardFoldPower = s.effort || s.trained ? `${KEY_OPEN}${KEY_BODY}${relative}</details>` : folded('Against your own riding', relative);
  const caveat = hrLoadOnly ? `<p class="sm-hr-caveat">${HR_LOAD_CAVEAT}</p>` : '';
  const hardFold = noPower && (s.effort || s.trained) ? `${KEY_OPEN_HR}${KEY_BODY_HR}${relative}</details>` : hardFoldPower;
  // F-44: distance and calories, the totals bike and watch apps lead with, under the verdict so it stays first
  // a ride saved before kJ was kept (history.ts reopens it) has no line rather than a wrong "needs power"
  const totals = 'kj' in s ? `<p class="sm-totals">${totalsLine(s)}</p>` : '';

  // 3. recovered tomorrow: TrainingPeaks' band for the load, the whole scale folded
  let recAnswer = '';
  let recFold = '';
  if (Number.isFinite(s.tss)) {
    recAnswer = recoveryAnswer(s.tss);
    recFold = `<p class="sm-load">${recoveryScale(s.tss)}</p>`;
  } else if (s.hrLoad) {
    // Friel: a whole workout over an hour can't average 100 an hour, so more says the threshold is set low
    // said once: the trust block already says so when the ride sat over threshold for more than an hour
    const tooHigh = s.moveHours > 1.05 && s.hrLoad.value / s.moveHours >= 100 && !s.trust?.some((l) => l.kind === 'lthr');
    const note = tooHigh ? ' That is more than an hour at threshold, which by definition can only last about an hour, so your threshold heart rate may be set low.' : '';
    recAnswer = recoveryAnswer(s.hrLoad.value);
    recFold = `<p class="sm-load">Load from heart rate. ${recoveryScale(s.hrLoad.value)}${note}</p>`;
  } else if (s.hasHr && !s.lthrSet) {
    recAnswer = 'No load to judge it by yet. Set your threshold heart rate to get a load from heart rate.';
  }
  const recover = question('recover', 'Am I recovered tomorrow?', [recAnswer && `<p class="sm-next-day">${recAnswer}</p>`], folded('The recovery scale', recFold));

  // 4. is FTP still right: checked against the last 6 weeks (baseline.ts), the rule and threshold heart rate folded
  const b = s.baseline;
  // a ride saved before these answers existed keeps its full line (history.ts reopens old summaries)
  const ftpQ = b && !noPower ? question('ftp', 'Is my FTP still right?', [`<p class="sm-ftp" data-ok="${b.ftp.status ? b.ftp.status === 'fits' || (b.ftp.status === 'unconfirmed' && !b.ftp.doubt) : !b.ftp.problem}">${b.ftp.answer ?? b.ftp.text}</p>`], folded('How it is checked', `${b.ftp.detail ? `<p>${b.ftp.detail}</p>` : ''}${b.lthr ? `<p>${b.lthr.text}</p>` : ''}`)) : '';

  // 5. can I trust the numbers: a problem first, by name; else what the numbers rest on; the full list folded
  const { all, problems } = trustList(s);
  // F-18: a caveat only for a real reason (sensors or settings disagree, a value past its limit, dropouts),
  // named in its own line below the verdict; F-16, F-17: otherwise one line on what the numbers were worked
  // out from, said once and correctly, with no claim about whose setting it is
  const powered = Number.isFinite(s.np) && Number.isFinite(s.intensityPct);
  const hrBased = !powered && (s.effortBy === 'hr' || !!s.hrLoad);
  let trust1 = '';
  if (problems.length) {
    trust1 = `<p class="sm-trust1" data-ok="false"><b>Check the numbers:</b> ${problems[0].text}${problems.length > 1 ? ` (and ${problems.length - 1} more below)` : ''}</p>`;
  } else if (s.hasHr || Number.isFinite(s.np)) {
    const rest = powered
      ? `the share of FTP weighs surges more than a plain average: ${s.np} W against your FTP of ${s.ftp} W${s.ftpSet ? `, set ${s.ftpSet}` : ''}${Number.isFinite(s.avgW) && s.avgW !== s.np ? ` (plain average ${s.avgW} W)` : ''}`
      : hrBased ? `load from your threshold heart rate of ${s.lthr}`
        : `heart-rate zones from your ${s.lthr ? `threshold heart rate of ${s.lthr}` : `max heart rate of ${s.maxHr}`}`;
    // vouch for the numbers only when the setting behind them has a date and nothing doubts it (FTP out of date
    // or looking low, baseline.ts); else say what was measured and what it rests on, with no warning
    const anchorWhen = powered ? s.when?.ftp : hrBased || s.lthr ? s.when?.lthr : s.when?.hr;
    const dated = typeof anchorWhen === 'string' && anchorWhen.startsWith('set ');
    const sure = powered && b?.ftp.status ? !b.ftp.doubt : dated;
    trust1 = sure
      ? `<p class="sm-trust1" data-ok="true"><b>Numbers look sound:</b> sensors steady; ${rest}.</p>`
      : `<p class="sm-trust1" data-ok="true"><b>Sensors steady:</b> no dropouts or spikes; ${rest}.</p>`;
  }
  // what the numbers were worked out from, said in the fold only when the answer above was a problem (F-17: once)
  const from = [powered && s.ftp ? `FTP, ${s.ftp} W` : null, s.lthr && (s.hrLoad || s.effortBy === 'hr' || s.loadCheck) ? `threshold heart rate, ${s.lthr}` : null].filter(Boolean);
  const basis = problems.length && from.length ? [{ kind: 'basis', text: `Worked out from your ${from.join(', and ')} (change ${from.length > 1 ? 'them' : 'it'} in Settings).` }] : [];
  // the first problem is the answer; the rest of the list sits under it, so nothing is said twice
  // "sensors steady" is the sound answer's own words, so the list doesn't say it again
  // the heart-rate load caveat sits beside the load already
  const lines = [...all.filter((l) => l !== problems[0] && !(caveat && l.kind === 'hr-load') && !(l.kind === 'clean' && !problems.length) && (l.kind !== 'estimated' || s.miles != null || s.avgMph != null)), ...basis];
  const trustQ = question('trust', 'Can I trust the numbers?', [trust1], folded('What they rest on', lines.length ? trustHtml(lines).replace(/<p class="sm-trust-h">[^<]*<\/p>/, '') : ''));
  const list = trustQ ? '' : trustHtml([...(s.trust ?? []), ...basis]);

  const { recLine, more } = moreHtml(s, list);
  // F-62, P-340: the bottom line first, big: how hard, the load and its source, whether to trust it, tomorrow.
  // The short effort word, not the trained line beside it (that stays in How hard was it?).
  const check = problems.length > 0;
  const bottom = bottomLineHtml({ word: s.verdict?.word ?? word, load: loadValue, fromHr: hrLoadOnly, recovery: recoveryLine(loadValue), check });
  // the heart-rate caveat is said once: in the bottom line when it carries it, else beside the load (y4)
  const hard = question('hard', 'How hard was it?', [head, bottom && hrLoadOnly && !check ? '' : caveat, totals], hardFold);
  return { bottom, top: `${job}${hard}${recover}${ftpQ}${trustQ}${recLine}`, more };
}

/**
 * What "Can I trust the numbers?" weighs: every trust line and the load check,
 * and the ones that name a problem. */
function trustList(s: KeptSummary) {
  const shown = (s.trust ?? []).filter((l) => !(s.baseline && BASELINE_KINDS.includes(l.kind)));
  const load = s.loadCheck ? { kind: 'load-check', text: loadCheckText(s.loadCheck), off: LOAD_PROBLEMS.includes(s.loadCheck.kind) } : null;
  const all = [...shown, ...(load ? [load] : [])];
  return { all, problems: all.filter((l) => TRUST_PROBLEMS.includes(l.kind) || l.off) };
}

/**
 * Tomorrow, as the closing voice line says it: the screen's own bottom line
 * (summaryParts), so a strap-only ride hears it too, and a ride whose numbers
 * are in doubt hears that instead of a promise.
 * @returns for bookends.ts closingLine
 */
export function closingTomorrow(s: KeptSummary): string|null {
  const line = recoveryLine(Number.isFinite(s.tss) ? s.tss : s.hrLoad?.value ?? null);
  return line && trustList(s).problems.length ? 'check the numbers on screen' : line;
}

/** The summary's heading: the ride's title (round 11: a title line above the effort was a third headline). */
export const rideHeading = (s: {title?: string|null}, fallback: string) => s?.title ?? fallback;

/**
 * The whole summary as one piece: the bottom line (F-62), the top, then the rest.
 * */
export function summaryHtml(s: KeptSummary) {
  const { bottom, top, more } = summaryParts(s);
  return `${bottom}${top}${more}`;
}

/** More: averages, zones, each effort (ride.html names it so), and the record line for the top. @param trust the accuracy list, when no question took it */
function moreHtml(s, trust: string = '') {
  const est = s.speedEst ? ', est.' : '';
  // distance is on the top's totals line (F-44); a ride saved before that line keeps it here
  const perKilo = Number.isFinite(s.avgWkg) ? s.avgWkg.toFixed(1) : null;
  const nums = [['avg power', s.avgW, 'W'], ['avg power per kilo', perKilo, 'W/kg'], ['max power', s.maxW, 'W'], ['avg cadence', s.avgRpm, 'rpm'], ['max cadence', s.maxRpm, 'rpm'], [`distance${est}`, 'kj' in s ? null : s.miles ?? null, 'mi'], [`avg speed${est}`, s.avgMph ?? null, 'mph']]
    .filter(([, v]) => v !== null)
    .map(([k, v, u]) => `<li><b>${v}</b> ${u}<span class="sm-k">${k}</span></li>`)
    .join('');
  const numbers = nums ? `<ul class="sm-nums">${nums}</ul>` : '';
  // the Z5-or-higher line only when no trained line says what the hard time trained
  const hard = s.hardSec && !s.trained ? `<p class="sm-hard"><b>${span(s.hardSec)}</b> in Z5 power or higher, the hardest efforts</p>` : '';
  const zones = [
    s.power.some(Boolean) ? `<div class="sm-zones"><span class="sm-k">Power zones</span>${zoneBar('power', s.power)}</div>` : '',
    s.heart.some(Boolean) ? `<div class="sm-zones"><span class="sm-k">Heart rate zones${s.topHrSec ? ` · ${span(s.topHrSec)} in Z5` : ''}</span>${zoneBar('hr', s.heart)}</div>` : '',
  ].join('');
  // the curve itself lives in its own place (power-curve.ts); the summary only flags a new record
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
  const last = s.lastRun ? `<p class="sm-last">${lastTimeText(s.lastRun)}</p>` : '';
  const hrat = s.hrAtPower ? `<p class="sm-hrat">${hrAtPowerText(s.hrAtPower)}</p>` : '';
  return { recLine, more: `${hard}${trust}${last}${hrat}${numbers}${effortsHtml(s.efforts)}${lapsHtml(s.laps ?? [])}${zones}${notes}${practiceLine}` };
}

/**
 * The ride's numbers as the summary's stats grid shows them: heart-rate drift
 * only on a steady ride, since decoupling compares the halves of a steady
 * effort (TrainingPeaks); on intervals it reads the rests and efforts instead.
 * @param snap RideStats snapshot */
export function gridSnap(snap: Loose, sum: {steady: Loose|null}|null) {
  return sum?.steady ? snap : { ...snap, driftPct: null };
}

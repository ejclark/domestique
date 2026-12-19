/**
 * The "productive" headline (Eric, Dec 19: "it depends"): a ride is judged
 * against what it was meant to do, and against the rider's own past rides
 * rather than an outside ceiling alone.
 *
 * - easy: a steady band in Z2 or lower; the point is keeping heart rate (or
 *   power) down, so the headline is the share of the ride in the band and
 *   how much went over it.
 * - steady: a steady band above Z2 (Eric's 173 to 175 bpm ride); the share
 *   held in the band.
 * - intervals: a workout; how many intervals hit their target, and whether
 *   the last held up against the first (a fade can be a sign of tiring,
 *   Eric's words).
 * - push: a free ride with two or more hard efforts; whether they held up.
 *
 * Growth compares with the rider's own past: the share in band against the
 * newest easy or steady ride, watts per interval for a workout ridden
 * before, and for a pushing ride today's best at the efforts' length against
 * the last 6 weeks of the power curve (or, before there is one, the average
 * effort of the last pushing ride of similar length). Facts from the rider's own rides only; no verdict beyond more,
 * less or the same, and no threshold of our own.
 */
import { HR_ZONES, POWER_ZONES } from './zones.js';
import { stepVerdict, NEAR } from './story.js';
import { missJudge, missWords } from './missed.js';
import { BEST_WINDOWS } from './summary.js';
import { RECENT_DAYS } from './power-curve.js';

const pct = (part, all) => Math.round((part / all) * 100);
const dateOf = (at, timeZone) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone });
const newest = (rows) => [...rows].sort((a, b) => b.at - a.at)[0] ?? null;

/**
 * What the ride was meant to do.
 * @param {{aim?: {mode: 'hr'|'power', low: number, high: number}|null, checks?: {watts: number, band: [number, number]}[], efforts?: {watts: number, sec: number}[], maxHr: number, ftp: number}} p
 * @returns {'easy'|'steady'|'intervals'|'push'|null}
 */
export function purposeKind({ aim = null, checks = [], efforts = [], maxHr, ftp }) {
  if (checks?.length) return 'intervals';
  const easy = aim && Number.isFinite(aim.low) && Number.isFinite(aim.high)
    ? (aim.low + aim.high) / 2 <= (aim.mode === 'hr' ? HR_ZONES[1].hi * maxHr : POWER_ZONES[1].hi * ftp)
    : false;
  if (easy) return 'easy'; // meant to be easy, so judged as easy even if it turned hard
  if (efforts?.length >= 2) return 'push';
  return aim ? 'steady' : null;
}

/** "heart rate" or "power", and the band with its unit. */
function bandWords(aim) {
  return { what: aim.mode === 'hr' ? 'heart rate' : 'power', band: `${aim.low}–${aim.high} ${aim.mode === 'hr' ? 'bpm' : 'W'}` };
}

/** Whole-number shares that add up to 100 (largest remainder), so the line never reads 55% and 46%. */
function shares(parts, all) {
  const raw = Object.entries(parts).map(([k, v]) => [k, (v / all) * 100]);
  const out = Object.fromEntries(raw.map(([k, v]) => [k, Math.floor(v)]));
  let left = 100 - Object.values(out).reduce((a, b) => a + b, 0);
  for (const [k] of [...raw].sort((a, b) => (b[1] % 1) - (a[1] % 1))) if (left-- > 0) out[k] += 1;
  return out;
}

/** Easy and steady rides: the shares in, under and over the band. */
function bandLine(kind, aim) {
  const all = aim.inBandMs + aim.belowMs + aim.aboveMs;
  if (!(all > 0)) return null;
  const share = shares({ in: aim.inBandMs, under: aim.belowMs, over: aim.aboveMs }, all);
  const { what, band } = bandWords(aim);
  const most = share.in >= share.under && share.in >= share.over ? 'in' : share.over >= share.under ? 'over' : 'under';
  const order = kind === 'easy' ? ['in', 'over', 'under'] : ['in', 'under', 'over']; // on an easy ride, going over matters most
  const others = (skip) => order.filter((k) => k !== skip && share[k] >= 1).map((k) => `${k} it ${share[k]}%`);
  let headline;
  if (kind === 'easy') {
    const rest = others(most);
    headline = most === 'in'
      ? `Easy ride: ${what} in your ${band} band for ${share.in}% of the ride${rest.length ? `, ${rest.join(', ')}` : ''}.` // no "as planned": round 14, 55% in and 46% over read as a success
      : most === 'over'
        ? `Harder than an easy ride: ${what} over your ${band} band for ${share.over}% of the ride${rest.length ? `, ${rest.join(', ')}` : ''}.`
        : `Easier than your band: ${what} under your ${band} band for ${share.under}% of the ride${rest.length ? `, ${rest.join(', ')}` : ''}.`;
  } else {
    const rest = others(most);
    headline = most === 'in'
      ? `Steady ride: held your ${band} band for ${share.in}% of the ride${rest.length ? `; ${rest.join(', ')}` : ''}.`
      : `Steady ride: mostly ${most} your ${band} band, ${share[most]}% of the ride${rest.length ? `; ${rest.join(', ')}` : ''}.`;
  }
  return { headline, share: share.in };
}

/** "the last was 12% under the first, a possible sign of tiring" */
function fade(first, last) {
  const p = Math.round(((last - first) / first) * 100);
  if (p <= -3) return `the last was ${-p}% under the first, a possible sign of tiring`;
  if (p >= 3) return `the last was ${p}% over the first`;
  return null;
}

/** Up, down, or the same (within 2 points) against a past share. */
const change = (now, was) => (Math.abs(now - was) < 2 ? null : now > was ? 'more' : 'less');

/**
 * Today's best at the efforts' length against your own power curve of the
 * last 6 weeks (Eric, Dec 19: how long you can hold each power level is one
 * of the best measures; mean-maximal power, sources.js mean-max-power). The
 * length is the longest curve point that fits inside the efforts.
 * @param {{rides: {at: number, bests?: {sec: number, w: number}[]}[], today: {sec: number, w: number}[], now: number}|null} curve
 */
function curveLine(curve, effortSec, timeZone) {
  if (!curve) return '';
  const sec = [...BEST_WINDOWS].reverse().find((w) => w <= effortSec);
  const today = curve.today?.find((b) => b.sec === sec)?.w;
  if (!sec || !today) return '';
  let best = null;
  for (const r of curve.rides ?? []) {
    if (r.at > curve.now || curve.now - r.at > RECENT_DAYS * 86400000) continue;
    for (const b of r.bests ?? []) if (b.sec === sec && b.w > 0 && (!best || b.w > best.w)) best = { w: b.w, at: r.at };
  }
  if (!best) return '';
  const len = sec < 60 ? `${sec} s` : `${sec / 60} min`;
  const when = dateOf(best.at, timeZone);
  const note = Math.abs(effortSec - sec) > 30 ? ` (the closest length your curve keeps)` : '';
  if (today > best.w) return `Your best ${len}${note} today, ${today} W, beats your best ${len} in the last 6 weeks (${best.w} W, ${when}).`;
  if (today === best.w) return `Your best ${len}${note} today, ${today} W, matches your best ${len} in the last 6 weeks (${when}).`;
  return `Your best ${len}${note} today, ${today} W, is ${pct(today, best.w)}% of your best ${len} in the last 6 weeks (${when}).`;
}

/**
 * The headline, a growth line, and what to save with the ride for the next one.
 * @param {{aim?: {mode: 'hr'|'power', low: number, high: number, inBandMs: number, belowMs: number, aboveMs: number}|null, checks?: {watts: number, band: [number, number]}[], efforts?: {watts: number, sec: number}[], lastRun?: {at: number, avgDiff: number}|null, past?: {at: number, purpose?: object|null}[], maxHr: number, ftp: number, timeZone?: string, planned?: number|null}} p
 *   planned: how many intervals the workout planned, so a ride stopped early says so (F-4)
 * @returns {{kind: string, headline: string, growth: string, mode?: string, share?: number, effortW?: number, effortSec?: number}|null}
 */
export function ridePurpose({ aim = null, checks = [], efforts = [], lastRun = null, past = [], curve = null, maxHr, ftp, timeZone, planned = null }) {
  const kind = purposeKind({ aim, checks, efforts, maxHr, ftp });
  if (!kind) return null;
  const mine = (past ?? []).filter((r) => r?.purpose?.kind === kind);

  if (kind === 'easy' || kind === 'steady') {
    const line = bandLine(kind, aim);
    if (!line) return null;
    const prev = newest(mine.filter((r) => r.purpose.mode === aim.mode && Number.isFinite(r.purpose.share)));
    let growth = '';
    if (prev) {
      const c = change(line.share, prev.purpose.share);
      growth = c ? `${c === 'more' ? 'Up' : 'Down'} from ${prev.purpose.share}% in band on ${dateOf(prev.at, timeZone)}.` : `The same share in band as on ${dateOf(prev.at, timeZone)}.`;
    }
    return { kind, mode: aim.mode, share: line.share, headline: line.headline, growth };
  }

  if (kind === 'intervals') {
    const n = checks.length;
    const vs = checks.map((c) => stepVerdict('work', c.watts, c.band));
    const ok = vs.filter((v) => v === 'ok').length;
    // on target means inside the band; a near miss is named, never counted as a hit (live-12)
    const near = vs.filter((v) => NEAR[v]);
    const close = near.length ? `, ${near.length} ${new Set(near).size === 1 ? NEAR[near[0]] : 'just off'}` : '';
    const f = n >= 2 ? fade(checks[0].watts, checks[n - 1].watts) : null;
    // stopped early (F-4: "2 of 3" read as the whole workout on a 5 x 3): the planned count first, then how the done ones went
    const cut = planned > n ? `stopped after ${n} of ${planned} planned intervals; ` : '';
    const head = cut
      ? `${cut}${n === 1 ? `it was ${ok ? 'on target' : NEAR[vs[0]] ?? 'off target'}` : ok === n ? `${n === 2 ? 'both' : `all ${n}`} on target` : `${ok} of those ${n} on target${close}`}`
      : ok === n ? `All ${n} interval${n === 1 ? '' : 's'} on target` : `${ok} of ${n} intervals on target${close}`;
    // went out too hard (held-out ho-14: 238, 212, 187 W on 212–240): the fix is pacing, so say how,
    // from the band's own bottom (the plan's Coggan level 5 floor, plan.js)
    // the first in its band's top quarter or over it, the last under its band
    const top = (c) => c.band[1] - (c.band[1] - c.band[0]) / 4;
    // plain words (F-4): what to do next time, and roughly how much easier
    const pace = n >= 2 && checks[0].watts >= top(checks[0]) && checks[n - 1].watts < checks[n - 1].band[0]
      ? ` Pacing tip: start the first one a little easier, near ${checks[0].band[0]} W, so the last can hold it.` : '';
    const tail = n < 2 ? '' : f ? `; ${f}` : ', and they held steady first to last';
    // F-27, F-42: each interval under its band says whether it still counts, and that it needs no redo (missed.js)
    const misses = checks.map((c, i) => ({ n: i + 1, m: missJudge(c.watts, c.band, ftp) })).filter((x) => x.m);
    const nums = (xs) => (xs.length === 1 ? `Interval ${xs[0].n}` : `Intervals ${xs.slice(0, -1).map((x) => x.n).join(', ')} and ${xs.at(-1).n}`);
    // intervals that came out the same are said together: "Intervals 2 and 3 still count as threshold work (Z4)"
    const groups = [...new Set(misses.map((x) => x.m.words))].map((w) => misses.filter((x) => x.m.words === w));
    const missed = groups.map((g) => `${nums(g)} ${missWords(g[0].m, g.length > 1)}`);
    const redo = missed.length ? ` ${missed.join('. ')}; no need to redo ${misses.length === 1 ? 'it' : 'them'}.` : '';
    let growth = '';
    if (lastRun) {
      const d = lastRun.avgDiff;
      growth = `${d === 0 ? 'The same per interval as' : `${Math.abs(d)} W ${d > 0 ? 'more' : 'less'} per interval than`} last time (${dateOf(lastRun.at, timeZone)}).`;
    }
    return { kind, headline: `Workout: ${head.charAt(0).toLowerCase()}${head.slice(1)}${tail}.${redo}${pace}`, growth };
  }

  // push: a free ride with hard efforts
  const lens = efforts.map((e) => Math.round(e.sec / 60));
  const len = Math.min(...lens) === Math.max(...lens) ? `${lens[0]} min` : `${Math.min(...lens)} to ${Math.max(...lens)} min`;
  const f = fade(efforts[0].watts, efforts[efforts.length - 1].watts);
  const effortW = Math.round(efforts.reduce((a, e) => a + e.watts, 0) / efforts.length);
  const effortSec = Math.round(efforts.reduce((a, e) => a + e.sec, 0) / efforts.length);
  const prev = newest(mine.filter((r) => Number.isFinite(r.purpose.effortW) && Math.abs(r.purpose.effortSec - effortSec) <= effortSec * 0.25));
  let growth = curveLine(curve, effortSec, timeZone);
  if (!growth && prev) {
    const d = effortW - prev.purpose.effortW;
    growth = d === 0 ? `Your efforts averaged the same as your last pushing ride (${dateOf(prev.at, timeZone)}).` : `Your efforts averaged ${Math.abs(d)} W ${d > 0 ? 'more' : 'less'} than your last pushing ride (${dateOf(prev.at, timeZone)}).`;
  }
  return { kind, headline: `Pushing ride: ${efforts.length} hard efforts of ${len}; ${f ?? 'they held steady, first to last'}.`, growth, effortW, effortSec };
}

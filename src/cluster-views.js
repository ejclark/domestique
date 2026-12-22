/**
 * Overview, Power and Heart rate: three one-screen ride views built from the clusters (clusters.js,
 * cluster-draw.js), live in the app beside Bars (Eric, Dec 22: "a good foundation to build from ... I would like
 * to see these views kind of integrated"). Overview: the four core numbers, two with a zone strip. Power: the
 * power cluster open, heart rate folded to its raw numbers with cadence and speed. Heart rate: the reverse.
 *
 * On top of each, one step row: time left, a bar that fills to the step's end, and what comes next.
 *
 * Fed by the app's live readings once a second of ride time, so a pause stops the record; a new ride starts a
 * new record. The stretch to chase (cyan tab) is the coach's own band for the number it is coaching, so the screen,
 * the voice and the target bar never disagree. The views size themselves to the room left between the
 * view switcher and the controls below, so nothing scrolls.
 */
import { Ride, powerCluster, hrCluster, coreStrip } from './clusters.js';
import { powerClusterSvg, hrClusterSvg, overviewSvg, stepSvg } from './cluster-draw.js';
import { POWER_ZONES } from './zones.js';
import { bandOf, targetOf, stepName } from './plan.js';
import { morph } from './svg-morph.js';

/** The view ids (views.js) these draw, and their names. */
export const CLUSTER_VIEWS = { overview: 'Overview', pwr: 'Power', heart: 'Heart rate' };

/** From 106% of FTP (Z5) up, a step means a heart near its limit, so Z5 heart there is the plan, not a warning. */
const HARD_FROM = POWER_ZONES[4].lo;

/**
 * What each cluster is asked for this second: only the number the coach is coaching gets a target, the very band the
 * coach speaks and the target bar shows (so a nudge moves all three), because riders shown two aims at once couldn't
 * tell which to follow (Dec 22). A rest is a ceiling: anything under it is right.
 * @param {{band?: [number, number]|null, mode: 'power'|'hr', step?: object|null}} o
 * @returns {{power: {lo: number, hi: number}|null, hr: {lo: number, hi: number}|null, hard: boolean}}
 */
export function asksFor({ band, mode, step = null }) {
  const ok = band && Number.isFinite(band[0]) && Number.isFinite(band[1]) && band[1] > 0;
  const ask = ok ? { lo: step?.kind === 'rest' ? 0 : band[0], hi: band[1] } : null;
  const hard = Boolean(step) && step.kind === 'work' && targetOf(step, 'power')[0] >= HARD_FROM;
  return { power: mode === 'power' ? ask : null, hr: mode === 'hr' ? ask : null, hard };
}

/**
 * The step row's facts, or null on a free ride: time left, the step's name, and what comes next with its length and,
 * told how the ride is coached, its target.
 */
export function stepFacts(plan, mode = 'power', anchor = null) {
  const step = plan && !plan.done ? plan.current() : null;
  if (!step) return null;
  const next = plan.next();
  const short = (s) => (s.label ? s.label : s.kind === 'work' ? `interval ${s.rep}` : stepName(s, 0)).toLowerCase();
  const target = (n) => {
    const [lo, hi] = bandOf(n, mode, anchor);
    return `${n.kind === 'rest' ? 'under ' : `${lo}\u2013`}${hi} ${mode === 'hr' ? 'bpm' : 'W'}`;
  };
  return { leftMs: plan.left(), ms: step.ms, name: stepName(step, plan.reps()), next: next ? { name: short(next), ms: next.ms, ...(anchor ? { target: target(next) } : {}) } : null };
}

let ride = null;

/** Feed the record up to this second of ride time; a clock that went back means a new ride. */
export function feed(live, elapsedMs, anchors) {
  const sec = Math.floor((elapsedMs ?? 0) / 1000);
  if (!ride || sec < ride.sec - 2 || ride.ftp !== anchors.power || ride.maxHr !== anchors.hr) {
    ride = new Ride({ ftp: anchors.power, maxHr: anchors.hr, smoothSec: 1 });
    ride.sec = Math.max(0, sec - 1);
  }
  const reading = { watts: live.watts ?? null, hr: live.hr ?? null, rpm: live.rpm ?? null, mph: Number.isFinite(live.mph) ? live.mph : null };
  // catch up at most a few seconds (a backgrounded tab), never replay minutes
  for (let n = 0; ride.sec < sec && n < 5; n++) ride.add(reading);
  if (ride.sec < sec) ride.sec = sec;
  return ride;
}

/** Room for the views: from the section's top down to the coach's strip (ADR 0037), less the target bar and controls under it. */
function fit(el) {
  const r = el.getBoundingClientRect();
  const controls = document.querySelector('main.ride > .controls')?.getBoundingClientRect();
  const below = controls ? Math.max(0, controls.bottom - r.bottom) : 0;
  const strip = document.getElementById('talk-bar')?.getBoundingClientRect();
  const foot = strip?.height ? strip.top : innerHeight; // to the page's foot, Pause and Stop ended under the strip
  const room = Math.floor(foot - r.top - below - 8);
  if (room >= 240 && Math.abs(room - el.clientHeight) > 1) el.style.height = `${room}px`;
}

/** An open cluster with room to spare also gets its time in zones (after the ride it is on the summary anyway). */
const ZONES_FROM = 300;

/** Draw the view showing, if it is one of the three. band: what the coach asks for now, [low, high]
 * in its unit; ease: what it says instead while a heart near its limit is brought down ("ease to 150 W"). */
export function renderClusters({ live, snap, plan, mode, anchors, band = null, ease = null }) {
  const r = feed(live, snap?.elapsedMs, anchors);
  const step = plan && !plan.done ? plan.current() : null;
  r.step(step?.kind ?? null);
  if (typeof document === 'undefined') return;
  const view = document.body.dataset.lens;
  const el = document.getElementById('cluster-view');
  if (!el || !(view in CLUSTER_VIEWS) || document.body.dataset.riding !== 'true') return;
  if (!el.firstElementChild) el.innerHTML = '<div class="cv-s"></div><div class="cv-a"></div><div class="cv-b"></div>';
  fit(el);
  const ask = asksFor({ band, mode, step });
  const pw = powerCluster(r, -1, ask.power);
  const hc = hrCluster(r, -1, { band: ask.hr, hard: ask.hard });
  // brought down from near the limit, the coach names an effort, not a band: say the same words, on the coached number
  if (ease) (mode === 'hr' ? hc : pw).ask = { state: 'over', words: ease, far: true };
  const cells = coreStrip(r);
  const [s, a, b] = el.children;
  el.dataset.view = view;
  const put = (slot, html) => { if (html) morph(slot, html); else slot.replaceChildren(); };
  const facts = stepFacts(plan, mode, mode === 'hr' ? anchors.hr : anchors.power);
  put(s, facts ? stepSvg(facts) : '');
  const raw = (k) => { const c = cells.find((x) => x.key === k); return c.missing || c.text === '--' ? null : c.text; };
  // cadence and speed ride in the folded row, so the four core numbers are on every view in one row less
  const core = [['cadence', raw('rpm'), ''], ['mph', raw('mph'), '']];
  if (view === 'overview') {
    put(b, '');
    const h = Math.max(230, Math.floor(a.clientHeight * (412 / Math.max(1, a.clientWidth))) - 2);
    put(a, overviewSvg({ power: pw, hr: hc, cells, h }));
  } else if (view === 'pwr') {
    put(b, hrClusterSvg(hc, false, { extra: [['of max', hc.pctMax, '%'], ...core] }));
    put(a, powerClusterSvg(pw, true, { act: hc.ask, zones: a.clientHeight >= ZONES_FROM }));
  } else {
    put(b, powerClusterSvg(pw, false, { extra: [['of FTP', pw.pct, '%'], ...core] }));
    put(a, hrClusterSvg(hc, true, { act: pw.ask, zones: a.clientHeight >= ZONES_FROM - 30 }));
  }
}

/** A tap on the folded cluster opens it: it switches to that number's own view. */
export function setupClusterTaps(go) {
  const el = typeof document !== 'undefined' ? document.getElementById('cluster-view') : null;
  el?.addEventListener('click', (e) => {
    const f = e.target.closest('[data-fold]');
    if (f) go(f.dataset.fold === 'power' ? 'pwr' : 'heart');
  });
}

/**
 * Overview, Power, Heart rate, Dial and Riders: one-screen ride views built from the clusters (clusters.js,
 * cluster-draw.js), live in the app (Eric, Dec 22: "a good foundation to build from ... I would like
 * to see these views kind of integrated"). Overview: power with its cadence over its zones, the steps stacked, heart rate, and speed when it is worth a look. Power: the
 * power cluster open, heart rate folded to its raw numbers with cadence and speed. Heart rate: the reverse.
 * Dial: the coached number alone on the Power view's gauge, with a big clock and the next step (dial-draw.js).
 * Riders: everyone on the group ride, one row each (riders-draw.js).
 *
 * On top of each, one step row: time left, a bar that fills to the step's end, and what comes next. Dial and Overview, with
 * room for it, have their own: Dial a clock on top and a card for the next step at the foot, Overview the
 * stack (step-stack.js): this step with its time left, and the next ones under it.
 *
 * Fed by the app's live readings once a second of ride time; a pause holds the averages, zones and bests (clusters.js
 * add), and a new ride starts a new record. The stretch to chase (cyan tab) is the coach's own band for the number it is coaching, so the screen,
 * the voice and the target bar never disagree. The views size themselves to the room left between the
 * view switcher and the controls below, so nothing scrolls.
 */
import { Ride, powerCluster, hrCluster, coreStrip } from './clusters.js';
import { powerClusterSvg, hrClusterSvg, overviewSvg, stepSvg } from './cluster-draw.js';
import { overviewStepsSvg, STEPS_MIN, STEPS_MIN_HELD } from './overview-steps.js';
import { stackModel, standIn } from './step-stack.js';
import { dialClusterSvg, DIAL_FULL } from './dial-draw.js';
import { ridersSvg } from './riders-draw.js';
import { POWER_ZONES } from './zones.js';
import { bandOf, targetOf, stepName } from './plan.js';
import { morph } from './svg-morph.js';

/** The view ids (views.js) these draw, and their names. */
export const CLUSTER_VIEWS = { overview: 'Overview', pwr: 'Power', heart: 'Heart rate', dial: 'Dial', riders: 'Riders' };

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
 * told how the ride is coached, its target: the band the coach asks for now, which the rider may have moved (±), or what to ride by
 * while the coached sensor is lost.
 * @param {object|null} plan @param {'power'|'hr'} [mode] @param {number|null} [anchor] @param {{band?: [number, number]|null, fallback?: object|null}} [now]
 */
export function stepFacts(plan, mode = 'power', anchor = null, { band = null, fallback = null } = {}) {
  const step = plan && !plan.done ? plan.current() : null;
  if (!step) return null;
  const next = plan.next();
  const short = (s) => (s.label ? s.label : s.kind === 'work' ? `interval ${s.rep}` : stepName(s, 0)).toLowerCase();
  const target = (n, asked = null) => {
    const [lo, hi] = asked ?? bandOf(n, mode, anchor);
    return `${n.kind === 'rest' ? 'under ' : `${lo}\u2013`}${hi} ${mode === 'hr' ? 'bpm' : 'W'}`;
  };
  return { leftMs: plan.left(), ms: step.ms, name: stepName(step, plan.reps()), ...(anchor ? { target: standIn(fallback) ?? target(step, band) } : {}), next: next ? { name: short(next), kind: next.kind, ms: next.ms, ...(anchor ? { target: target(next) } : {}) } : null };
}

/** A harder step starts within this: the coach has said so (workout.js heads-up), and a good rider is already on the way up. */
const WIND_UP_MS = 10000;

/**
 * Is the rider rightly winding up for the next step? The screen said "Ease -52 W" in amber the second before "Go" (critics, ADR 0094).
 * @param {object|null} plan @param {'power'|'hr'} mode @param {number} anchor
 */
export function windingUp(plan, mode, anchor) {
  const next = plan && !plan.done && plan.left() <= WIND_UP_MS ? plan.next() : null;
  return Boolean(next) && bandOf(next, mode, anchor)[0] > bandOf(plan.current(), mode, anchor)[1];
}

let ride = null;

/** Held seconds the ride got back when a pause ended by itself (auto-resume.js). @param {object[]} samples */
export const giveBackClusters = (samples) => samples.forEach((s) => ride?.count(s));

/** Feed the record up to this second of ride time; a clock that went back means a new ride. held: the rider paused. */
export function feed(live, elapsedMs, anchors, held = false) {
  const sec = Math.floor((elapsedMs ?? 0) / 1000);
  if (!ride || sec < ride.sec - 2 || ride.ftp !== anchors.power || ride.maxHr !== anchors.hr) {
    ride = new Ride({ ftp: anchors.power, maxHr: anchors.hr, smoothSec: 1 });
    ride.sec = Math.max(0, sec - 1);
  }
  const reading = { watts: live.watts ?? null, hr: live.hr ?? null, rpm: live.rpm ?? null, mph: Number.isFinite(live.mph) ? live.mph : null };
  // catch up at most a few seconds (a backgrounded tab), never replay minutes
  for (let n = 0; ride.sec < sec && n < 5; n++) ride.add(reading, held);
  if (ride.sec < sec) ride.sec = sec;
  return ride;
}

/**
 * The two numbers' clusters this second, with what each is asked for: every view with a gauge or a strip draws these, so
 * they can't disagree. ease: brought down from near the limit, the coach names an effort, not a band; the coached number says the same words.
 * rising: seconds before a harder step (windingUp), so more than this step asks is right.
 * held: paused, so the stretch to aim for stays and nothing is asked: no "on target", push or ease.
 * @param {Ride} r @param {{band?: [number, number]|null, ease?: string|null, mode: 'power'|'hr', step?: object|null, held?: boolean, rising?: boolean}} o
 */
export function numbersOf(r, { band = null, ease = null, mode, step = null, held = false, rising = false }) {
  const ask = asksFor({ band, mode, step });
  const power = powerCluster(r, -1, ask.power);
  const hr = hrCluster(r, -1, { band: ask.hr, hard: ask.hard });
  if (held) for (const m of [power, hr]) Object.assign(m, { ask: null, held });
  else if (ease) (mode === 'hr' ? hr : power).ask = { state: 'over', words: ease, far: true };
  else if (rising) for (const m of [power, hr]) if (m.ask?.state === 'over') m.ask = { state: 'on', words: 'build up', far: false };
  return { power, hr };
}

/**
 * The strips a view with its own picture (Loop) sets inside it: the coached number first, then the other one once its
 * sensor has read this ride. A sensor that went quiet keeps its place and says so, so nothing jumps mid-effort.
 * @param {object} o as renderClusters
 */
export function stripsNow({ live, snap, plan, mode, anchors, band, ease, held = false, lost = [] }) {
  const r = feed(live, snap?.elapsedMs, anchors, held);
  const numbers = numbersOf(r, { band, ease, mode, step: plan && !plan.done ? plan.current() : null, held, rising: windingUp(plan, mode, mode === 'hr' ? anchors.hr : anchors.power) });
  const had = { power: r.powered, hr: r.seen.hr !== null };
  const other = mode === 'hr' ? 'power' : 'hr';
  return [mode, ...(had[other] ? [other] : [])].map((k) => ({ m: numbers[k], unit: k === 'hr' ? 'bpm' : 'W', missing: lost.includes(k) ? LOST_SAID[k] : '', held }));
}

/** A ride that goes on in a page just opened: its record starts with the seconds already ridden. @param {object[]} samples one a second */
export function catchUpClusters(samples, anchors) {
  ride = new Ride({ ftp: anchors.power, maxHr: anchors.hr, smoothSec: 1 });
  for (const s of samples) ride.add(s, Boolean(s.held));
}

/** An open cluster with room to spare also gets its time in zones (after the ride it is on the summary anyway). */
const ZONES_FROM = 300;

/**
 * What fills the view's main slot, in the drawings' own units: 412 wide, as tall as the slot is at that width; a slot wider
 * than a phone (a laptop) counts by its height, and the drawing centres itself in it.
 */
const unitsHigh = (w, h) => Math.floor(h * (412 / Math.max(1, Math.min(w, 480)))) - 2;
/** Overview's height, measured as the choice between its two drawings is: a sum of its own gave a laptop 230 units for a drawing of 400, parts on top of each other. */
export const overviewHigh = (w, h) => Math.max(230, unitsHigh(w, h));
/** Overview has the room to draw the steps itself; paused, it asks for less. */
export const overviewRoomy = (w, h, held) => unitsHigh(w, h) >= (held ? STEPS_MIN_HELD : STEPS_MIN);

/** What the Paused sign has taken from the slot, in px: none while the ride goes on. The air over it counts too, unless a strip or a quick choice stands above: that one had the same air over the bar (paused.css). */
const signHigh = () => {
  const s = document.querySelector('.paused-sign');
  if (!s?.offsetHeight) return 0;
  return s.offsetHeight + (s.matches(':is(.talk-bar:not([data-strip="quiet"]), .pivot:not([hidden])) ~ .paused-sign') ? 0 : parseFloat(getComputedStyle(s).marginTop) || 0);
};

/** What was drawn last, so that a slot that changes size is drawn again at once: the coach's strip came up, or went (talk-ui.js). */
let latest = null;
let sizes = null;
const redrawn = (el) => {
  if (sizes || typeof ResizeObserver === 'undefined') return;
  let h = el.clientHeight;
  sizes = new ResizeObserver(() => {
    if (Math.abs(el.clientHeight - h) < 2 || !el.clientHeight) return;
    h = el.clientHeight;
    renderClusters(latest);
  });
  sizes.observe(el);
};

/** What a number says when its sensor read this ride and fell silent. */
const LOST_SAID = { hr: 'strap lost', power: 'pedals lost', rpm: 'pedals lost' };
const LOST_BY = { hr: 'hr', power: 'power', rpm: 'power' };

/**
 * Overview draws the place of two buttons: the coach's, in the step it is about, and the ±, beside the number it changes (there the
 * drawing is the button; the real one stands on it unseen, and shows while paused, when the drawing goes grey: paused.css). Elsewhere
 * both have places of their own (effort-pop.css).
 */
function placeButtons(el) {
  for (const [id, mark] of [['coach-me', '.ss-coach'], ['effort-tap', '.ov-pm']]) {
    const btn = document.getElementById(id);
    const drawn = el.querySelector(mark);
    const at = drawn?.getBoundingClientRect();
    if (!btn?.style?.setProperty) continue;
    btn.dataset.placed = String(Boolean(at));
    if (!at) continue;
    // measured inside the drawing and at its full size, because a view grows and rises into place as it opens
    const from = el.getBoundingClientRect();
    const by = el.offsetWidth / from.width || 1;
    btn.style.setProperty('--x', `${Math.round((at.left + at.width / 2 - from.left) * by + el.offsetLeft)}px`);
    btn.style.setProperty('--k', String(Math.round((drawn.getScreenCTM()?.a ?? 1) * by * 100) / 100)); // how large the drawing is: a laptop's is larger than a phone's
    btn.style.setProperty('--y', `${Math.round((at.top + at.height / 2 - from.top) * by + el.offsetTop)}px`);
  }
}

/** Draw the view showing, if it is one of these. riders: the group ride's rows (lab.js), you first. band: what the coach asks for now, [low, high]
 * in its unit; ease: what it says instead while a heart near its limit is brought down ("ease to 150 W"). */
export function renderClusters(o) {
  const { live, snap, plan, mode, anchors, band = null, ease = null, riders = [], held = false, fast = null, lost = [], fallback = null } = o;
  latest = o;
  const r = feed(live, snap?.elapsedMs, anchors, held);
  const step = plan && !plan.done ? plan.current() : null;
  r.step(step?.kind ?? null);
  if (typeof document === 'undefined') return;
  const view = document.body.dataset.lens;
  const el = document.getElementById('cluster-view');
  if (!el || document.body.dataset.riding !== 'true') return;
  // on a view that isn't one of these, leave no drawing behind: Overview's own ± stands in for the button that the others need
  if (!(view in CLUSTER_VIEWS)) return void (el.firstElementChild && el.replaceChildren());
  if (!el.firstElementChild) el.innerHTML = '<div class="cv-s"></div><div class="cv-a"></div><div class="cv-b"></div>';
  const { power: pw, hr: hc } = numbersOf(r, { band, ease, mode, step, held, rising: windingUp(plan, mode, mode === 'hr' ? anchors.hr : anchors.power) });
  const cells = coreStrip(r).map((c) => (lost.includes(LOST_BY[c.key]) ? { ...c, lost: true, missing: LOST_SAID[c.key] } : held ? { ...c, missing: null } : c)); // still legs are not a missing sensor
  const [s, a, b] = el.children;
  el.dataset.view = view;
  const put = (slot, html) => { if (html) morph(slot, html); else slot.replaceChildren(); };
  const facts = stepFacts(plan, mode, mode === 'hr' ? anchors.hr : anchors.power, { band, fallback });
  // Dial and Overview draw the step themselves when the screen has room; short on room, the step row does
  const roomy = view === 'overview' ? overviewRoomy(el.clientWidth, el.clientHeight, held) : view === 'dial' && unitsHigh(el.clientWidth, el.clientHeight) >= DIAL_FULL;
  put(s, facts && !roomy ? stepSvg(facts) : '');
  const raw = (k) => { const c = cells.find((x) => x.key === k); return c.missing || c.text === '--' ? null : c.text; };
  // cadence and speed ride in the folded row, so the four core numbers are on every view in one row less
  const core = [['cadence', raw('rpm'), ''], ['mph', raw('mph'), '']];
  if (view === 'dial') {
    put(b, '');
    const other = mode === 'hr' ? `${pw.value ?? '--'} W` : `${hc.value ?? '--'} bpm`;
    put(a, dialClusterSvg(mode === 'hr' ? hc : pw, { facts: roomy ? facts : null, other: { text: other, rpm: `${raw('rpm') ?? '--'} rpm` }, h: unitsHigh(a.clientWidth, a.clientHeight), rideBy: standIn(fallback) }));
  } else if (view === 'riders') {
    put(b, '');
    // your row uses the same smoothed watts as every other view, so its number and zone never differ from theirs
    const list = riders.map((x) => (x.you ? { ...x, zone: pw.zone, zoneFrac: pw.zoneFrac, pct: pw.pct === null ? '--' : `${pw.pct}%`, watts: pw.value ? `${pw.value} W` : '' } : x));
    const ask = (mode === 'hr' ? hc : pw).ask;
    put(a, ridersSvg(list, { h: unitsHigh(a.clientWidth, a.clientHeight), act: ask && { ...ask, tab: mode === 'hr' ? null : pw.tab } }));
  } else if (view === 'overview') {
    put(b, '');
    const h = overviewHigh(a.clientWidth, a.clientHeight);
    const [lead, other] = mode === 'hr' ? [hc, pw] : [pw, hc];
    const steps = roomy ? stackModel({ plan, mode, anchor: mode === 'hr' ? anchors.hr : anchors.power, band, fallback }) : null;
    // speed waits for its moment; cadence, and on a strap-only ride power, take room only once a sensor has given them
    const mine = cells.filter((c) => c.key !== 'mph' && (c.key !== 'rpm' || r.turned) && (c.key !== 'power' || mode === 'power' || r.powered));
    put(a, steps ? overviewStepsSvg({ steps, lead, other, cells: mine, h, riding: overviewHigh(a.clientWidth, a.clientHeight + (held ? signHigh() : 0)), held, fast }) : overviewSvg({ power: pw, hr: hc, cells: mine.some((c) => c.key === 'power') ? mine : [cells[0], ...mine], h, fast, lead: mode }));
  } else if (view === 'pwr') {
    put(b, hrClusterSvg(hc, false, { extra: [['of max', hc.pctMax, '%'], ...core] }));
    put(a, powerClusterSvg(pw, true, { act: hc.ask, zones: a.clientHeight >= ZONES_FROM }));
  } else {
    put(b, powerClusterSvg(pw, false, { extra: [['of FTP', pw.pct, '%'], ...core] }));
    put(a, hrClusterSvg(hc, true, { act: pw.ask, zones: a.clientHeight >= ZONES_FROM - 30 }));
  }
  placeButtons(el);
  redrawn(el);
}

/** A tap on the folded cluster opens it: it switches to that number's own view. */
export function setupClusterTaps(go) {
  const el = typeof document !== 'undefined' ? document.getElementById('cluster-view') : null;
  el?.addEventListener('click', (e) => {
    const f = e.target.closest('[data-fold]');
    if (f) go(f.dataset.fold === 'power' ? 'pwr' : 'heart');
  });
}

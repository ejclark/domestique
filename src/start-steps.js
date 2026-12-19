/**
 * The start screen as three steps, one job each:
 *
 *   1 Sensors   pair the strap and pedals (preflight.js paints the rows);
 *               once both read live, it moves on by itself
 *   2 Workout   pick from ready-made workouts, each card drawn as its shape
 *   3 Ride      what you're about to ride, and the one button to start it
 *
 * Simulate is a mode for the whole app, not a button bolted on: switch it
 * on and the sensors are played for you, so any workout and any setting
 * can be watched as it would ride, and nothing is saved. In simulate the
 * ride button watches the picked workout instead of riding it.
 *
 * Runs before app.js (module scripts run in page order), so the workout
 * cards exist when the workout picker wires every [data-plan] button.
 * profileBars, stepOf, goLine and wordsKey are pure and tested; the rest
 * wires the page.
 */

import { PLANS, TARGETS, planSec, quickSteps } from './plan.js';
import { hrPlanNote } from './instructions.js';
import { plannedLoad, ENGINE } from './zone-style.js';
import { POWER_ZONES } from './zones.js';
import { ownNumbers } from './preflight.js';
import { stepColor } from './strip.js';

const NS = 'http://www.w3.org/2000/svg';
const PLAN_KEY = 'ride-coach:plan';
const $ = (id) => document.getElementById(id);

/**
 * A workout as bars for its card: one per step, as wide as its time and as
 * tall as its power target. Steady, which has no steps, is one open bar.
 * @param {{kind: string, sec: number, target?: number[]}[]} steps
 * @param {number} [w] width to fill
 * @param {number} [h] tallest bar
 * @returns {{x: number, w: number, h: number, kind: string}[]}
 */
export function profileBars(steps, w = 100, h = 24) {
  if (!steps.length) return [{ x: 0, w, h: h * (0.7 / 1.2), kind: 'steady' }];
  const total = planSec(steps);
  let x = 0;
  return steps.map((s) => {
    const [lo, hi] = s.target ?? TARGETS[s.kind].power;
    const bar = { x, w: (s.sec / total) * w, h: Math.min(1, (lo + hi) / 2 / 1.2) * h, kind: s.kind };
    x += bar.w;
    return bar;
  });
}

/**
 * Which step to show.
 * @param {string|null} asked the step the rider tapped, if any
 * @param {boolean} ready every required sensor is live
 * @param {boolean} sim simulate is on (sensors are played, so step 1 is done)
 * @returns {'1'|'2'|'3'}
 */
export function stepOf(asked, ready, sim) {
  if (asked === '1' || asked === '2' || asked === '3') return asked;
  return ready || sim ? '2' : '1';
}

/**
 * A card's length line, "47 min · load 48", or "Any length" for Steady: the
 * stress the ride plans, so a rider can compare workouts by load (Eric, Dec 19;
 * blind task start-05). No load words: their cut points had no source
 * (coaching-research.md).
 * @param {{kind: string, sec: number, target?: number[]}[]} steps
 */
export const cardLen = (steps) => {
  if (!steps.length) return 'Any length';
  const load = plannedLoad(steps, TARGETS);
  return `${Math.round(planSec(steps) / 60)} min \u00b7 load ${load}`;
};

function drawProfile(steps) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 24');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('class', 'wk-shape');
  svg.setAttribute('aria-hidden', 'true');
  // Each bar in its power zone's color, as the workout strip shows it mid-ride
  profileBars(steps).forEach((b, i) => {
    const p = document.createElementNS(NS, 'polygon');
    const k = Math.min(2.4, b.w / 3); // the Echelon slant, never wider than a third of the bar
    const top = 24 - b.h;
    p.setAttribute('points', `${(b.x + k).toFixed(2)},${top.toFixed(2)} ${(b.x + b.w - 0.6).toFixed(2)},${top.toFixed(2)} ${(b.x + b.w - 0.6 - k).toFixed(2)},24 ${b.x.toFixed(2)},24`);
    p.setAttribute('class', `wk-bar wk-${b.kind}`);
    if (steps[i]) p.style.fill = stepColor(steps[i]);
    svg.appendChild(p);
  });
  return svg;
}

/** The workout cards, one button per plan, into #wk-cards. */
function renderCards() {
  const box = $('wk-cards');
  if (!box) return;
  for (const [key, plan] of Object.entries(PLANS)) {
    const b = document.createElement('button');
    b.className = 'wk-card';
    b.dataset.plan = key;
    b.innerHTML = `<span class="wk-name"></span><span class="wk-len"></span><span class="wk-blurb"></span>`;
    b.querySelector('.wk-name').textContent = plan.name;
    b.querySelector('.wk-len').textContent = cardLen(plan.steps);
    b.querySelector('.wk-blurb').textContent = plan.blurb;
    b.appendChild(drawProfile(plan.steps));
    box.appendChild(b);
  }
}

/**
 * Step 3's line: what is about to be ridden, coached by which number, and
 * whether that number is the rider's own or our starting guess. It names
 * the number the coach really uses (heart rate or power), not always FTP.
 * @param {{plan: {name: string, steps: object[]}, mode: 'hr'|'power', ftp: number|string,
 *   maxHr: number|string, own: {power: boolean, hr: boolean}, sim?: boolean,
 *   band?: {low: number|string, high: number|string}}} o
 *   band: the coach's band, said for Steady only (a workout sets its own per step)
 * @returns {string}
 */
export function goLine({ plan, mode, ftp, maxHr, own, sim = false, band = null }) {
  const guess = own[mode] ? '' : ' (a starting guess)';
  const by = mode === 'hr' ? `coached by heart rate, max ${maxHr} bpm${guess}` : `coached by power, FTP ${ftp} W${guess}`;
  // by heart rate, a plan of short intervals says it goes by feel (H3; instructions.js hrPlanNote)
  const hrNote = mode === 'hr' && hrPlanNote(plan) ? ` · ${hrPlanNote(plan)}` : '';
  // Simulate plays a cut-down version (plan.js quickSteps), so say so:
  // "5 × 3 min VO2" followed by three 35 s intervals read as a bug.
  if (sim && plan.steps.length) {
    const quick = quickSteps(plan.steps);
    const reps = quick.filter((s) => s.kind === 'work').length;
    return `${plan.name}, played fast: ${reps} short intervals in about ${Math.round(planSec(quick) / 60) || 1} min · ${by}${hrNote}`;
  }
  // Steady's blurb says "an effort you set": say which, and where to change it
  // (the effort bar's −1% and +1%), so the rider isn't left guessing
  const holds = !plan.steps.length && Number(band?.low) > 0 && Number(band?.high) > 0
    ? `. Holds ${mode === 'hr' ? 'heart rate' : 'power'} ${band.low} to ${band.high} ${mode === 'hr' ? 'bpm' : 'W'}: set it in Settings, Band, before you start; \u22121% and +1% change it as you ride`
    : '';
  return `${plan.name} · ${cardLen(plan.steps)} · ${by}${holds}${hrNote}`;
}

/** "76 to 90%" for a power zone (its top edge belongs to the next zone). */
const pctOf = (z) => `${Math.round(z.lo * 100)} to ${Math.round(z.hi * 100) - 1}%`;

/**
 * The words on the workout cards, in plain language, folded under them so it
 * costs a rider who knows them nothing. Same wording as the after-ride key
 * (summary.js) for FTP and load; the zone ranges come from zones.js and the
 * feel words from zone-style.js ENGINE, so they can't drift from the ride.
 * Sources: power-levels (Coggan), training-load (an hour at FTP is 100).
 * @returns {string} html
 */
export function wordsKey() {
  const [, , z3, z4, z5] = POWER_ZONES;
  return '<details class="wk-key"><summary>What FTP, load and the zones mean</summary>'
    + '<p><b>FTP:</b> the power you can hold for about an hour. Each workout\'s targets are a share of it.</p>'
    + '<p><b>Load:</b> how much a ride asks of you. An hour at FTP scores 100.</p>'
    + `<p><b>Z3 tempo</b> (${pctOf(z3)} of FTP): ${ENGINE[2]}. <b>Sweet spot</b> (88 to 94%): just under FTP, between Z3 and Z4. `
    + `<b>Z4 threshold</b> (${pctOf(z4)}): about your hour effort, ${ENGINE[3]}. `
    + `<b>Z5 VO2 max</b> (${pctOf(z5)}): ${ENGINE[4]}, in efforts of 3 to 8 minutes; VO2 max is the most oxygen your body can use.</p></details>`;
}

/** Step 3's line, from the page. */
function summary() {
  const plan = PLANS[localStorage.getItem(PLAN_KEY)] ?? PLANS.steady;
  return goLine({
    plan,
    mode: $('coach-mode')?.value === 'power' ? 'power' : 'hr',
    ftp: $('ftp')?.value,
    maxHr: $('max-hr')?.value,
    own: ownNumbers(localStorage),
    sim: document.body.dataset.sim === 'true',
    band: { low: $('band-low')?.value, high: $('band-high')?.value },
  });
}

/** "Set my numbers": open Settings at FTP, so "change in Settings" is one tap. */
function openNumbers() {
  const box = $('ftp');
  const settings = box?.closest?.('details');
  if (settings) settings.open = true;
  box?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  box?.focus?.({ preventScroll: true });
}

function setupSteps() {
  renderCards();
  const key = $('wk-key');
  if (key) key.innerHTML = wordsKey();
  $('pf-numbers')?.addEventListener('click', openNumbers);
  const body = document.body;
  let asked = null;
  const show = () => {
    body.dataset.step = stepOf(asked, body.dataset.ready === 'true', body.dataset.sim === 'true');
    const line = $('go-summary');
    if (line) line.textContent = summary();
    document.querySelectorAll('[data-go-step]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.goStep === body.dataset.step)));
  };
  const go = (step) => {
    asked = step;
    show();
    $('steps')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  };
  document.querySelectorAll('[data-go-step]').forEach((b) => b.addEventListener('click', () => go(b.dataset.goStep)));
  // Picking a workout is the step's whole job, so it moves on to Ride
  $('wk-cards')?.addEventListener('click', (e) => e?.target?.closest?.('.wk-card') && setTimeout(() => go('3'), 220));

  const sim = $('sim');
  sim?.addEventListener('click', () => {
    const on = body.dataset.sim !== 'true';
    body.dataset.sim = String(on);
    sim.setAttribute('aria-pressed', String(on));
    if (on && asked === '1') asked = null;
    show();
  });
  // Watching a workout plays it through the demo sensors (app.js)
  $('sim-go')?.addEventListener('click', () => $('demo')?.click());

  // Both sensors live: the first step is done, so move on (once per pairing)
  new MutationObserver(() => {
    if (body.dataset.ready === 'true' && asked === '1') asked = null;
    show();
  }).observe(body, { attributes: true, attributeFilter: ['data-ready', 'data-riding'] });
  show();
}

if (globalThis.document?.getElementById('steps')) setupSteps();

/**
 * The start screen: one first question, then the setup on one screen.
 *
 *   choose  a first visit: "What would you like to do?" with two answers,
 *           Set up my bike or Show me a ride (try it now, no bike). The
 *           sensor rows, workout cards and Start wait behind the first.
 *   setup   after "Set up my bike" (or Simulate): sensors, then workouts,
 *           then Start, top to bottom, the order a first ride takes.
 *   ride    a returning rider (a strap or pedals paired on this phone):
 *           the same path, with nothing to explain.
 * F-23 (round 6, sev 3): the old screen stacked both practice paths, a
 * stepper, preflight, five cards, a glossary and a guess paragraph; riders
 * asked for one clear first question. ADR 0012 records the choice.
 *
 * Since ADR 0055 both kinds of return read the same, top to bottom:
 * preflight, workout, go. Practice rides live on the Demo page
 * (start-pages.ts), where body[data-sim] says the sensors are played for you.
 *
 * Runs before app.ts (module scripts run in page order), so the workout
 * cards exist when the workout picker wires every [data-plan] button.
 * profileBars, entryOf, cardLen, cardFeel, cardMeasure, demoLine, targetLine and wordsKey are pure and
 * tested; the rest wires the page.
 */

import { startLevel } from './carry.ts';
import { panel } from './kit/open/open.ts';
import { PLANS, TARGETS, planSec, quickSteps, bandOf, stepZone, topZone } from './plan.ts';
import { hrPlanNote, unitOf } from './instructions.ts';
import { goPage } from './start-pages.ts';
import { plannedLoad, ENGINE } from './zone-style.ts';
import { POWER_ZONES, POWER_RPE } from './zones.ts';
import { ownNumbers } from './preflight.ts';
import { stepColor } from './strip.ts';
import { isEased, loadComeback } from './comeback.ts';
import { phone } from './saved.ts';
import { ridePick, otherRide, takePick, holdPick, newPick, takeNew } from './ride-pick.ts';
import { action } from './kit/press/button.ts';
import { K } from './saved-keys.ts';

const NS = 'http://www.w3.org/2000/svg';
/** The answer a rider gave to the first question, kept so it's asked once. */
export const ENTRY_KEY = K.entry;
const DEVICE_KEYS = ['hr', 'power', 'speed'].map((k) => K.device + k); // sensor-ui.ts deviceKey
const $ = (id) => document.getElementById(id);

/**
 * A workout as bars for its card: one per step, as wide as its time and as
 * tall as its power target. Steady, which has no steps, is one open bar.
 * @param w width to fill
 * @param h tallest bar
 * */
export function profileBars(steps: {kind: string, sec: number, target?: number[]}[], w: number = 100, h: number = 24): {x: number, w: number, h: number, kind: string}[] {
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
 * Which start screen to show.
 * @param o
 *   choice: the stored answer to the first question ('setup' once Set up my
 *   bike or Simulate was tapped); known: a strap or pedals were paired on
 *   this phone before; own: the rider set FTP or max heart rate themselves
 * */
export function entryOf({ choice, known, own }: {choice: string|null, known: boolean, own: boolean}): 'choose'|'setup'|'ride' {
  if (known) return 'ride';
  return choice === 'setup' || own ? 'setup' : 'choose';
}

/**
 * A card's length line, "47 min · load 48", or "Any length" for Steady: the
 * stress the ride plans, so a rider can compare workouts by load (Eric, Dec 19;
 * blind task start-05). No load words: their cut points had no source
 * (coaching-research.md).
 * */
export const cardLen = (steps: {kind: string, sec: number, target?: number[]}[]) => {
  if (!steps.length) return 'Any length';
  const load = plannedLoad(steps, TARGETS);
  return `${Math.round(planSec(steps) / 60)} min \u00b7 load ${load}`;
};

/**
 * How hard Coggan's levels feel, as words: his effort scale per level
 * (zones.ts POWER_RPE, sources.ts 'power-levels') read on the Borg CR10
 * scale's own anchors (3 moderate, 5 hard, 7 very hard). Load alone ranks
 * 3 × 8 above 5 × 3 VO2 (55 vs 48), so a rider asking "which is hardest"
 * needs the feel too (F-33, task start-05).
 */
const FEEL = ['easy', 'easy', 'moderate', 'hard', 'very hard', 'very hard', 'all out'];

/**
 * A card's difficulty word: how the hardest step feels (its power zone).
 * */
export function cardFeel(plan: {steps: {kind: string, target?: number[]}[]}): string {
  if (!plan.steps.length) return 'one steady effort';
  const top = topZone(plan.steps);
  return FEEL[top] ?? FEEL[FEEL.length - 1];
}
/** Zone index of Z5 (VO2 max), from which a card counts its minutes. */
const Z5 = 4;

/**
 * The same short measures on every card, so riders compare like with like
 * (P-345: two cards said only "very hard" while load ranked a third higher):
 * the top zone with its feel word, and from Z5 up the minutes spent there.
 * Length and load are on the card's other line (cardLen). "top Z5, very hard
 * · 15 min at Z5+"; Steady keeps "one steady effort".
 * */
export function cardMeasure(plan: {steps: {kind: string, sec: number, target?: number[]}[]}): string {
  if (!plan.steps.length) return cardFeel(plan);
  const top = topZone(plan.steps);
  const head = `top Z${top + 1}, ${cardFeel(plan)}`;
  if (top < Z5) return head;
  const sec = plan.steps.filter((s) => stepZone(s) >= Z5).reduce((n, s) => n + s.sec, 0);
  return `${head} \u00b7 ${Math.max(1, Math.round(sec / 60))} min at Z5+`;
}

/** Checked against POWER_RPE's length, so a new level can't go unworded. */
export const FEEL_LEVELS = FEEL.length === POWER_RPE.length;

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
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<span class="wk-name"></span><span class="wk-len"></span><span class="wk-feel"></span><span class="wk-pick">\u2713 Picked</span><span class="wk-blurb"></span>`;
    b.querySelector('.wk-name').textContent = plan.name;
    b.querySelector('.wk-len').textContent = cardLen(plan.steps);
    b.querySelector('.wk-feel').textContent = cardMeasure(plan);
    b.querySelector('.wk-blurb').textContent = plan.blurb;
    b.appendChild(drawProfile(plan.steps));
    box.appendChild(b);
  }
}

/**
 * The Demo page's line over "Watch it ride": what will play. A workout plays a cut-down version (plan.ts quickSteps),
 * so it says so: "5 × 3 min VO2" followed by three 35 s intervals read as a bug.
 * */
export function demoLine({ plan }: {plan: {name: string, steps: Loose[]}}): string {
  if (!plan.steps.length) return `${plan.name}: a made-up ride with no plan. Hold Stop when you've seen enough.`;
  const quick = quickSteps(plan.steps);
  const reps = quick.filter((s) => s.kind === 'work').length;
  const mins = Math.round(planSec(quick) / 60) || 1;
  return `${plan.name}, played fast: ${reps} short interval${reps === 1 ? '' : 's'} in about ${mins} min.`;
}

/**
 * The one line under the picked workout: what it will ask for, and what that number rests on (Eric, Dec 22: the
 * targets are "relevant to my workout", a paragraph above the cards read as "another notification"). A tap opens
 * what the second half names: the power curve and FTP, the rider's numbers, or the band a steady ride holds.
 * @param o
 *   eased: the FTP before it was eased for a comeback (comeback.ts), or 0
 *   level: where the rider chose to start it (carry.ts), 1 as written
 * */
export function targetLine({ plan, mode, ftp, maxHr, own, lthr = null, band = null, eased = 0, level = 1 }: {plan: {steps: Loose[]}, mode: 'hr'|'power', ftp: number, maxHr: number, own: {power: boolean, hr: boolean},   lthr?: number|null, band?: {low: number|string, high: number|string}|null, eased?: number, level?: number}): {main: string, from: string, page: 'curve'|'prefs', at: string} {
  const unit = unitOf(mode);
  const power = mode === 'power';
  if (!plan.steps.length) return { main: `Hold ${band?.low}\u2013${band?.high} ${unit}`, from: 'Tap to change what you hold', page: 'prefs', at: 'band-low' };
  const work = plan.steps.filter((s) => s.kind === 'work');
  const [lo, hi] = bandOf(level === 1 ? work[0] : { ...work[0], lift: level }, mode, power ? ftp : maxHr);
  const main = !power && hrPlanNote(plan) ? `Go by feel, up to ${hi} ${unit}` : `${work.length > 1 ? 'Efforts at' : 'Hold'} ${lo}\u2013${hi} ${unit}`;
  if (power) return { main, from: eased ? `Eased after your break: FTP ${ftp} W, was ${eased}` : own.power ? `From your FTP, ${ftp} W` : `From a guess: FTP ${ftp} W`, page: 'curve', at: 'rests' };
  const from = lthr ? `From your threshold heart rate, ${lthr}` : own.hr ? `From your max heart rate, ${maxHr}` : `From a guess: max heart rate ${maxHr}`;
  return { main, from, page: 'prefs', at: lthr ? 'lthr' : 'max-hr' };
}

/** "76 to 90%" for a power zone (its top edge belongs to the next zone). */
const pctOf = (z) => `${Math.round(z.lo * 100)} to ${Math.round(z.hi * 100) - 1}%`;

/**
 * The words on the workout cards, in plain language, folded under them so it
 * costs a rider who knows them nothing. Same wording as the after-ride key
 * (summary.ts) for FTP and load; the zone ranges come from zones.ts and the
 * feel words from zone-style.ts ENGINE, so they can't drift from the ride.
 * Sources: power-levels (Coggan), training-load (an hour at FTP is 100).
 * @returns html
 */
export function wordsKey(): string {
  const [z1, z2, z3, z4, z5, z6] = POWER_ZONES;
  return '<details class="wk-key"><summary>What FTP, load and the zones mean</summary>'
    + '<p><b>FTP:</b> the power you can hold for about an hour. Each workout\'s targets are a share of it.</p>'
    + '<p><b>Load:</b> how much a ride asks of you. An hour at FTP scores 100.</p>'
    + `<p><b>Z1 recovery</b> (under ${Math.round(z1.hi * 100)}% of FTP): ${ENGINE[0]}. <b>Z2 endurance</b> (${pctOf(z2)}): ${ENGINE[1]}. `
    + `<b>Z3 tempo</b> (${pctOf(z3)}): ${ENGINE[2]}. <b>Sweet spot</b> (88 to 94%): just under FTP, between Z3 and Z4. `
    + `<b>Z4 threshold</b> (${pctOf(z4)}): about your hour effort, ${ENGINE[3]}. `
    + `<b>Z5 VO2 max</b> (${pctOf(z5)}): ${ENGINE[4]}, in efforts of 3 to 8 minutes; VO2 max is the most oxygen your body can use. `
    + `<b>Z6 anaerobic</b> (${pctOf(z6)}): harder than VO2 max, in efforts of 30 seconds to 3 minutes.</p>`
    // the rider's numbers and how to get a real FTP (preflight.ts numbersLine paints it)
    + '<p id="pf-base" class="wk-base"></p></details>';
}

/** The picked workout and the rider's numbers, from the page. */
function picked() {
  const num = (id) => Number($(id)?.value);
  const ftp = num('ftp');
  const cb = loadComeback(phone);
  const { key, picked: last, why } = ridePick(phone), fresh = newPick(phone);
  return {
    plan: PLANS[key],
    other: fresh ? { ...otherRide(fresh.key), key: fresh.key, says: `Just in: ${fresh.why}`, fresh: true } : why && { ...otherRide(last), key: last, says: `Picked for today: ${why}` },
    mode: $('coach-mode')?.value === 'power' ? 'power' : 'hr',
    ftp,
    maxHr: num('max-hr'),
    lthr: num('lthr') || null,
    own: ownNumbers(phone),
    band: { low: $('band-low')?.value, high: $('band-high')?.value },
    eased: isEased(cb, ftp) ? cb.from : 0,
    level: startLevel(phone, key),
  };
}

/** The first of the rider's numbers still a guess that this ride uses, for "Set it". */
const guessedBox = () => {
  const { own, mode } = picked();
  return mode === 'power' && !own.power ? 'ftp' : !own.hr ? 'max-hr' : 'ftp';
};

/** Is a strap or pedal remembered on this phone (sensor-ui.ts stores the device)? */
const knownDevice = (storage) => DEVICE_KEYS.some((k) => Boolean(storage.getItem(k)));

function setupStart() {
  const at = new URL(location.href);
  if (at.searchParams.has('pick')) history.replaceState(history.state, '', at.pathname + takePick(phone, at.search) + at.hash); // from Today: used once, so a reload leaves a later pick alone
  holdPick(phone); // last night's sleep may come in while he looks: the ride on the screen stays, and the new one is offered
  renderCards();
  const key = $('wk-key');
  if (key) key.innerHTML = wordsKey();
  $('pf-numbers')?.addEventListener('click', () => goPage('prefs', guessedBox()));
  const body = document.body;
  const store = phone;
  const own = ownNumbers(store);
  body.dataset.entry = entryOf({ choice: store.getItem(ENTRY_KEY), known: knownDevice(store), own: own.power || own.hr });
  let offer = ''; // the other ride, as it stands on the page
  const line = () => {
    const el = $('go-summary');
    const now = picked();
    if (el) el.textContent = demoLine(now);
    const t = targetLine(now);
    $('wk-target-main').textContent = t.main;
    $('wk-target-from').textContent = t.from;
    Object.assign($('wk-target').dataset, { at: t.at });
    $('wk-target').setAttribute('href', `#${t.page}`);
    const other = $('wk-other');
    other.hidden = !now.other;
    const html = now.other ? `<p>${now.other.says}</p>${action(now.other.label, { does: 'run', type: 'button', 'data-other': now.other.key, ...(now.other.fresh && { 'data-new': '' }) })}` : '';
    if (html !== offer) other.innerHTML = offer = html; // the same button swapped for its copy while a finger is on it loses the press
  };
  // The first question's second answer: keep it, and open the setup at the sensors
  const setUp = () => {
    store.setItem(ENTRY_KEY, 'setup');
    if (body.dataset.entry === 'choose') body.dataset.entry = 'setup';
  };
  $('setup-bike')?.addEventListener('click', () => {
    setUp();
    $('preflight')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  });
  // Someone here for the coach needs a key before a sensor: the setup, open at the voice line (voice-check.ts), which leads to the key box
  $('talk-first')?.addEventListener('click', () => {
    setUp();
    $('voice-check')?.click();
  });
  // The picked card says so (F-33): workout.ts marks data-on, this mirrors it for screen readers
  const cards = $('wk-cards');
  const mirror = () => cards?.querySelectorAll('.wk-card').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.on === 'true')));
  if (cards) new MutationObserver(mirror).observe(cards, { attributes: true, subtree: true, attributeFilter: ['data-on'] });
  cards?.addEventListener('click', () => setTimeout(line, 0));
  $('wk-other').addEventListener('click', (e) => {
    const { other: key, new: fresh } = e.target.closest?.('[data-other]')?.dataset ?? {};
    if (fresh !== undefined) {
      takeNew(phone);
      globalThis.dispatchEvent(new Event('ride-pick')); // workout.ts marks its card, carry.ts asks about it
      line();
    } else if (key) cards.querySelector(`[data-plan="${key}"]`).click(); // the same press as on its own card (workout.ts)
  });
  globalThis.addEventListener?.('ride-carry', line);
  globalThis.addEventListener?.('domestique:read', line); // another ride by last night's sleep: offered, never switched
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && line()); // left open overnight: a new day asks again
  // The list folds to the picked card: Change opens it, picking one folds it back
  const more = $('wk-more');
  const list = more && panel(more, cards, { words: { open: ['Done', ', keep this workout'], shut: ['Change', ' workout'] }, show(open) {
    body.dataset.wk = open ? 'open' : 'closed';
    // choosing takes the screen: with the sensors above it only two workouts fit, and the picked one was out of sight (critics, ADR 0094)
    if (open) (cards?.querySelector('.wk-card[data-on="true"]') ?? cards)?.scrollIntoView?.({ block: 'center' });
  } });
  cards?.addEventListener('click', (e) => { if (e.target.closest?.('.wk-card')) list?.close(); });
  ['coach-mode', 'ftp', 'max-hr', 'lthr', 'band-low', 'band-high'].forEach((id) => $(id)?.addEventListener('change', line));
  // domestique:numbers: they changed with no box typed in (icu-ui.ts: a read, the easing after a break)
  window.addEventListener('domestique:numbers', line);
  new MutationObserver(line).observe(body, { attributes: true, attributeFilter: ['data-ready', 'data-riding', 'data-sim'] });
  line();
}

if (globalThis.document?.getElementById('fork')) setupStart();

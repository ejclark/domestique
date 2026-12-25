/**
 * The workout panel's words: what to do now, how long is left, and the
 * next step lined up before it arrives. One panel for every ride: a
 * structured workout fills it from the plan; a steady ride shows the band
 * alone. Adjustments live outside it, in the session control.
 *
 * The pure parts (doLine, nextLine, soonMs) are tested in node;
 * renderInstructions fills the page.
 */

import { bandOf, stepName, targetOf } from './plan.js';
import { clock } from './metrics.js';
import { POWER_ZONES, POWER_RPE, zoneIndex } from './zones.js';

/** How long a step lasts, said plainly: "35 s", "3 min". @param {number} ms */
const span = (ms) => {
  const s = Math.round(ms / 1000);
  return s < 120 && s % 60 ? `${s} s` : `${Math.round(s / 60)} min`;
};

/** How each kind of step is said as an instruction. */
const VERB = { work: 'Hold', warmup: 'Build to', cooldown: 'Spin down to', steady: 'Hold' };

/** Unit after a band. @param {'hr'|'power'} mode */
export const unitOf = (mode) => (mode === 'hr' ? 'bpm' : 'W');

/**
 * How hard a work step should feel, on a 10-point scale: the perceived
 * exertion of the Coggan level its power target sits in (zones.js
 * POWER_RPE), e.g. "6–7 of 10" for a VO2 interval. '' for a step with no
 * power target.
 * @param {object|null|undefined} step
 */
export function effortWords(step) {
  if (!step) return '';
  const [lo, hi] = targetOf(step, 'power');
  const i = zoneIndex((lo + hi) / 2, 1, POWER_ZONES);
  return i < 0 ? '' : `${POWER_RPE[i]} of 10`;
}

/**
 * How a work step should feel when there's nothing to ride by but feel (a
 * lost sensor, spotlight.js fallbackTarget): its perceived exertion with
 * the scale's top named, so a rider who has never used it can place it,
 * "6–7 of 10 (10 = all out)".
 * @param {object|null|undefined} step
 */
export function feelCue(step) {
  if (!step) return '';
  const [lo, hi] = targetOf(step, 'power');
  const i = zoneIndex((lo + hi) / 2, 1, POWER_ZONES);
  return i < 0 ? '' : `${POWER_RPE[i]} of 10 (10 = all out)`;
}

/** Intervals shorter than this spend half or more of their time with heart rate still catching up (2 x 120 s; TrainerRoad, Power vs Heart Rate). */
export const HR_SHORT_SEC = 240;

/**
 * Where the rider picks a plan, by heart rate: a plan of short intervals
 * says it goes by feel and time, since heart rate can't steer them. '' when
 * heart rate can (steady rides, blocks of 4 minutes or more).
 * @param {{steps: object[]}} plan
 */
export function hrPlanNote(plan) {
  const work = plan.steps.filter((st) => st.kind === 'work').map((st) => st.sec);
  if (!work.length || Math.min(...work) >= HR_SHORT_SEC) return '';
  const sec = Math.min(...work);
  const len = sec % 60 ? `${sec} s` : `${sec / 60} min`;
  return `By heart rate, these ${len} efforts go by feel: heart rate takes 90\u2013120 s to answer`;
}

/**
 * "Hold 212–235 W", or for a rest "Under 110 W". A work step coached by
 * heart rate says how it should feel ("Feel 6–7 of 10"):
 * heart rate takes 90-120 s to answer an effort (TrainerRoad, Power vs Heart
 * Rate) and may not reach its range early in an interval (Coggan, levels 4
 * and 5), so the coach steers the interval by feel and time, with the band
 * as where heart rate should end up and its top as the ceiling (coach.js).
 * @param {string} kind step kind, or 'steady' for a ride with no plan
 * @param {'hr'|'power'} mode
 * @param {number} low
 * @param {number} high
 * @param {object} [step] the step itself, for its effort by feel
 */
export function doLine(kind, mode, low, high, step) {
  // a rest has a ceiling, not a band (easier is fine): the same target the voice says, "Ease under 110 watts" (task live-07)
  if (kind === 'rest') return `Under ${high} ${unitOf(mode)}`;
  const feel = kind === 'work' && mode === 'hr' ? effortWords(step) : '';
  // the feel alone: the line shares its row with the countdown and cuts off past ~16 characters
  // (styles.css .plan-do nowrap); the bpm band and its ceiling are on the coached row and in the voice
  if (feel) return `Feel ${feel}`;
  return `${VERB[kind] ?? 'Hold'} ${low}–${high} ${unitOf(mode)}`;
}

/**
 * The panel's do line while the coached sensor is lost: what to ride by
 * now, the same fallback the watch line and voice give (spotlight.js
 * fallbackTarget), short enough for the big one-line do line (styles.css
 * .plan-do: nowrap, about 22 characters on a phone), so a stale "Hold
 * 145–160 bpm" never stays up over a strap that's gone (ho-08):
 * "By power: about 128 W", "By feel: 6–7 of 10", "By heart rate: 165 bpm".
 * @param {{by: 'power'|'hr'|'feel', detail: string}|null} fallback
 */
export function lostDoLine(fallback) {
  if (!fallback?.by) return 'By feel: same effort';
  if (fallback.easy) return fallback.easy; // heart rate near max: "Easy spin: 2–3 of 10" (spotlight.js fallbackTarget)
  if (fallback.by === 'hr') return `By heart rate: ${fallback.detail.replace(/^about /, '')}`;
  if (fallback.by === 'power') return `By power: ${fallback.detail}`;
  const d = fallback.detail.replace(/ \(.*\)$/, '');
  return `By feel: ${d === 'same effort as before' ? 'same effort' : d}`;
}

/**
 * The panel's do line with heart rate near max on a steady effort
 * (heart-guard.js): the plan's band gives way to where to ease to, so the
 * panel never says "Hold 190-210 W" over a row that says ease off (F-21),
 * and never a bare "ease off" with no number (F-35): "Ease to about 150 W",
 * or with no power reading "Easy spin: 2-3 of 10" (F-36). It wins over a
 * lost sensor's by-feel line: one instruction, near max first.
 * @param {{kind: string, hr: number, to?: {short: string}}|null|undefined} hot
 * @returns {string|null}
 */
export function hotDoLine(hot) {
  return hot?.kind === 'ease' ? hot.to?.short ?? 'Ease off: HR near max' : null;
}

/**
 * The plan's own target under the near-max do line, small and muted, so the
 * rider still sees what the block was meant to be while heart rate comes
 * first (F-46: blind riders on "Ease to about 150 W" alone guessed the
 * interval's range). "Planned 190–210 W, on hold": the coach goes back to it
 * once heart rate drops (heart-guard.js hotHeart clears). '' with no plan
 * step or no near-max ease, and for a rest, whose ceiling is already easy.
 * @param {{kind: string}|null|undefined} hot coach.hot
 * @param {{kind: string}|null|undefined} step the plan step now
 * @param {{mode: 'hr'|'power', low: number, high: number}} coach the step's band, in the coached unit
 * @returns {string}
 */
export function plannedLine(hot, step, coach) {
  if (hot?.kind !== 'ease' || !step || step.kind === 'rest') return '';
  return `Planned ${coach.low}\u2013${coach.high} ${unitOf(coach.mode)}, on hold`;
}

/**
 * The next line while the coached sensor is lost, in what the rider rides by
 * now: watts when power is the fallback, else the step's feel, so no stale
 * bpm (or watts) target sits under the fallback (ho-08).
 * "Rest · 3 min under 110 W", "Interval 2 of 5 · 3 min, feel 6–7 of 10", "Rest · 3 min, spin easy".
 * @param {object|null} step the next step (with ms)
 * @param {number} reps
 * @param {{by: string}} lost the fallback
 * @param {number} ftp
 */
export function nextLostLine(step, reps, lost, ftp) {
  if (!step) return 'Finish';
  if (lost.by === 'power') return nextLine(step, reps, 'power', ftp, 0);
  const feel = step.kind === 'rest' || step.kind === 'cooldown' ? 'spin easy' : effortWords(step) ? `feel ${effortWords(step)}` : '';
  return `${stepName(step, reps)} · ${span(step.ms)}${feel ? `, ${feel}` : ''}`;
}

/** A step's target as the panel says it: a band, or for a rest its ceiling, "under 140 W" (the voice says the same). */
const targetText = (kind, mode, lo, hi) => (kind === 'rest' ? `under ${hi} ${unitOf(mode)}` : `${lo}–${hi} ${unitOf(mode)}`);

/**
 * "Interval 2 of 5 · 3 min at 212–240 W", "Rest · 30 s under 140 W", or,
 * with the time left in this step, "Rest in 0:34 · under 140 W", so the
 * countdown sits with what it counts down to. "Finish in 0:34" (or "Finish")
 * when nothing follows. The page labels the line "Next" itself (styles.css),
 * so the words don't repeat it (blind task live-04 read "Next: Next · Rest").
 * @param {object|null} step the next step (with ms)
 * @param {number} reps work steps in the plan
 * @param {'hr'|'power'} mode
 * @param {number} anchor FTP or max heart rate
 * @param {number} [leftMs] time left in the current step
 */
export function nextLine(step, reps, mode, anchor, leftMs) {
  const when = leftMs > 0 ? ` in ${clock(leftMs)}` : '';
  if (!step) return `Finish${when}`;
  const [lo, hi] = bandOf(step, mode, anchor);
  const name = stepName(step, reps);
  // With a countdown the line must fit one row at 20 px (persona audit),
  // so it keeps the time and the target and drops the step's length.
  const target = targetText(step.kind, mode, lo, hi);
  if (when) return `${name}${when} · ${target}`;
  return `${name} · ${span(step.ms)}${step.kind === 'rest' ? '' : ' at'} ${target}`;
}

/**
 * Which way the next step goes from this one: 'down', 'up' or '' (same or none),
 * so the last seconds of a step can show the turn coming.
 */
export function turnOf(step, next, coach) {
  if (!step || !next) return '';
  const anchor = coach.mode === 'hr' ? coach.anchors.hr : coach.anchors.power;
  const mid = (st) => {
    const [lo, hi] = bandOf(st, coach.mode, anchor);
    return (lo + hi) / 2;
  };
  const d = mid(next) - mid(step);
  return Math.abs(d) < anchor * 0.05 ? '' : d < 0 ? 'down' : 'up';
}

/**
 * How early the next step is brought forward: 10 s in a real workout,
 * shorter in the quick demo, never under 4 s.
 * @param {number} pace 1 for real, under 1 for the demo
 */
export const soonMs = (pace) => Math.max(4000, 10000 * pace);

const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
};

/** A number with its unit or range ("212–240 W", "3 min", "under 110 W"): the pieces a line must not split. */
const KEEP = /(?:under )?\d+(?:[–-]\d+)?(?: of \d+)? (?:W|bpm|s|min)\b/g;

/**
 * Wrap each number-and-unit run of `text` in a no-wrap span, so a wrapped
 * line breaks between phrases, never inside "212–240 W" (UI audit Dec 20:
 * the rest's next line read "212–" / "240 W" on a Pixel 6). The text is
 * the same; only where the line may break changes.
 * @param {string} text @returns {string} markup
 */
export function keepTogether(text) {
  const esc = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  let out = '';
  let at = 0;
  for (const m of text.matchAll(KEEP)) {
    out += esc(text.slice(at, m.index)) + `<span class="nb">${esc(m[0])}</span>`;
    at = m.index + m[0].length;
  }
  return out + esc(text.slice(at));
}

/** set(), but the line may only break between phrases (keepTogether). */
const setKept = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.innerHTML = keepTogether(text);
};

/**
 * Fill the panel once a second.
 * @param {{mode: 'hr'|'power', low: number, high: number, anchors: {hr: number, power: number}}} coach
 * @param {import('./plan.js').Plan|null} plan the running workout, or null on a steady ride
 * @param {{screen: string}|null} [lost] the fallback while the coached sensor is lost
 */
export function renderInstructions(coach, plan, lost = null) {
  const hot = coach.paused ? null : coach.hot; // a pause asks nobody to ease off
  const panel = $('plan');
  if (!panel) return;
  const step = plan?.current();
  if (!plan || plan.done || !step) {
    panel.dataset.kind = plan?.done ? 'done' : 'steady';
    panel.dataset.soon = 'false';
    set('plan-step', plan?.done ? 'Workout done' : 'Steady ride');
    set('plan-do', hotDoLine(hot) ?? (lost && !plan?.done ? lostDoLine(lost) : doLine('steady', coach.mode, coach.low, coach.high)));
    set('plan-left', '');
    set('plan-was', '');
    set('plan-next', plan?.done ? 'Ride easy as long as you like' : '');
    panel.style.setProperty('--p', '0');
    return;
  }
  const reps = plan.reps();
  const left = plan.left();
  panel.dataset.kind = step.kind;
  panel.dataset.soon = String(left <= soonMs(plan.pace) && left > 0);
  panel.dataset.turn = turnOf(step, plan.next(), coach);
  set('plan-step', stepName(step, reps));
  set('plan-do', hotDoLine(hot) ?? (lost ? lostDoLine(lost) : doLine(step.kind, coach.mode, coach.low, coach.high, step)));
  set('plan-was', plannedLine(hot, step, coach));
  set('plan-left', clock(left));
  // The countdown shows big beside the step in every view, so the next line leaves the time out
  setKept('plan-next', lost ? nextLostLine(plan.next(), reps, lost, coach.anchors.power) : nextLine(plan.next(), reps, coach.mode, coach.mode === 'hr' ? coach.anchors.hr : coach.anchors.power, 0));
  panel.style.setProperty('--p', String(Math.min(1, 1 - left / (step.ms || 1)).toFixed(3)));
}

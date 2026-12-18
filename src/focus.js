/**
 * Which metric leads the Focus view, phase by phase.
 *
 * Each part of a workout is about one thing, so the big dial follows it:
 * a rest is about recovery, so heart rate leads (with how fast it is coming
 * down); every other step leads with the metric being coached. A tap on a
 * tile picks the lead by hand, and that pick holds until the step changes,
 * when the phase takes over again.
 *
 * Also keeps the last minute of heart rate, for the recovery readout:
 * "down 14 bpm in 30 s".
 *
 * Pure: the page work is in hero.js (marking the big tile) and
 * dial-target.js (calling this once a second).
 */

/** How far back the recovery readout looks, and the least drop worth saying. */
export const RECOVERY_MS = 30000;
const MIN_DROP = 3;
const KEEP_MS = 60000;

/**
 * The metric a phase is about.
 * @param {string|null} kind step kind ('warmup', 'work', 'rest', 'cooldown', ...) or null on a steady ride
 * @param {'hr'|'power'} mode the coached metric
 * @returns {'hr'|'power'}
 */
export function phaseHero(kind, mode) {
  return kind === 'rest' ? 'hr' : mode;
}

/**
 * Heart rate drop over the last RECOVERY_MS, once there's that much history.
 * @param {Array<[number, number]>} samples [ms, bpm], oldest first
 * @param {number} now ms
 * @returns {number|null} bpm dropped (positive), or null if too little data or not falling
 */
export function recoveryDrop(samples, now) {
  if (!samples.length) return null;
  const from = samples.find(([t]) => t >= now - RECOVERY_MS);
  const last = samples[samples.length - 1];
  if (!from || last[0] - from[0] < RECOVERY_MS - 3000) return null;
  const drop = Math.round(from[1] - last[1]);
  return drop >= MIN_DROP ? drop : null;
}

/** Plain words for a recovery drop. @param {number|null} drop */
export const recoveryText = (drop) => (drop ? `Down ${drop} bpm in 30 s` : '');

let pick = null; // { hero, step }
let current = null; // the step focusHero last saw
let hrs = [];

/** Forget picks and heart rate history (a new ride). */
export function resetFocus() {
  pick = null;
  current = null;
  hrs = [];
}

/**
 * The rider tapped a tile: lead with it for the rest of this step.
 * @param {'hr'|'power'} hero
 */
export function pickHero(hero) {
  pick = { hero, step: current };
}

/**
 * The lead for this second: the rider's pick while its step lasts, else the phase's.
 * @param {object|null} step current step, or null on a steady ride
 * @param {'hr'|'power'} mode
 */
export function focusHero(step, mode) {
  current = step;
  if (pick && pick.step === step) return pick.hero;
  pick = null;
  return phaseHero(step?.kind ?? null, mode);
}

/**
 * Note a heart rate reading and return the recovery drop.
 * @param {number} now ms
 * @param {number|null} hr
 */
export function noteHr(now, hr) {
  if (hr) hrs.push([now, hr]);
  while (hrs.length && hrs[0][0] < now - KEEP_MS) hrs.shift();
  return recoveryDrop(hrs, now);
}

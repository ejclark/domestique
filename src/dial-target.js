/**
 * The workout on the big dial itself, so one glance answers "what now?":
 * the step and its countdown above the number, how far off target you are
 * under it, a time ring around the dial that runs down with the step, and
 * the next step's band ghosted on the ring in its last seconds.
 *
 * Only the coached metric's dial (heart rate or power) carries this. When
 * that dial is the big panel, the workout panel below drops its own "now"
 * row (body data-dialed) and keeps the map: watch line, strip and next.
 *
 * The same target is drawn on the output map (output-map.js), so
 * renderDialTarget refreshes that too.
 *
 * The pure parts (gap, gapText, dialTag) are tested in node;
 * renderDialTarget fills the page.
 */

import { bandOf, stepName } from './plan.js';
import { clock } from './metrics.js';
import { soonMs, unitOf } from './instructions.js';
import { updateRingTime } from './ring.js';
import { renderOutputMap } from './output-map.js';

/**
 * Where a live value sits against the target band.
 * @param {number|null} value
 * @param {number} low
 * @param {number} high
 * @returns {{dir: 'up'|'in'|'down', by: number}|null} null with no value
 */
export function gap(value, low, high) {
  if (!value) return null;
  if (value < low) return { dir: 'up', by: Math.round(low - value) };
  if (value > high) return { dir: 'down', by: Math.round(value - high) };
  return { dir: 'in', by: 0 };
}

/**
 * Plain words for a gap: "Push 12 W", "On target", "Ease 8 bpm", or, while
 * heart rate is still following a new target, "Coming down".
 * @param {{dir: string, by: number}|null} g
 * @param {'hr'|'power'} mode
 * @param {boolean} [settling] heart rate already heading toward the band
 */
export function gapText(g, mode, settling = false) {
  if (!g) return '';
  if (g.dir === 'in') return 'On target';
  if (settling) return g.dir === 'up' ? 'Coming up' : 'Coming down';
  return `${g.dir === 'up' ? 'Push' : 'Ease'} ${g.by} ${unitOf(mode)}`;
}

/**
 * The line above the number: the step and its countdown, or the next
 * step lined up in the last seconds.
 * @param {import('./plan.js').Plan|null} plan
 * @param {'hr'|'power'} mode
 * @param {number} anchor
 * @returns {{text: string, soon: boolean, kind: string, frac: number|null}}
 */
export function dialTag(plan, mode, anchor) {
  const step = plan?.current();
  if (!plan || !step) return { text: 'Steady ride', soon: false, kind: 'steady', frac: null };
  if (plan.done) return { text: 'Workout done', soon: false, kind: 'done', frac: null };
  const left = plan.left();
  const reps = plan.reps();
  const frac = Math.max(0, Math.min(1, left / (step.ms || 1)));
  const next = plan.next();
  if (left > 0 && left <= soonMs(plan.pace)) {
    if (!next) return { text: `Finish in ${clock(left)}`, soon: true, kind: step.kind, frac };
    const [lo, hi] = bandOf(next, mode, anchor);
    return { text: `Next ${lo}–${hi} · ${clock(left)}`, soon: true, kind: step.kind, frac, next: [lo, hi] };
  }
  return { text: `${shortName(step, reps)} · ${clock(left)}`, soon: false, kind: step.kind, frac };
}

/** Short step name for the dial: "Interval 2/5", "Rest". */
const shortName = (step, reps) => (step.kind === 'work' ? `Interval ${step.rep}/${reps}` : stepName(step, reps));

const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
};
const TILE = { hr: 'tile-hr', power: 'tile-watts' };

/**
 * Put the workout on the coached dial once a second.
 * @param {{mode: 'hr'|'power', low: number, high: number, anchors: {hr: number, power: number}, settling?: boolean}} coach
 * @param {import('./plan.js').Plan|null} plan
 * @param {{hr: number|null, watts: number|null}} live
 */
export function renderDialTarget(coach, plan, live) {
  const mode = coach.mode;
  const other = mode === 'hr' ? 'power' : 'hr';
  const anchor = coach.anchors[mode];
  const tag = dialTag(plan, mode, anchor);
  const g = gap(mode === 'hr' ? live.hr : live.watts, coach.low, coach.high);

  const tile = $(TILE[mode]);
  if (tile) {
    tile.dataset.kind = tag.kind;
    tile.dataset.soon = String(tag.soon);
    tile.dataset.gap = !g ? '' : coach.settling && g.dir !== 'in' ? 'settling' : g.dir;
  }
  const off = $(TILE[other]);
  if (off) delete off.dataset.gap;
  set(`dt-${mode}`, tag.text);
  set(`dg-${mode}`, gapText(g, mode, coach.settling));
  set(`db-${mode}`, `target ${coach.low}–${coach.high}`);
  for (const k of ['dt', 'dg', 'db']) set(`${k}-${other}`, '');

  const scale = (lo, hi) => [lo / anchor, hi / anchor];
  updateRingTime($(`zr-${mode}`), tag.frac, tag.next ? scale(...tag.next) : null);
  updateRingTime($(`zr-${other}`), null, null);
  document.body.dataset.dialed = String(document.body.dataset.hero === mode);
  renderOutputMap(coach, plan, live, bandOf);
}

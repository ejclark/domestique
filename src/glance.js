/**
 * A glance view's model (Eric, Dec 21: views are generic; "focus" is a
 * setting meaning one screen). Every second it turns the ride state into
 * what a glance needs, in the order the power-only deprivation test ranked:
 * time left, the number against its target, what's next, and cadence small. Loop (sketch E1) draws it
 * (glance-draw.js). Bars (sketch E2) did too until Dec 23 (ADR 0068), and Dial until Dec 22; Dial now
 * shares the Power view's gauge (dial-draw.js). Words on screen are an
 * option, off by default: the needle or dot says "raise power" and the
 * voice says the words (Eric, Dec 21: text "take[s] away from the visual").
 */
import { bandOf, stepName, easierOk } from './plan.js';
import { nextLine } from './instructions.js';
import { loopSvg } from './glance-draw.js';
import { morph } from './svg-morph.js';
import { zoneOf } from './zone-style.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';
import { beats, shown, sits, whole } from './kit/read/reading.js';

const UNIT = { power: 'W', hr: 'bpm' };

/**
 * The fixed vertical scale for a whole plan in the coached unit, so bars, dials and
 * bands don't jump between steps.
 * @param {{steps: object[]}} plan @param {'hr'|'power'} mode @param {number} anchor
 * @returns {[number, number]} bottom and top of the scale
 */
export function glanceScale(plan, mode, anchor) {
  const bands = plan.steps.map((s) => bandOf(s, mode, anchor));
  const top = Math.max(...bands.map((b) => b[1])) * 1.12;
  const lows = bands.map((b) => b[0]).filter((v) => v > 0);
  const bottom = mode === 'power' || !lows.length ? 0 : Math.round(Math.min(...lows) * 0.85);
  return [bottom, Math.round(top)];
}

/**
 * The scale a dial or mini bar draws on for one step: zoomed around the
 * target so an 8 W gap is a visible gap (sketch E2 drew about 2.4 px per watt;
 * the whole ride's 0-270 W gave 1), with room below the band to show "short"
 * and above it to show "over". A rest's ceiling gets the bottom 60%.
 * @param {[number, number]} band @param {boolean} ceiling
 * @returns {[number, number]}
 */
export function stepScale([lo, hi], ceiling) {
  if (ceiling) return [lo, Math.round(lo + (hi - lo) / 0.6)];
  const w = Math.max(10, hi - lo);
  return [Math.max(0, Math.round(lo - 2.4 * w)), Math.round(hi + 1.4 * w)];
}

/**
 * Everything a glance view shows this second, or null when it shouldn't draw
 * (no plan, plan done, or the coached sensor is lost: the old Focus and its
 * fallback line take over).
 * @param {{plan: object|null, live: object, mode: 'hr'|'power', anchors: {hr: number, power: number}, lost?: string[],
 *   asked?: [number, number]|null, strips?: object[], held?: boolean}} s asked: the coach's own band, so a target the rider moved shows here
 *   too; strips: the numbers Loop sets inside its track (cluster-views.js stripsNow); held: paused, so nothing is asked
 */
export function glanceModel({ plan, live = {}, mode, anchors, lost = [], asked = null, strips = [], held = false }) {
  if (!plan || plan.done || lost.includes(mode)) return null;
  const step = plan.current();
  if (!step) return null;
  const anchor = mode === 'hr' ? anchors.hr : anchors.power;
  const reps = plan.reps();
  const [lo, hi] = asked ?? bandOf(step, mode, anchor);
  const rideScale = glanceScale(plan, mode, anchor);
  const raw = mode === 'hr' ? live.hr : live.watts;
  const value = whole(mode === 'hr' ? beats(raw) : raw);
  const rest = step.kind === 'rest';
  // a rest and a cool-down have a ceiling, not a band (easier is fine), as the coach says
  const ceiling = easierOk(step.kind);
  const band = ceiling ? [rideScale[0], hi] : [lo, hi];
  const scale = stepScale(band, ceiling);
  const at = sits(value, band).at;
  const still = mode === 'power' && value === 0; // legs still: a reading, and no view sends him anywhere for it
  const state = held ? 'held' : still ? 'missing' : at === 'under' && ceiling ? 'on' : at; // under the scale's own foot too: a slow heart in a rest is right
  const unit = UNIT[mode];
  const leftMs = plan.left();
  const next = plan.next();
  const nextBand = next ? bandOf(next, mode, anchor) : null;
  const title = step.kind === 'work'
    ? `${stepName(step, reps)} · ${reps - step.rep} left after this`
    : rest ? `Rest · ${reps - step.rep} intervals to go` : stepName(step, reps);
  return {
    mode, unit, value, state, strips, rest, kind: step.kind, title, scale,
    zone: zoneOf(mode, value, anchor), // of the number shown, so the two always agree (F-75)
    band, bandText: rest ? `under ${hi} ${unit}` : `${lo}–${hi} ${unit}`,
    leftMs, stepMs: step.ms, frac: step.ms ? Math.min(1, Math.max(0, 1 - leftMs / step.ms)) : 0,
    say: still && !held ? 'Legs still' : instruction(state, step.kind, mode, band, unit),
    gap: state === 'under' ? `${band[0] - value} ${unit} short` : state === 'over' ? `${value - band[1]} ${unit} over` : '',
    next: next ? { text: nextLine(next, reps, mode, anchor), name: stepName(next, reps), band: nextBand, ceiling: next.kind === 'rest', ms: next.ms } : null,
    rpm: `${shown(live.rpm)} rpm`,
  };
}

/**
 * What to do, in the band-edge words the voice uses (coach.js correctionText:
 * "Push above 212 watts"), so screen and voice name the same number.
 */
export function instruction(state, kind, mode, band, unit) {
  if (state === 'held') return 'Paused';
  if (state === 'missing') return 'No reading';
  if (state === 'under') return mode === 'hr' ? `Pick it up, above ${band[0]} ${unit}` : `Push above ${band[0]} ${unit}`;
  if (state === 'over') return mode === 'hr' ? `Ease off, under ${band[1]} ${unit}` : `Ease under ${band[1]} ${unit}`;
  return kind === 'rest' ? 'Easy: resting right' : kind === 'work' ? 'Hold it' : 'Steady';
}


/** The glance drawing for each lens of the one-screen layout that has one (views.js); the others draw themselves (cluster-views.js). */
export const GLANCE_DRAW = { lap: loopSvg };

export const WORDS_KEY = K.glanceWords;

/** Whether the instruction shows as words on the glance views (default off). @param {Storage} [storage] */
export function wordsOn(storage = phone) {
  return storage?.getItem?.(WORDS_KEY) === 'on';
}

/**
 * Draw the glance view that shows, updating it in place (svg-morph.js) so
 * its dot and strips glide.
 * @param {object|null} m from glanceModel
 */
export function renderGlance(m) {
  const body = document.body;
  body.dataset.glance = m ? 'on' : '';
  const el = document.getElementById('glance');
  if (!el) return;
  el.hidden = !m;
  if (!m || body.dataset.view !== 'focus') return;
  const draw = GLANCE_DRAW[body.dataset.lens ?? ''];
  if (draw) morph(el, draw({ ...m, words: wordsOn() }));
}

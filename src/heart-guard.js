/**
 * Heart rate near max: when it overrules the band, whatever is coached.
 *
 * One judgment, read by every surface that coaches (coach.js nudges and
 * status line, spotlight.js watch line and voice, zone-bars.js and trace.js
 * rows), so the screen and the voice never disagree (LESSONS: two readers of
 * one judgment drift apart). Held-out ho-11 and expert F-21: heart rate 186
 * of max 190 on a steady power ride read "All clear", the voice said "in
 * your band", and the heart-rate row said "follow power" over a power row
 * asking for 2 W more.
 *
 * Pure: no DOM.
 */
import { targetOf } from './plan.js';

/**
 * Heart rate a steady effort shouldn't reach. Garmin's zone 5 starts at 90%
 * of max and is "unsustainable for long period of time" (sources.js
 * hr-zones); with a threshold heart rate set, it must also be past Friel's
 * zone 5a (100-102% of threshold, sources.js friel-hr-zones), above the
 * effort you can hold for an hour (threshold-hour), so a steady ride at
 * threshold (Eric's 173-175 on 173) isn't flagged.
 * @param {{hr?: number, lthr?: number}|null} anchors
 * @returns {number|null} bpm, or null with no max set
 */
export function nearMaxBpm(anchors) {
  const max = anchors?.hr;
  if (!(max > 0)) return null;
  return Math.max(0.9 * max, anchors.lthr > 0 ? 1.02 * anchors.lthr : 0);
}

/**
 * What kind of effort a workout step is, for a heart rate near max:
 * - 'steady': no plan, a warm-up, or a work block under Coggan's level 5
 *   (106% of FTP: tempo, sweet spot, threshold). Near max here means ease off.
 * - 'hard': a work block at level 5 or over (VO2 and up), meant to reach
 *   zone 5 for a short spell (sources.js power-levels: level 5 intervals of
 *   3 to 8 min). Power keeps coaching; near max is expected, not all clear.
 * - 'easing': a rest or cool-down after an effort, heart rate still coming
 *   down (it lags 90-120 s, workout.js LAG_WINDOW).
 * @param {{kind: string}|null|undefined} step
 * @returns {'steady'|'hard'|'easing'}
 */
export function effortKind(step) {
  if (!step) return 'steady';
  if (step.kind === 'rest' || step.kind === 'cooldown') return 'easing';
  if (step.kind === 'work') return targetOf(step, 'power')[0] < 1.06 ? 'steady' : 'hard';
  return 'steady';
}

/**
 * Is heart rate near max right now, and what does that mean for this step?
 * kind 'ease' (steady effort: ease off, never push), 'spike' (a hard
 * interval: expected, power still leads), 'easing' (a rest: let it come
 * down). Null under the limit, with no reading, or with no max set.
 * @param {{hr: number|null|undefined, anchors: object|null, effort?: 'steady'|'hard'|'easing'}} s
 * @returns {{kind: 'ease'|'spike'|'easing', hr: number, max: number, over: boolean}|null}
 */
export function hotHeart({ hr, anchors, effort = 'steady' }) {
  const limit = nearMaxBpm(anchors);
  if (!limit || !(hr > 0) || hr < limit) return null;
  const kind = { steady: 'ease', hard: 'spike', easing: 'easing' }[effort] ?? 'ease';
  const max = Math.round(anchors.hr);
  const bpm = Math.round(hr);
  return { kind, hr: bpm, max, over: bpm > max };
}

/**
 * The watch line for a heart rate near max: the action first, in plain
 * words. Only 'ease' is an act-now line (amber, the brand's act-now
 * colour); the others say why it's fine and what to expect, so a hard
 * interval never reads "All clear".
 * @param {NonNullable<ReturnType<typeof hotHeart>>} h
 * @returns {{text: string, tone: 'warn'|'calm', act?: boolean, say: string}}
 */
export function hotLine(h) {
  const near = `${h.over ? 'over' : 'near'} your max ${h.max}`;
  const nearSaid = `${h.over ? 'over' : 'near'} your max of ${h.max}`;
  if (h.kind === 'spike') {
    return {
      text: `Heart rate ${h.hr}, ${near}: normal in a hard interval`,
      tone: 'calm',
      say: `Heart rate ${h.hr}, ${nearSaid}. That's normal in a hard interval; keep to the power.`,
    };
  }
  if (h.kind === 'easing') {
    return {
      text: `Heart rate ${h.hr}, ${near}: spin easy and let it come down`,
      tone: 'calm',
      say: `Heart rate ${h.hr}, ${nearSaid}. Spin easy and let it come down.`,
    };
  }
  // drink: heart rate rises in step with dehydration (Montain and Coyle 1992, sources.js heat-thirst)
  return { text: `Heart rate ${h.hr}, ${near}: ease off`, tone: 'warn', act: true, say: `Heart rate ${h.hr}, ${nearSaid}. Ease off and drink.` };
}

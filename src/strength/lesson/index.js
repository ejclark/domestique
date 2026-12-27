/**
 * Teaching a lift that is new to them, right before it (ADR 0089). What counts as new, which one cue it gets, and for how long:
 *   workout 1   the way in, the mistake and its fix, once, in the rest before the first set
 *   workout 2   the mistake and its fix again; or another cue, when they felt the first one somewhere else
 *   after that  nothing by itself. "Show me" brings it back any time
 * Pure: lines.js is the words, film.js the picture, felt.js the question after the last set, live.js one workout's worth of it.
 */
import { teachingFor } from '../teaching/index.js';
import { LESSONS } from './lines.js';

/** The lifts whose lesson is on: each was read by people who had never seen the lift (docs/adr/0089). Off: a lift teaches the way it did before (leg-extension: on the way into its mistake one leg is drawn late). */
export const ON = [
  'db-hip-thrust', 'reverse-lunge', 'sl-rdl', 'reverse-crunch', 'calf-raise', 'calf-raise-bw',
  'db-bench', 'row', 'cs-row', 'curl', 'hammer-curl', 'split-squat', 'goblet-squat', 'rdl', 'leg-curl',
];
/** Asked where they felt it while new, though nothing is taught: the words are ready (lines.js), no reader has read them yet. */
export const FELT = ['close-press', 'lateral-raise'];
/** It teaches by itself in this many workouts with the lift, and once more after this long away. Our own numbers. */
export const TEACHES = 2;
export const GAP_DAYS = 28;
const DAY_MS = 86400000;

/** Different days with at least one set of it done, newest first. @returns {number[]} */
export function daysWith(ex, sessions) {
  const days = new Map();
  for (const s of sessions) if (s.lifts?.some((l) => l.ex === ex && l.done > 0)) days.set(new Date(s.at).toDateString(), s.at);
  return [...days.values()].sort((a, b) => b - a);
}

/** A lift's one lesson, its words whole, or null. @returns {{ex: string, wrong: string|null, right: string, why: string, risk: string|null, at: string|null}|null} at: where in the rep the cue belongs (teaching/) */
export function mainLesson(ex) {
  const l = LESSONS[ex];
  if (!l) return null;
  const cue = l.cue && teachingFor(ex)?.cues.find((c) => c.role === l.cue);
  return { ex, wrong: l.shown === false ? null : l.wrong, right: l.right ?? cue.say, why: l.why, risk: l.risk ?? null, look: l.look ?? null };
}

/** The cue that answers "I felt it there", or null when that was the right place, or nobody has one. */
export function feltLesson(ex, spot) {
  const next = LESSONS[ex]?.felt.find((f) => f.id === spot)?.next;
  return next ? { ex, wrong: null, right: next.right, why: next.why, risk: null, look: next.look ?? null, felt: true } : null;
}

/**
 * What this workout teaches of a lift by itself.
 * @param {string} ex @param {object[]} sessions as saved (store.js) @param {number} now
 * @param {{felt?: {at: number, where: string}|null, on?: string[]}} [o] felt: their last answer about it (body-log.js)
 * @returns {{lesson: object|null, first: boolean}|null} null: this lift has no lesson, and teaches the way it did before; first: never done, so with the way in
 */
export function lessonFor(ex, sessions, now, { felt = null, on = ON } = {}) {
  if (!on.includes(ex) || !LESSONS[ex]) return null;
  const days = daysWith(ex, sessions);
  const other = days.length && felt ? feltLesson(ex, felt.where) : null;
  if (other && days.length <= TEACHES) return { lesson: other, first: false };
  const due = days.length < TEACHES || now - days[0] > GAP_DAYS * DAY_MS;
  return { lesson: due ? mainLesson(ex) : null, first: !days.length };
}
/** Asked for: the cue it would teach today, or its main one once it teaches nothing by itself. */
export const askedFor = (ex, sessions, now, o) => { const l = lessonFor(ex, sessions, now, o); return l && (l.lesson ?? mainLesson(ex)); };

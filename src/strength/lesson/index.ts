/**
 * Teaching a lift that is new to them, right before it (ADR 0089). What counts as new, which one cue it gets, and for how long:
 *   workout 1   the way in, the mistake and its fix, once, in the rest before the first set
 *   workout 2   the mistake and its fix again; or another cue, when they felt the first one somewhere else
 *   after that  nothing by itself. "Show me" brings it back any time
 * Pure: lines.ts is the words, film.ts the picture, felt.ts the question after the last set, live.ts one workout's worth of it.
 */
import { teachingFor } from '../teaching/index.ts';
import { LESSONS } from './lines.ts';
import { daysOf } from '../teach.ts';

/** The lifts whose lesson is on: each was read by people who had never seen the lift (docs/adr/0089). Off: a lift teaches the way it did before (leg-extension: on the way into its mistake one leg is drawn late). */
export const ON = [
  'db-hip-thrust', 'reverse-lunge', 'sl-rdl', 'reverse-crunch', 'calf-raise', 'calf-raise-bw',
  'db-bench', 'row', 'cs-row', 'curl', 'hammer-curl', 'split-squat', 'goblet-squat', 'rdl', 'leg-curl',
];
/** It teaches by itself in this many workouts with the lift, and once more after this long away. Our own numbers. */
export const TEACHES = 2;
export const GAP_DAYS = 28;
const DAY_MS = 86400000;

/** One lesson: the mistake, how it goes right, and why it matters. */
export type Lesson = {ex: string, wrong: string|null, right: string, why: string, risk: string|null, at?: string|null, look?: string|null};

/** A lift's one lesson, its words whole, or null. @returns at: where in the rep the cue belongs (teaching/) */
export function mainLesson(ex): Lesson|null {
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
 * @param sessions as saved (store.ts) @param o felt: their last answer about it (body-log.ts)
 * @returns null: this lift has no lesson, and teaches the way it did before; first: never done, so with the way in
 */
export function lessonFor(ex: string, sessions: Loose[], now: number, { felt = null, on = ON }: {felt?: {at: number, where: string}|null, on?: string[]} = {}): {lesson: Lesson|null, first: boolean}|null {
  if (!on.includes(ex) || !LESSONS[ex]) return null;
  const days = daysOf(ex, sessions).map((d) => d.at);
  const other = days.length && felt ? feltLesson(ex, felt.where) : null;
  if (other && days.length <= TEACHES) return { lesson: other, first: false };
  const due = days.length < TEACHES || now - days[0] > GAP_DAYS * DAY_MS;
  return { lesson: due ? mainLesson(ex) : null, first: !days.length };
}
/** Asked for: the cue it would teach today, or its main one once it teaches nothing by itself. */
export const askedFor = (ex, sessions, now, o?) => { const l = lessonFor(ex, sessions, now, o); return l && (l.lesson ?? mainLesson(ex)); };

/**
 * What they did last time, to beat today: read from the saved workouts and nothing else. Pure, and it keeps nothing.
 *
 * Like is compared with like, or not at all: the same lift, the same set of it, working sets only; a set light on purpose (an
 * easy day) with others like it, a slow way down with a slow way down, reps held to the page's count with reps held to it (people do
 * far more at their own pace, ADR 0077). Lighter than last time is a choice, not a loss, and so is going easy today: nothing is said.
 *
 * For the finish screen: `againstLast(rows, log, o)`, a line a lift, its best set against the same set last time.
 */
import { BANDS } from './library.ts';
import { EASY } from './program.ts';
import { weightText } from './words.ts';

/** More weight beats last time at this part of its reps or more (our own rule): 25 lb for 6 after 20 lb for 10 does, for 2 it doesn't. */
const ENOUGH = 0.5;

const itemOf = (items, ex) => items?.find((it) => it.ex === ex) ?? null;
/** Is a lift light on purpose in this workout? */
const isLight = (dayId, item) => dayId === EASY || Boolean(item?.light);
const setsOf = (log, ex) => (log ?? []).filter((l) => l.kind === 'work' && l.ex === ex);

/**
 * The same set, last time.
 * @param rows saved workouts with their sets (lift-rows.ts), any order
 * @param at which lift, which working set of it
 * @param o what today's set is like; by: counted by the page, or at their own pace (session.ts by), null where nobody knows; before: only workouts begun before this
 * @returns null: a first time, or nothing it compares with
 */
export function lastTime(rows: Loose[], { ex, set }: {ex?: string, set?: number}, { light = false, tempo = false, by = null, before = Infinity }: {light?: boolean, tempo?: boolean, by?: 'count'|'own'|null, before?: number} = {}): {weight: number, reps: number, at: number}|null {
  const row = (rows ?? []).filter((r) => !r.discarded && r.at < before && setsOf(r.log, ex).length && isLight(r.dayId, itemOf(r.items, ex)) === light).toSorted((a, b) => b.at - a.at)[0];
  const did = setsOf(row?.log, ex).find((l) => l.set === set);
  if (!did || did.unsure || !(did.reps > 0) || Boolean(itemOf(row.items, ex)?.tempo) !== tempo || (by && did.by && did.by !== by)) return null;
  return { weight: did.weight, reps: did.reps, at: row.at };
}

/** The same for a step of today's workout. @param {{dayId?: string|null, easy?: boolean, by?: string|null, before?: number}} o dayId: today's; easy: they asked to go easy today (build-up.ts goEasy): nothing to beat */
export const lastFor = (rows, step: Loose, { dayId = null, easy = false, by = null, before }: { dayId?: any; easy?: boolean; by?: any; before?: any } = {}) => (easy || step?.kind !== 'work' ? null
  : lastTime(rows, step, { light: isLight(dayId, step), tempo: Boolean(step.tempo), by, before }));

/**
 * Did a set beat it? More weight does, for a fair number of reps; the same weight for more reps does.
 * */
export function beats(did: {weight: number, reps: number}, last: {weight: number, reps: number}|null): {by: 'weight'|'reps', more: number}|null {
  if (!did || !last) return null;
  if (did.weight > last.weight) return did.reps >= last.reps * ENOUGH ? { by: 'weight', more: did.weight - last.weight } : null;
  return did.weight === last.weight && did.reps > last.reps ? { by: 'reps', more: did.reps - last.reps } : null;
}

/** Last time's reps, where the set coming up is at the same weight and can pass them: what the bar under the count marks. */
export const toBeat = (step, last) => (last && last.weight === step.weight && (last.reps < step.reps || (step.open && last.reps === step.reps)) ? last : null);

/** One quiet line under the weight that is next: "last time 20 lb × 10". '' where there is nothing to beat: a first time, or lighter on purpose. */
export function lastLine(step, last) {
  if (!last || step.weight < last.weight) return '';
  if (step.load === 'body') return `last time ${last.reps} reps`;
  return `last time ${step.load === 'band' ? BANDS[last.weight] ?? weightText({ load: step.load, weight: last.weight }) : `${last.weight} lb`} × ${last.reps}`;
}

/**
 * A whole workout against the last time of each of its lifts, for the end of it: the best of a lift's sets, weight first.
 * @param rows saved workouts, today's left out by `at` @param log today's (session.ts log) @returns lifts with a last time only
 */
export function againstLast(rows: Loose[], log: Loose[], { at, dayId = null, items = [] }: {at: number, dayId?: string|null, items?: Loose[]}): {ex: string, set: number, did: {weight: number, reps: number}, last: {weight: number, reps: number, at: number}, beat: {by: string, more: number}|null}[] {
  return [...new Set(log.filter((l) => l.kind === 'work').map((l) => l.ex))].flatMap((ex) => {
    const item = itemOf(items, ex);
    const pairs = setsOf(log, ex).filter((l) => !l.unsure).flatMap((l) => {
      const last = lastTime(rows, l, { light: isLight(dayId, item), tempo: Boolean(item?.tempo), by: l.by, before: at });
      return last ? [{ ex, set: l.set, did: { weight: l.weight, reps: l.reps }, last, beat: beats(l, last) }] : [];
    });
    const rank = (p) => (p.beat ? (p.beat.by === 'weight' ? 1000 : 0) + p.beat.more : -1);
    return pairs.toSorted((a, b) => rank(b) - rank(a)).slice(0, 1);
  });
}

/**
 * The lifts that grew most since day one, for the finish page: what he lifted the first time and what he lifts now. Pure, reads
 * the saved rows (lift-rows.ts) and writes nothing.
 *
 * The weight when it went up, the reps when it didn't. "Now" is the heaviest of a lift's last two times out, and only at a weight
 * he does for the lift's whole range (its low), so one try at a heavier dumbbell doesn't count. Lifts kept light on purpose are left
 * out, so nothing looks grown because the first time was easy. Our own rules, not from a study.
 */
import { EXERCISES } from '../library.ts';

export const MOST = 3;
const part = (id) => EXERCISES[id].muscles[0];
const noWeight = (ex) => ex.load === 'body' || ex.load === 'band';

/** @param rows oldest first @returns each lift's top set, every time out */
function tops(rows: Loose[]): {ex: string, tries: {weight: number, reps: number}[]}[] {
  const by = new Map<string, {ex: string, tries: {weight: number, reps: number}[]}>();
  for (const r of rows) for (const it of r.items) {
    if (it.light || !EXERCISES[it.ex]) continue;
    const sets = r.log.filter((l) => l.kind === 'work' && l.ex === it.ex && !l.unsure && l.reps >= (it.low ?? 1) && (noWeight(EXERCISES[it.ex]) || l.weight > 0));
    const top = sets.toSorted((a, b) => (b.weight ?? 0) - (a.weight ?? 0) || b.reps - a.reps)[0];
    if (top) by.set(it.ex, { ex: it.ex, tries: [...(by.get(it.ex)?.tries ?? []), { weight: top.weight ?? 0, reps: top.reps }] });
  }
  return [...by.values()];
}

/**
 * @param rows saved workouts, any order
 * @returns the most grown first, MOST at most; empty while nothing has
 */
export function grew(rows: Loose[]): {ex: string, unit: 'lb'|'reps', from: number, to: number}[] {
  const done = rows.filter((r) => !r.discarded && r.log?.length && r.items?.length).toSorted((a, b) => a.at - b.at);
  return tops(done).flatMap(({ ex, tries }): ReturnType<typeof grew> => {
    const [was] = tries, now = tries.slice(1).slice(-2).toSorted((a, b) => b.weight - a.weight || b.reps - a.reps)[0];
    if (!now) return [];
    const e = EXERCISES[ex];
    if (!noWeight(e) && now.weight > was.weight) return [{ ex, unit: 'lb', from: was.weight, to: now.weight }];
    return now.weight === was.weight && now.reps > was.reps + 1 ? [{ ex, unit: 'reps', from: was.reps, to: now.reps }] : [];
  }).toSorted((a, b) => (a.unit === 'lb' ? 0 : 1) - (b.unit === 'lb' ? 0 : 1) || b.to / b.from - a.to / a.from || b.to - a.to)
    .filter((l, i, all) => all.findIndex((o) => part(o.ex) === part(l.ex)) === i).slice(0, MOST); // one for each part of the body: two rows say the same thing twice
}

/** Where he starts, on a first workout: its heaviest lifts, a weight each and nothing to hold it against yet. */
export const starts = (row) => tops([row]).filter((l) => l.tries[0].weight).toSorted((a, b) => b.tries[0].weight - a.tries[0].weight).slice(0, MOST).map(({ ex, tries: [t] }) => ({ ex, unit: 'lb', from: t.weight, to: null }));

/**
 * The climb on the finish page: after each saved workout, how much more he lifts than on his first one. Pure, reads the saved
 * rows (lift-rows.js) and writes nothing.
 *
 * One scale for pounds and reps: a set is worth weight x (1 + reps / 30), Epley's estimate. Each lift's best set is held against
 * that lift's own first best set, and the number is the average over his lifts. It is what he lifts, not how strong he is: the
 * first weeks also rise by finding the right weight, so the page says "lifting about 14% more" and never "stronger".
 *
 * Our own rules, not from a study: the better of a lift's last two counts, so one bad day holds level and two in a row go down;
 * a new lift joins at the average of the others, and one that takes another's place goes on from where that one stood.
 */
import { EXERCISES } from '../library.js';

const DAY = 86400000;
/** This long between two workouts is time away: drawn as such, and never as a fall. */
export const AWAY_DAYS = 9;

const noWeight = (ex) => ex.load === 'body' || ex.load === 'band';
/** One set on the one scale. A lift with no pounds counts its reps. */
export const worth = (ex, { weight, reps }) => (noWeight(ex) ? 1 : weight) * (1 + reps / 30);
/** Two sets of the same lift compare; another band is another lift. */
const kind = (id, set) => (EXERCISES[id].load === 'band' ? `${id} ${set.weight}` : id);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const usable = (rows) => rows.filter((r) => !r.discarded && r.log?.length && r.items?.length).toSorted((a, b) => a.at - b.at);

/** Today's lifts, each with its best set: { slot, id, set }. */
function bests(row) {
  return row.items.filter((it) => !it.light && EXERCISES[it.ex]).flatMap((it) => {
    const ex = EXERCISES[it.ex], sets = row.log.filter((l) => l.kind === 'work' && l.ex === it.ex && l.reps > 0 && !l.unsure && (noWeight(ex) || l.weight > 0));
    return sets.length ? [{ slot: it.slot ?? it.ex, id: it.ex, set: sets.toSorted((a, b) => worth(ex, b) - worth(ex, a))[0] }] : [];
  });
}

/**
 * @param {object[]} rows saved workouts, any order
 * @returns {{first: boolean, more: number, points: {at: number, more: number, away: boolean}[]}} more: 0.14 is 14% more than day one;
 *   away: a long gap came before this one
 */
export function climbView(rows) {
  const lifts = new Map(), points = [];
  const level = (l) => (l.from * Math.max(...l.runs.slice(-2))) / l.runs[0];
  for (const row of usable(rows)) {
    const today = bests(row);
    if (!today.length) continue;
    const others = [...lifts.values()].map(level), join = others.length ? mean(others) : 1;
    for (const { slot, id, set } of today) {
      const had = lifts.get(slot), key = kind(id, set), w = worth(EXERCISES[id], set);
      if (had?.key === key) had.runs.push(w);
      else lifts.set(slot, { key, from: had ? level(had) : join, runs: [w] });
    }
    points.push({ at: row.at, more: mean([...lifts.values()].map(level)) - 1, away: points.length > 0 && row.at - points.at(-1).at > AWAY_DAYS * DAY });
  }
  return { first: points.length === 1, more: points.at(-1)?.more ?? 0, points };
}

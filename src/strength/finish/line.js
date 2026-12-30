/**
 * The end of a workout in one line of result, and what the coach says over it (ADR 0099): what beat last time, or how much was done. Never a
 * line about less: a lighter day is no loss, and the page under it has every lift. Pure.
 */
import { shortName } from '../buddy-words.js';

const many = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** The best of the lifts that beat their last time: more weight before more reps, then the most. @param {ReturnType<typeof import('../last-time.js').againstLast>} against */
const best = (against) => against.filter((a) => a.beat).toSorted((a, b) => (b.beat.by === 'weight') - (a.beat.by === 'weight') || b.beat.more - a.beat.more)[0] ?? null;

/**
 * @param {{setsDone: number, minutes: number}} sum @param {object[]} [against] each lift beside its last time (last-time.js againstLast)
 * @param {Record<string, {name: string}>} [lifts] library.js EXERCISES
 */
export function resultLine(sum, against = [], lifts = {}) {
  const top = best(against);
  if (!top) return sum.setsDone ? `${many(sum.setsDone, 'set')} in ${many(sum.minutes, 'minute')}` : '';
  const name = shortName({ ex: top.ex, name: lifts[top.ex]?.name ?? top.ex });
  return `${name}: ${top.beat.by === 'weight' ? `${top.beat.more} lb` : many(top.beat.more, 'rep')} more than last time`;
}

/** One thing said, and it leads somewhere: what comes next. @param {{day: string, focus: string}|null} next finish/view.js nextWorkout @returns {string} '' when nothing is known */
export function goodbye(next) {
  if (!next?.focus) return '';
  const what = next.focus.replace(/, ([^,]*)$/, ' and $1');
  return `Good work. ${{ Next: 'Next time', Today: 'Next up' }[next.day] ?? next.day} is ${what.charAt(0).toLowerCase()}${what.slice(1)}.`;
}

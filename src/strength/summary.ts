/**
 * The after-workout summary: time, sets, and what goes up next time.
 */
import { BANDS, EXERCISES } from './library.ts';
import { nextForWorkout } from './progression.ts';
import { nextText, weightText } from './words.ts';
import { wentPast } from './limits.ts';

/** Said when a workout ran this many minutes past its plan. */
const OVER_MIN = 5;
/**
 * Where the extra time went, in minutes that add up to it: their pace in sets, rests and changes, and what was neither. '' when near the plan.
 * */
export function spentLine({ minutes, spent }: {minutes: number, spent?: ReturnType<import('./pace.ts').Pace['spent']>}) {
  const over = spent?.planned ? minutes - spent.planned : 0;
  if (over < OVER_MIN) return '';
  const stops = Math.min(over, Math.round(spent.stops / 60));
  const of = [['slower sets', spent.set], ['longer rests', spent.rest], ['setting up the next lift', spent.change]].filter(([, k]) => k.n * k.each >= 60).map(([w]) => w);
  const parts = [over - stops > 0 && of.length && `${over - stops} in ${of.join(', ').replace(/, ([^,]*)$/, ' and $1')}`, stops > 0 && `${stops} in long stops`].filter(Boolean);
  return `${over} min over the plan${parts.length ? `: ${parts.join(', ')}` : ''}.`;
}

/** "3 × 12, 12, 11 at 35 lb dumbbell" for one lift's logged sets. */
function setsText(rows, ex) {
  const reps = rows.map((r) => `${r.reps}${r.unsure ? '?' : ''}`).join(', ');
  const ws = [...new Set(rows.map((r) => r.weight))];
  const at = ex.load === 'body' ? 'bodyweight' : ws.map((w) => weightText({ load: ex.load, weight: w })).join(' / ');
  return `${rows.length} × ${reps} ${ex.load === 'band' ? 'with the' : 'at'} ${at}`;
}

/**
 * What next time brings, as a mark and a word or two: read from across the room, where nextText is the whole sentence.
 * to: 'up' heavier or harder, 'more' the same weight and more reps, 'same', 'down' lighter.
 * @param n progression.ts nextTime() @param rows today's sets of it @param planned how many sets it was to have @returns null: not done today
 */
export function nextMark(n: Loose, ex: Loose, rows: Loose[], planned: number = rows.length): {to: string, word: string}|null {
  if (!rows.length) return null;
  const load = (w) => (ex.load === 'band' ? BANDS[w] ?? 'band' : `${w} lb`);
  if (n.by === 'reps') return { to: 'up', word: `${n.reps} reps a set` };
  if (ex.climbs && n.action === 'hold') return { to: 'same', word: `${n.reps} reps a set` };
  if (n.action === 'up') return { to: 'up', word: load(n.weight) };
  if (n.action === 'max') return { reps: { to: 'more', word: `up to ${n.high} reps` }, tempo: { to: 'up', word: 'slower down' }, harder: { to: 'up', word: 'harder lift' }, set: { to: 'up', word: '1 more set' } }[n.stage] ?? { to: 'same', word: 'same' };
  if (n.why === 'missed') return { to: 'down', word: load(n.weight) };
  if (n.back) return { to: 'same', word: load(n.weight) };
  if (n.action !== 'hold') return { to: 'same', word: 'your usual' };
  const more = n.reps - Math.min(...rows.filter((r) => r.weight === n.from).map((r) => r.reps));
  return more > 0 && rows.length >= planned ? { to: 'more', word: `${more} rep${more === 1 ? '' : 's'}` } : { to: 'same', word: 'same' }; // sets left undone: no more is asked before they are done
}

/**
 * The muscles the lifts done trained, by the library's own lists: 'main', or 'helped' for one that no lift was for. A muscle no lift
 * lists isn't there: by areas, a squat lit the calves. */
function workedMuscles(lifts: {ex: string, done: number}[]): Record<string, 'main'|'helped'> {
  const did = lifts.filter((l) => l.done).map((l) => EXERCISES[l.ex]);
  return { ...Object.fromEntries(did.flatMap((ex) => ex.also.map((m) => [m, 'helped']))), ...Object.fromEntries(did.flatMap((ex) => ex.muscles.map((m) => [m, 'main']))) };
}

/**
 * @param log Session.log
 * @param t awayMs: time the page was closed, not lifted
 */
export function summarize(workout: {name?: string, items: Loose[]}, log: Loose[], kit: Loose, { startedAt, endedAt, setsPlanned, awayMs = 0 }: {startedAt: number, endedAt: number, setsPlanned: number, awayMs?: number}) {
  const work = log.filter((l) => l.kind === 'work');
  const next = nextForWorkout(workout, log, kit);
  const lifts = workout.items.map((it, k) => {
    const ex = EXERCISES[it.ex];
    const rows = work.filter((l) => l.ex === it.ex);
    const rirs = rows.map((r) => r.rir).filter((r) => r != null);
    return {
      ex: it.ex, name: ex.name, done: rows.length, planned: it.sets, low: it.low,
      sets: rows.length ? setsText(rows, ex) : 'not done',
      rir: rirs.length ? rirs.join(', ') : null,
      ...(rows.length && ex.load !== 'body' && { top: Math.max(...rows.map((r) => r.weight)), past: wentPast(rows, it, kit) }),
      reps: rows.map((r) => r.reps), unsure: rows.map((r) => Boolean(r.unsure)), last: rows.at(-1) ? { load: ex.load, weight: rows.at(-1).weight } : null, mark: nextMark(next[k], ex, rows, it.sets),
      next: next[k], nextText: nextText(next[k], { ...ex, high: it.high }),
    };
  });
  return {
    name: workout.name ?? 'Workout',
    at: startedAt,
    minutes: Math.max(1, Math.round((endedAt - startedAt - awayMs) / 60000)),
    setsDone: work.length,
    setsPlanned,
    reps: work.reduce((t, l) => t + l.reps, 0),
    upCount: next.filter((n) => n.action === 'up').length,
    downCount: next.filter((n) => n.why === 'missed').length,
    lifts,
    worked: workedMuscles(lifts),
    next,
  };
}

/** A finished workout's lifts as they are kept: what was lifted and how many sets, beside the words the page shows. top and past: the heaviest, and whether it went past the plan (limits.ts reads them).
 * left: sets not done that the next workouts may take in (carry.ts). Not written where anything was sore that day: nothing held back for it is moved, and nothing says why. */
export const sessionLifts = (sum, { sore = false }: {sore?: boolean} = {}) => sum.lifts.map(({ ex, name, done, planned, sets, nextText, top, past }) => ({ ex, name, done, sets, nextText, ...(!sore && planned > done && { left: planned - done }), ...(top != null && { top }), ...(past && { past }) }));
/** The same for a day marked done without the coach: its sets as planned, and labelled so. */
export const plannedLifts = (workout) => workout.items.map((it) => ({ ex: it.ex, name: EXERCISES[it.ex].name, done: it.sets, sets: `${it.sets} planned` }));

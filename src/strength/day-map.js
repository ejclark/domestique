/**
 * What a workout works, for the start screen: the lifter from the front and from behind with every muscle lit by its
 * sets, the lifts in order (each with its muscle, its bench and its weight on its own row), and the next seven days, today
 * first. Pure: a workout in, a view out. The body is the 3D lifter's own.
 *
 * On the body a set counts whole for a muscle the lift trains and half for one that helps (program.js weeklySets), so the light says
 * how many sets, not how hard. Only areas a row names are lit, so body and list agree. Light, not color: what the day works stands in
 * the lamp and the rest of him a step back, as in a set (../lifter3d/lifter.js LAMP). A red wash read as sunburn, and six lit islands as a face.
 */
import { benchFor } from './bench-set.js';
import { EXERCISES } from './library.js';
import { DAYS, SPLITS, nextDay, weeklySets } from './program.js';
import { moveFor } from './technique.js';
import { WEEKDAYS, dayAt, dowOf, keepsDays, planWeek } from './week-plan.js';
import { BANDS } from './library.js';

/** Muscles as the areas anyone names. */
const AREAS = { Chest: ['chest'], Back: ['back'], Shoulders: ['shoulders', 'rear-delts'], Arms: ['biceps', 'triceps'], Core: ['core'], Legs: ['quads', 'hamstrings', 'glutes', 'calves'] };

/** The pictures of the lifter's own body, a layer a muscle (day-body/README.md). */
const LAYERS = {
  front: { shoulders: 'shoulders', chest: 'chest', biceps: 'biceps', core: 'core', quads: 'quads' },
  back: { back: 'back', 'rear-delts': 'rear-delts', shoulders: 'shoulders', triceps: 'triceps', glutes: 'glutes', hamstrings: 'hamstrings', calves: 'calves' },
};

/** Sets by muscle in one workout, and how deep each is shaded: 0 to 1 against the day's most. */
export function shadesOf(workout) {
  const sets = weeklySets([workout]);
  const most = Math.max(1, ...Object.values(sets));
  return Object.fromEntries(Object.entries(sets).map(([m, n]) => [m, n / most]));
}

/** The area a lift is there for: its first muscle's. */
const areaOf = (ex) => Object.keys(AREAS).find((a) => AREAS[a].includes(EXERCISES[ex].muscles[0]));

/** Sets by area, most first: each set once, under what its lift is there for, so they add up to the day's. @returns {{name: string, sets: number, of: number}[]} of: against the day's most, 0 to 1 */
export function areasOf(workout) {
  const count = (a) => workout.items.reduce((t, { ex, sets }) => t + (areaOf(ex) === a ? sets : 0), 0);
  const all = Object.keys(AREAS).map((name) => ({ name, sets: count(name) })).filter((a) => a.sets > 0).sort((a, b) => b.sets - a.sets);
  return all.map((a) => ({ ...a, of: a.sets / all[0].sets }));
}

/** The lifter from the front and from behind, today's muscles lit, as HTML. */
export function dayBodyHtml(workout) {
  const listed = areasOf(workout).flatMap((a) => AREAS[a.name]);
  const deep = Object.fromEntries(Object.entries(shadesOf(workout)).filter(([m]) => listed.includes(m))); // lit and listed are the same: a muscle that only helps, with no line of its own, stays dark
  const at = (f) => new URL(`./day-body/${f}.webp`, import.meta.url).href;
  const words = `Works ${areasOf(workout).map((a) => a.name.toLowerCase()).join(', ')}, most first.`;
  const side = (view) => `<span class="st-day-fig"><img src="${at(view)}" alt="" width="536" height="1155"><i class="st-day-head" style="--lit:url(${at(view)})"></i>${Object.entries(LAYERS[view]).filter(([m]) => deep[m] > 0).map(([m, f]) => `<i data-m="${m}" style="--deep:${deep[m].toFixed(2)};--lit:url(${at(view)});--mask:url(${at(`${view}-${f}`)})"></i>`).join('')}</span>`;
  return `<div class="st-day-body" role="img" aria-label="${words}">${side('front')}${side('back')}</div>`;
}

/** The weight in the parts a row draws apart: the number, its unit, and what the number is of. */
function weightOf({ load, side }, w) {
  if (load === 'body') return { n: '', unit: '', of: 'no weight' };
  if (load === 'band') return { n: '', unit: '', of: BANDS[w] ?? 'band' };
  const of = { each: 'each hand', one: side ? '' : 'one dumbbell', ez: 'with the EZ bar', plates: 'of plates' }[load] ?? 'on the bar';
  return { n: String(w), unit: 'lb', of };
}

/** Every lift of the day as one row: its short name, the area it is there for, sets × reps, the weight, and the bench it needs (degrees from flat, or null). */
export const liftRowsOf = (workout) => workout.items.map((it) => {
  const ex = EXERCISES[it.ex];
  return { id: it.ex, name: moveFor(it.ex)?.short ?? ex.name.replace(/ \(.*\)$/, ''), area: areaOf(it.ex).toLowerCase(), sets: `${it.sets} × ${it.low}-${it.high}${ex.side ? ' each side' : ''}`, weight: weightOf(ex, it.weight), bench: benchFor(it.ex)?.back ?? null };
});

/** The bench as it stands for a lift, small enough for a line of text. @param {number} back degrees from flat */
export function benchIcon(back) {
  const a = (back * Math.PI) / 180;
  const y = back ? 22 : 16;
  const pad = back ? `M20 ${y}H58M18 ${y}L${(18 - 17 * Math.cos(a)).toFixed(1)} ${(y - 17 * Math.sin(a)).toFixed(1)}` : `M7 ${y}H57`;
  return `<svg class="st-day-bench" viewBox="0 0 64 36" role="img" aria-label="${back ? `bench up to ${back} degrees` : 'bench flat'}"><path d="${pad}" stroke-width="5"/><path d="M${back ? 26 : 16} ${y + 2}V34M${back ? 52 : 48} ${y + 2}V34" stroke-width="3.5"/></svg>`;
}

/**
 * Today and the six days after it. A split that keeps to a calendar asks week-plan.js, the others their suggested week.
 * @param {{days: number, sessions: object[], planAt: number, now: number}} s @param {string|null} pick the workout on the screen: today's, when the plan has none
 */
export function sevenDays(s, pick = null) {
  const cells = keepsDays(s.days) ? [...planWeek(s).cells, ...planWeek({ ...s, now: dayAt(s.now, 7 - dowOf(s.now)) }).cells] : null;
  const { days, week } = SPLITS[s.days];
  let turn = days.indexOf(days.includes(pick) ? pick : nextDay(s.days, s.sessions)) + (days.includes(pick) ? 1 : 0);
  return Array.from({ length: 7 }, (_, n) => {
    const at = dayAt(s.now, n);
    const cell = cells?.find((c) => c.at === at);
    const suggested = () => (n && week.includes(WEEKDAYS[dowOf(at)]) ? days[turn++ % days.length] : null);
    const planned = cells ? (['plan', 'done'].includes(cell?.state) ? cell.id : null) : suggested();
    const id = !n && pick && (!cells || DAYS[pick]?.outside) ? pick : planned;
    return { day: n ? WEEKDAYS[dowOf(at)] : 'Today', id, name: id ? DAYS[id]?.name ?? 'Done' : '', /* a day only a newer version knows, lifted on another device */ done: cell?.state === 'done' };
  });
}

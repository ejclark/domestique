/**
 * The program: which lifts on which day, sets x rep range, starting weights,
 * for the home kit in library.ts. It replaces the old generic templates as
 * the page's default.
 *
 * Shape (brief strength-home.md section 3): about 10 hard sets per muscle a
 * week (weekly-sets), counting a set that trains a muscle indirectly (rows
 * for biceps) as half (indirect-half); frequency is how the sets fit into
 * short sessions (frequency). Each day is antagonist supersets, push with
 * pull (superset-pairs), main lifts first. Days per week is a setting: 3 full-body days is
 * the default, 2 full-body or 4 upper/lower are the variants, so answering
 * "how many days" only changes the setting.
 *
 * Variety: the main lifts stay all block long so they can climb; one
 * accessory per muscle swaps every 5 weeks (variation). Phase Build or Lean
 * out keeps the same lifts and volume (lean-phase); only the line changes.
 * Short on time: drop the last pairs, keep the main lifts (short-day).
 */
import { DEFAULT_KIT, EXERCISES, SAFE_ALONE, atOrBelow, fitKit } from './library.ts';
import { buildSteps } from './planner.ts';
import { planMin } from './pace.ts';
import { liftDay, mondayOf } from '../day.ts';

/** A day of the plan, and what sets it apart. */
type Day = {id: string, name: string, focus: string, items: ReturnType<typeof S>[], straight?: boolean, outside?: boolean, brisk?: boolean};
/** A program slot: lift, sets, rep range, starting weight guess. Target reps start mid-range. */
const S = (ex, sets, low, high, weight, more: {alt?: string, keep?: boolean, light?: boolean, reps?: number, warm?: number} = {}) => ({ ex, sets, low, high, reps: low + Math.round((high - low) / 2), weight, guess: true, ...more });

/**
 * Lifts start at the easier version where a beginner learns faster alone
 * (split squat with both feet down, dumbbell RDL and hip thrust, kickbacks);
 * each one's `harder` lift comes next on the ceiling ladder (owner, Dec 19).
 * Starting weights are first-session guesses for someone still learning the
 * lifts (the coach's round 3 review, Dec 19): light enough to learn the
 * pattern with 2-3 reps in the tank; the adjust rule climbs from set 1.
 */
export const DAYS: Record<string, Day> = {
  f3a: { id: 'f3a', name: 'Day A', focus: 'Split squat, bench, row', items: [
    S('split-squat', 3, 8, 12, 10), S('row', 3, 8, 12, 20),
    S('db-bench', 3, 8, 12, 20), S('rdl', 3, 8, 12, 15),
    S('leg-extension', 3, 12, 15, 10), S('ez-curl', 3, 10, 12, 30),
    S('lateral-raise', 2, 12, 20, 5), S('band-pull-apart', 2, 15, 20, 1),
  ] },
  f3b: { id: 'f3b', name: 'Day B', focus: 'Hip thrust, incline press, shoulders', items: [
    S('db-hip-thrust', 3, 8, 12, 25), S('cs-row', 3, 8, 12, 20),
    S('incline-press', 3, 8, 12, 15), S('leg-curl', 3, 10, 15, 5),
    S('goblet-squat', 3, 10, 15, 25), S('seated-ohp', 3, 8, 12, 15),
    S('kickback', 2, 10, 15, 5), S('face-pull', 2, 15, 20, 1),
  ] },
  f3c: { id: 'f3c', name: 'Day C', focus: 'Lunge, row, bench, arms', items: [
    S('reverse-lunge', 3, 8, 12, 10), S('row', 3, 8, 12, 20), // r8: 10 lb each hand, like the split squat
    S('db-bench', 3, 8, 12, 20), S('sl-rdl', 3, 10, 12, 15),
    S('leg-extension', 2, 15, 20, 10), S('hammer-curl', 3, 10, 12, 12.5),
    S('lateral-raise', 3, 12, 20, 5), S('triceps', 2, 10, 15, 8),
  ] },
  f2a: { id: 'f2a', name: 'Day A', focus: 'Split squat, bench, row', items: [
    S('split-squat', 4, 8, 12, 10), S('row', 4, 8, 12, 20),
    S('db-bench', 4, 8, 12, 20), S('rdl', 4, 8, 12, 15),
    S('leg-extension', 3, 12, 15, 10), S('ez-curl', 3, 10, 12, 30),
    S('lateral-raise', 3, 12, 20, 5), S('triceps', 3, 10, 15, 8),
  ] },
  f2b: { id: 'f2b', name: 'Day B', focus: 'Hip thrust, incline press, shoulders', items: [
    S('db-hip-thrust', 4, 8, 12, 25), S('cs-row', 4, 8, 12, 20),
    S('incline-press', 4, 8, 12, 15), S('leg-curl', 3, 10, 15, 5),
    S('goblet-squat', 3, 10, 15, 25), S('seated-ohp', 3, 8, 12, 15),
    S('hammer-curl', 3, 10, 12, 12.5), S('face-pull', 3, 15, 20, 1),
  ] },
  // Four short days (30 to 60 minutes each, the owner's range; made-up lifters hear 23 to 45): chest and arms first. Each is named for what is lifted most; its first word is all the week strip has room for.
  // brisk: a small lift done alone rests a minute between its sets (planner.ts). Curls and rows are palms facing or palms up. A pair
  // never moves the bench: flat all of the bench day and the hips day, two notches along the way on the incline day, the leg attachment on the thigh day only.
  u4a: { id: 'u4a', name: 'Bench and rows', focus: 'Chest, back, arms', brisk: true, items: [
    S('db-bench', 4, 8, 12, 20), S('row', 4, 8, 12, 20),
    S('close-press', 4, 10, 12, 12.5), S('hammer-curl', 4, 10, 12, 12.5),
    S('lateral-raise', 3, 12, 20, 5),
  ] },
  l4a: { id: 'l4a', name: 'Thighs and calves', focus: 'Squat, leg curl and extension', brisk: true, items: [
    S('db-squat', 3, 8, 12, 15), S('leg-curl', 3, 10, 15, 5, { alt: 'sl-rdl' }),
    S('rdl', 3, 8, 12, 15), S('leg-extension', 3, 12, 15, 10),
    S('calf-raise', 3, 10, 15, 20),
  ] },
  u4b: { id: 'u4b', name: 'Incline and curls', focus: 'Incline press, curls, back', brisk: true, items: [
    S('incline-press', 4, 8, 12, 15), S('curl', 4, 10, 12, 12.5),
    S('cs-row', 4, 8, 12, 20), S('lateral-raise', 3, 12, 20, 5, { keep: true }), // the bench day's swaps; one side at a time twice a week is too long
    S('triceps', 3, 10, 15, 8), S('band-pull-apart', 2, 15, 20, 1),
  ] },
  l4b: { id: 'l4b', name: 'Hips and core', focus: 'Hip thrust, lunge, core', brisk: true, items: [
    S('db-hip-thrust', 4, 8, 12, 25), S('calf-raise', 2, 10, 15, 20),
    S('reverse-lunge', 3, 8, 12, 10), S('reverse-crunch', 3, 8, 15, 0),
    S('sl-rdl', 3, 10, 12, 15),
  ] },
};

/**
 * Lifts a piece of gear brings into a day once it is there: `put` goes in first, while they are fresh, in place of `instead` where it names a
 * lift. Without that piece the day is as written above. One line a day and piece, so the next piece of gear joins here too.
 * Pull-ups: four short sets well under the most they can (pull-up-start), palms away at shoulder width (teaching/pulls.ts pull-up-grip); the row
 * stays on the bench day, since rows work the middle of the back harder (rows-and-pull-ups). A rep a set more each time all land (rep-climb).
 */
const PULL_UPS = S('pull-up', 4, 3, 10, 0, { reps: 3, keep: true });
export const JOINS = [
  { kit: 'pullbar', day: 'u4a', put: PULL_UPS, less: { 'hammer-curl': 2 } }, // the pull-ups work the same arms: the day keeps its length, the arms their week (tools/season)
  { kit: 'pullbar', day: 'u4b', put: PULL_UPS, instead: 'cs-row' },
  { kit: 'pullbar', day: 'f3b', put: PULL_UPS, instead: 'cs-row' },
  { kit: 'pullbar', day: 'f2b', put: PULL_UPS, instead: 'cs-row' },
];
/** A day's lifts with what their gear brings in. */
export const joined = (day: {id: string, items: Loose[]}, kit: Loose) => JOINS.filter((j) => j.day === day.id && kit[j.kit]).reduce((items, j) => [j.put, ...items.filter((it) => it.ex !== j.instead).map((it) => (j.less?.[it.ex] ? { ...it, sets: it.sets - j.less[it.ex] } : it))], day.items);

/**
 * A day outside the week, for a first lift or the first one back: few lifts, one at a time. It opens with the one that
 * needs no gear, so Start is the only thing between the lifter and the first rep; then the order moves the bench and the
 * dials least (flat, then the incline; one dial change; warm-up and curls with the fixed dumbbells). Nothing needs the bar
 * or a hard grip. warm: one light set before this lift, lb; light: stays at its weight today, however easy it feels.
 */
DAYS.easy = { id: 'easy', name: 'Easy day', focus: 'Full body, mostly chest and arms', straight: true, outside: true, items: [
  S('bodyweight-squat', 3, 10, 15, 0), S('db-bench', 3, 8, 12, 20, { warm: 8 }),
  S('row', 2, 8, 12, 15, { light: true }), S('incline-press', 3, 8, 12, 15),
  S('curl', 2, 10, 15, 8, { light: true }),
] };
/** Its place in the address: strength.html?look=easy. */
export const EASY = 'easy';

/**
 * The bonus for a day with no workout: core, shoulders, calves in about 20 minutes. No bench and no dials, so there is nothing
 * to set up. Never "next" and never missed.
 */
DAYS.bonus = { id: 'bonus', name: 'Bonus', focus: 'Core, shoulders, calves', outside: true, items: [
  S('dead-bug', 2, 8, 12, 0), S('lateral-raise', 3, 12, 20, 5),
  S('reverse-crunch', 2, 8, 15, 0), S('calf-raise-bw', 2, 12, 20, 0),
] };
export const BONUS = 'bonus';
/** Days outside the week: picked by hand or offered, not in any split. */
const OUTSIDE = [EASY, BONUS];
/** This long without a lift and the start screen offers the easy day first (our own rule, not a sourced one). */
export const AWAY_DAYS = 14;

/** Did a saved workout do its day: one stopped before half its sets leaves the day still to do, unless that would push another one out of the week (`joined`, week-plan.ts). */
export const didDay = (s) => Boolean(s.joined) || !(s.setsPlanned && s.setsDone < s.setsPlanned / 2);
/** A saved workout's name as the day is called now: the four days were Upper 1 to Lower 2 before. Any other name stays as it was saved. */
export const nameNow = (s) => (/^(Upper|Lower) [12]$/.test(s.name ?? '') ? DAYS[s.dayId]?.name ?? s.name : s.name);
/** Days of lifting from one moment to another, so a morning five minutes earlier is not a day less. */
const daysBetween = (a, b) => Math.round((liftDay(b) - liftDay(a)) / 86400000);
/** Long enough between two workouts to start easy again. */
export const isAway = (a, b) => daysBetween(a, b) >= AWAY_DAYS;
/** One lift's worth of sets: fewer is a workout opened and barely touched. */
const A_LIFT = 3;
/** No lift done in the last two weeks. One put down after a lift or two leaves its day to do (didDay), but whoever did it has lifted. */
export const longAway = (sessions, now) => !sessions.some((s) => (didDay(s) || s.setsDone >= A_LIFT) && !isAway(s.at, now));

/**
 * Days per week: which days, in order, and a suggested week that keeps a day between hard leg work. A split with `on` keeps
 * to a calendar (week-plan.ts): the weekday each day is planned for (0 = Monday), and in `by` the last weekday it may slide
 * to, so the next week's first upper day never comes the day after this week's last one. `ease`: it starts lighter (build-up.ts).
 */
export const SPLITS = {
  3: { days: ['f3a', 'f3b', 'f3c'], week: ['Mon', 'Wed', 'Fri'], label: '3 days, full body' },
  2: { days: ['f2a', 'f2b'], week: ['Mon', 'Thu'], label: '2 days, full body' },
  4: { days: ['u4a', 'l4a', 'u4b', 'l4b'], week: ['Mon', 'Tue', 'Thu', 'Fri'], label: '4 days, upper and lower', on: [0, 1, 3, 4], by: [5, 6, 5, 6], ease: true },
};

export const DEFAULT_DAYS = 3;

/** Weeks per block before the accessories swap (variation: keep lifts 4 to 8 weeks, then swap one per muscle). */
export const BLOCK_WEEKS = 5;
/** The most sets of one lift in a day (progression.ts CEILING). */
const MOST_SETS = 5;

/** Block 2 accessory swaps: one per muscle; main lifts stay. [lift, starting weight guess]. */
export const ROTATION = {
  'ez-curl': ['incline-curl', 20],
  'hammer-curl': ['curl', 12.5],
  curl: ['hammer-curl', 12.5],
  'lateral-raise': ['lean-lateral-raise', 5],
  'skull-crusher': ['close-press', 35],
  triceps: ['kickback', 5],
  'face-pull': ['rear-delt-fly', 8],
};

/** With a preacher pad, block 2's hammer curl becomes a preacher curl instead. */
const PREACHER = ['preacher-curl', 40];

/** Build now, Lean out later: same lifts, same sets; one line says why (lean-phase). */
export const PHASES = {
  build: { id: 'build', name: 'Build', line: 'Build: the weight goes up each time you get all the reps.' },
  lean: { id: 'lean', name: 'Lean out', line: 'Lean out: same lifts, same sets and reps, keep pushing the weights. The training is what holds the muscle while you eat less.' },
};

/** Program week (1 on the start day) and where it sits in the 5-week block. */
export function weekInfo(startAt, now) {
  const week = Math.max(1, Math.floor((now - startAt) / (7 * 86400000)) + 1);
  const block = Math.floor((week - 1) / BLOCK_WEEKS) + 1;
  const inBlock = ((week - 1) % BLOCK_WEEKS) + 1;
  return { week, block, inBlock, swapWeek: block * BLOCK_WEEKS + 1 };
}

/** The day the blocks are counted from: a split that keeps to a calendar counts from the Monday of its own first week, so lifts change between two weeks and never inside one. */
export const blockStart = (s) => (SPLITS[s.days].on ? mondayOf(s.planAt ?? s.startAt) : s.startAt);

/** The lift that fills a slot this block. */
export function rotate(ex, block, kit) {
  if (block % 2 === 1) return ex;
  if (ex === 'hammer-curl' && kit.preacher && kit.ezbar) return PREACHER[0];
  return ROTATION[ex]?.[0] ?? ex;
}

const rotationStart = (ex, block, kit) => {
  if (block % 2 === 1) return null;
  if (ex === 'hammer-curl' && kit.preacher && kit.ezbar) return PREACHER[1];
  return ROTATION[ex]?.[1] ?? null;
};

/** For a lift not done yet, the lift whose real weight says most about it: the same movement, the same dumbbells. */
const LIKE = { 'close-press': 'db-bench', 'incline-press': 'db-bench', 'db-bench': 'incline-press', 'hammer-curl': 'curl', curl: 'hammer-curl', 'cs-row': 'row', row: 'cs-row', 'reverse-lunge': 'split-squat', 'sl-rdl': 'rdl', 'db-squat': 'goblet-squat', 'goblet-squat': 'db-squat' };
/**
 * Further off, a smaller muscle or a harder balance: a told weight moves these too, never past MOST. No kickback: a press says little about it,
 * and it starts at the lightest dumbbell, from where its first set finds the weight the same day.
 */
const NEAR = { 'seated-ohp': 'db-bench', triceps: 'db-bench', 'lateral-raise': 'db-bench', 'sl-rdl': 'rdl', 'db-hip-thrust': 'rdl', 'goblet-squat': 'split-squat', 'db-squat': 'split-squat', 'ez-curl': 'curl' };
/** The lifts worth asking about before the first workout (usual-ui.ts): each says something about others. */
export const ASKED = ['db-bench', 'incline-press', 'row', 'curl', 'split-squat', 'rdl'];
/** The program's own start for each lift. */
export const START = Object.fromEntries(Object.values(DAYS).filter((d) => !d.outside).flatMap((d) => d.items.map((it) => [it.ex, it.weight])));
/** A start is never raised past this much of the program's own (our own rule): too light costs a set, too heavy a shoulder. */
export const MOST = 1.5;

/**
 * A first weight from what they say they usually lift (store.ts, usual): that lift at just that, its near ones as far from the
 * program's start as it is. A lift that is light on purpose (an easy day) moves only by its own kind, and stays as much lighter.
 * @param told lb, by lift
 */
function startTold(it: {ex: string, weight: number, light?: boolean}, told: Record<string, number>, kit) {
  const { ex } = it;
  if (!START[ex] || !['each', 'one', 'ez'].includes(EXERCISES[ex].load)) return null;
  const at = (weight, more) => ({ weight: atOrBelow(EXERCISES[ex], kit, weight), ...more });
  if (told[ex]) return at(it.light ? (told[ex] * it.weight) / START[ex] : told[ex], { told: true, by: 'said' });
  const like = told[LIKE[ex]] ? LIKE[ex] : null;
  if (like && NEAR[ex] !== like) return at((it.weight * told[like]) / START[like], { like });
  const near = NEAR[ex];
  return !it.light && told[near] ? at(it.weight * Math.min(MOST, told[near] / START[near]), { like: near }) : null;
}

/** A first weight worked out from what was really lifted: as far from the program's start as the lift nearest to it is. Null when that one is a guess too. */
function startLike(ex, weight, lifts, kit) {
  const like = LIKE[ex];
  const did = lifts[like];
  if (!did?.weight || (did.guess !== false && !did.wasLight)) return null;
  return { weight: atOrBelow(EXERCISES[ex], kit, weight * Math.min(MOST, did.weight / START[like])), like };
}

/**
 * One day as a workout to do: the slot's lift for this block, any lift that
 * moved to a harder variant (lifts[ex].to), the lifter's own numbers for it
 * (lifts[ex]) or, before it has any, a start from its nearest lift. A lift the kit can't do is swapped; the one that stands in
 * keeps numbers of its own like any other, and only until it has some is its weight worked out from the lift it stands in for.
 * @param o
 *   told: what they say they usually lift; fresh: the ones of those not lifted since they said so, which win over an older saved weight
 */
export function resolveDay(dayId: string, { kit, block = 1, lifts = {}, told = {}, fresh = told }: {kit: Loose, block?: number, lifts?: Record<string, Loose>, told?: Record<string, number>, fresh?: Record<string, number>}) {
  const day = DAYS[dayId];
  if (day.outside) block = 1; // chosen for its gear, so nothing swaps
  const items = joined(day, kit).map((slot) => {
    let ex = slot.keep ? slot.ex : rotate(slot.ex, block, kit);
    const start = slot.keep ? null : rotationStart(slot.ex, block, kit);
    for (let hops = 0; SAFE_ALONE[lifts[ex]?.to] && hops < 3; hops++) ex = lifts[ex].to; // one saved before a step was found unsafe is not followed
    const base: {ex: string, slot: string, weight?: number, warm?: number} = { ...slot, ex, slot: slot.ex };
    if (start != null && ex !== slot.ex) base.weight = start;
    return withKit(base, day, { kit, lifts, told, fresh });
  });
  return { id: day.id, name: day.name, focus: day.focus, ...(day.straight && { straight: true }), ...(day.brisk && { brisk: true }), items };
}

/** The lift itself, or the one that stands in where the kit can't do it: that one goes by its own numbers once it has some, as every lift does. */
function withKit(base: {ex: string, weight?: number}, day: {id: string, outside?: boolean}, numbers: {kit: Partial<typeof DEFAULT_KIT>, lifts: Record<string, {guess?: boolean}>, told: Record<string, number>, fresh: Record<string, number>}) {
  const it = fitKit(withNumbers(base, day, numbers), numbers.kit), own = it.swappedFrom && numbers.lifts[it.ex];
  return own && !own.guess ? withNumbers({ ...base, ex: it.ex, weight: it.weight, swappedFrom: it.swappedFrom }, day, numbers) : it;
}

/** A lift of the day with the lifter's own numbers for it, or its best first guess. */
export function withNumbers(base, day, { kit, lifts, told, fresh }) {
  const { ex } = base;
  const mine = lifts[ex];
  const said = !mine || (!mine.own && (mine.wasLight || mine.guess || fresh[ex])) ? startTold(base, told, kit) : null; // set by hand on the day's list: that number, on a light day too
  if (said && (!mine || fresh[ex] || said.weight > mine.weight)) return { ...base, ...said };
  if (!mine) return { ...base, ...(day.outside ? null : startLike(ex, base.weight, lifts, kit)) };
  const high = Math.max(base.high, mine.high ?? 0);
  const sets = day.id === BONUS ? base.sets : Math.min(MOST_SETS, base.sets + (mine.addSets ?? 0)); // the bonus stays short, and no lift goes over five
  const reps = Math.min(high, Math.max(base.low, mine.reps ?? base.reps));
  const begin = mine.start ? { weight: Math.min(mine.start, mine.weight), guess: true, last: 'harder', had: mine.weight } : null; // moved up to it: the saved weight may be from long ago, so it is begun at the lighter
  const light = !mine.guess && !mine.start && mine.day && mine.day < mine.weight ? { weight: mine.day, usual: mine.weight } : null; // lighter for this one workout, by their own hand (tile-weight.ts)
  return { ...base, weight: EXERCISES[ex].fixedOnly ? atOrBelow(EXERCISES[ex], kit, mine.weight ?? base.weight) : mine.weight ?? base.weight, reps, high, sets, ...(day.id === BONUS && { fixedSets: true }), slotHigh: base.high, tempo: Boolean(mine.tempo), guess: Boolean(mine.guess), last: mine.last, addSets: mine.addSets, ...(mine.wasLight && mine.weight < base.weight && { wasLight: true }), ...begin, ...light };
}

/** Is it a workout of this plan, or one beside every plan? */
export const isIn = (id: string, days: number) => OUTSIDE.includes(id) || (SPLITS[days]?.days ?? []).includes(id);

/**
 * A workout named in the page's address (?look=a, ?look=B, ?look=f3a) as a day id of
 * the current split, or null: a link that opens on a look at it (Dec 20: the
 * owner opened the page to try Day A and saw Day B). The old ?day= is no longer heard: the Today page wrote it
 * into every way in, and an old one, kept in the browser, opened on a workout already done (Dec 31).
 */
export function dayFromQuery(search, days) {
  const v = new URLSearchParams(search ?? '').get('look')?.trim().toLowerCase();
  if (!v) return null;
  if (OUTSIDE.includes(v)) return v;
  const order = SPLITS[days]?.days ?? [];
  if (order.includes(v)) return v;
  const k = v.length === 1 ? v.charCodeAt(0) - 97 : -1;
  return k >= 0 && k < order.length ? order[k] : null;
}

/** Which day is next: the one after the last session done in this split, else the first. */
export function nextDay(days, sessions = []) {
  const order = SPLITS[days].days;
  const last = sessions.find((s) => order.includes(s.dayId) && didDay(s));
  if (!last) return order[0];
  return order[(order.indexOf(last.dayId) + 1) % order.length];
}

/**
 * Hard sets per muscle in a week of workouts: a set counts 1 for each muscle
 * the lift trains directly and half for each it trains indirectly (indirect-half).
 */
export function weeklySets(workouts) {
  const out: Loose = {};
  for (const w of workouts) {
    for (const it of w.items) {
      const ex = EXERCISES[it.ex];
      for (const m of ex.muscles) out[m] = (out[m] ?? 0) + it.sets;
      for (const m of ex.also) out[m] = (out[m] ?? 0) + it.sets / 2;
    }
  }
  return out;
}

/** The muscles the weekly-sets line reports, in body order. */
export const MUSCLES = ['quads', 'hamstrings', 'glutes', 'chest', 'back', 'shoulders', 'rear-delts', 'biceps', 'triceps'];

/** A short day, minutes: our own, about half an hour by the one sum for how long (pace.ts), and a minute over is still that. */
export const SHORT_MIN = 30;
const OVER_MIN = 1;

/**
 * A shorter version of a day for a short window (short-day): drop the last
 * superset pairs until it fits (a fourth set goes before a lift does), then take main lifts to 2 sets if it still
 * doesn't. Main lifts always stay. Returns what was dropped, for the screen.
 * */
export function fitMinutes(workout: {items: Loose[]; brisk?: boolean}, minutes: number, kit: Loose) {
  let items = workout.items.slice();
  const dropped = [];
  const fits = (its) => planMin(buildSteps({ brisk: workout.brisk, items: its }, { superset: true, kit })) <= minutes + OVER_MIN;
  const three = (its) => its.map((it) => ({ ...it, sets: Math.min(it.sets, 3) }));
  while (items.length > 2 && !fits(items)) {
    if (fits(three(items))) { items = three(items); break; } // four sets of a lift: a set less of each before a lift goes
    const cut = Math.max(2, items.length - (items.length % 2 ? 1 : 2));
    dropped.unshift(...items.splice(cut).map((it) => it.ex));
  }
  if (!fits(items)) items = items.map((it) => ({ ...it, sets: Math.min(it.sets, 2) }));
  return { ...workout, items, short: true, dropped };
}

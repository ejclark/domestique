/**
 * Screen states as plain view models, so the page draws them and the blind
 * lifter batch reads the very same words (toText). No DOM here.
 *
 * The start screen is today first (picture first, text second), all of it
 * on one screen of a laptop: what today is, how long, what to get out, and
 * Start; beside it every lift of the day, a picture and its numbers each.
 * A day with nothing to do says so and shows the next workout. Progress,
 * the week, settings and the body map are four rows under it.
 * Weights are said to be guesses once, with the program's own rule for
 * adjusting after set 1 (no source in sources.ts covers in-session
 * adjustment, so it is labelled as ours).
 */
import { EXERCISES, isFixed, platesText, hornText } from './library.ts';
import { moveFor } from './technique.ts';
import { ownPace, planMin, supersetSaves } from './pace.ts';
import { atOwnPace } from './teach.ts';
import { spentLine } from './summary.ts';
import { thumbLabel, LOAD_RULE } from './card.ts';
import { benchSays } from './bench-set.ts';
import { showsOf } from './how-show.ts';
import { buildSteps, groups, restText, workSets, PAIR_MOVE } from './planner.ts';
import { DAYS, EASY, BONUS, blockStart, didDay, longAway, SPLITS, PHASES, MUSCLES, weekInfo, nextDay, weeklySets, fitMinutes, SHORT_MIN } from './program.ts';
import { EASE_WEEKS, buildUpLine, buildWeek, dayPlan, effortOf, isEased } from './build-up.ts';
import { bigName, daysBehind, startWeek, type Cell, type Extra, type Row } from './start-week.ts';
import { cameFrom, carryOver } from './carry.ts';
import { keepsDays, planWeek, nextUp, missedDay, missWords, missAnswer, whenWord, whoseDay, todayWord, longDay, REASONS, DID, SKIP, WEEKDAYS, nextSeven, sevenWith } from './week-plan.ts';
import { areaWord } from './areas.ts';
import { localDay, liftDay, dayAt, mondayOf, dowOf, noonOf } from '../day.ts';
import { sameLine, targetText, rirText, nextSetText, restWhy, minLeft, clock, weightText, startText } from './words.ts';
import { settingsScreen, weekScreen } from './week-view.ts';

/** A how-to page's pictures in words (toText). */
const SHOWN = { pair: 'right beside wrong', rep: 'the lift', in: 'getting into it', close: 'the lift from close by', wrong: 'the mistake to avoid' };
export const RIR_OPTIONS = ['0', '1', '2', '3', '4+'];
export const RIR_HINT = 'Most people guess about one rep low.';
/** The switches in Plan settings that are about the workout itself: what each does. */
export const SWITCHES = {
  warm: ['Warm-up first', 'Offers two easy minutes before the first lift. You can always skip it.'],
  count: ['Count my reps', 'The figure on the screen lifts with you and keeps the count.'],
  listen: ['Gym buddy', 'Runs your sets by voice and talks with you between them.'],
  sends: ['Keep what I say', 'If you’re signed in, sends what you say to the coach, and each workout’s report when it ends, to your private account. Whoever builds this app reads it there. Nothing is public.'],
  watch: ['Garmin watch', 'Reminds you to start it. Its reps then come in by themselves, through intervals.icu.'],
};
/** The switch that makes every workout from now on shorter: it stays on, so its name must not sound like today's. */
export const SHORTER = 'Shorter workouts';

export const effortLine = ([low, high]: number[] = [2, 3]) => `How hard: stop each set while you could still do ${low} to ${high} more good reps, on every lift. Most people guess about one rep low.`;
export const EFFORT_LINE = effortLine();
export const RULE_LINES = [
  'Each lift has a rep range, 8 to 12 for many. The number on its card is what to aim for today, inside that range.',
  'Going up: when every set reaches the top of the range at that effort, use the next weight you have (the usual adjustable dumbbells go up 2.5 lb to 25, then 5 lb) and start again at the bottom of the range.',
  'Otherwise keep the weight and get one more rep.',
];
export const CEILING_LINE = 'At your heaviest dumbbells or a full bar, it never just stalls: first the range goes to 20 reps, then you lower over 3 seconds, then the lift moves to a harder version (1½ reps, or the EZ bar); presses and rows get one more set instead, since a heavy bar isn’t safe there alone.';

/** The program's own rule for a guessed weight, after set 1 (P-37): not from a study. In the one number a card shows, not the range behind it. */
export const ADJUST_RULE = 'did all the reps with plenty to spare? One step heavier next set. Fell well short? One step lighter.';
const STEP = 'A step is the next dumbbell setting, or a pair of 2.5s (+5 lb) on a bar. The program\'s own rule, not from a study.';
export const GUESS_LINE = `How heavy: weights are starting guesses. After set 1: ${ADJUST_RULE} ${STEP}`;
export const SOME_GUESS_LINE = `How heavy: weights marked "a guess" are starting guesses. After set 1: ${ADJUST_RULE} ${STEP}`;

/** Is this lift's weight a guess the lifter should check (bodyweight, bands and lifts with a history aside)? */
const isGuess = (it) => Boolean(it.guess) && !it.told && !it.known && !['body', 'band'].includes(EXERCISES[it.ex].load);
/** The day with every lift the coach has seen done marked known. A day marked done by hand kept no weight, so it says nothing. */
function withHistory(workout, sessions) {
  const seen = new Set(sessions.filter((x) => x.coached !== false).flatMap((x) => (x.lifts ?? []).filter((l) => l.done !== 0).map((l) => l.ex)));
  return { ...workout, items: workout.items.map((it) => (seen.has(it.ex) ? { ...it, known: true } : it)) };
}

/** The weight a lift is set to, with how to load it when that isn't obvious. */
export function loadText(it, kit) {
  const ex = EXERCISES[it.ex];
  const w = weightText({ load: ex.load, weight: it.weight });
  if (ex.load === 'ez') {
    const plates = platesText(it.weight, kit);
    const bar = `bar (about ${kit.ezBar ?? 20} lb, an estimate)`;
    return `${w}: ${plates === 'empty bar' ? `the empty ${bar}` : `${bar} + ${plates ?? 'plates your set can\'t make: pick the nearest'}`}`;
  }
  if (ex.load === 'plates') return `${w}: ${hornText(it.weight, kit) ?? 'plates your set can\'t make: pick the nearest'}`;
  return w;
}

/**
 * One lift as a line of the plain list. markGuess: some lifts are guesses
 * and some aren't, so the guessed ones say "guess" (when all are, the
 * header line says it once instead).
 */
/**
 * The start line with the plan's sets and reps (round 10: picture-only riders
 * asked "how many reps?"): "Start: 15 lb each hand · 3 × 8-12", and for an
 * EZ-bar start the reps go before the plates so the plates can split onto the
 * caption: "Start: 30 lb total · 3 × 10-12 (20 lb bar + 5 each side)".
 */
export function withReps(start, reps) {
  const i = start.indexOf(' (');
  return i > 0 && start.endsWith(')') ? `${start.slice(0, i)} · ${reps}${start.slice(i)}` : `${start} · ${reps}`;
}

export function liftLine(it, kit, { markGuess = false }: { markGuess?: boolean } = {}) {
  const ex = EXERCISES[it.ex];
  const each = ex.side ? ' each side' : '';
  const line = `${it.sets} × ${it.low}-${it.high}${each} (aim ${it.reps}) · ${loadText(it, kit)}`;
  const notes = []; // each with the word or two its tile has room for: a line more in one tile and every row beside it stands uneven (Eric, Dec 27)
  const say = (note, brief = '') => notes.push({ note, brief });
  if (it.tempo) say('lower over 3 s', 'lower over 3 s');
  if (it.swappedFrom === 'leg-curl') say('leg curl instead if your leg attachment has it: tick it in Your gear');
  else if (it.swappedFrom) say(`instead of ${EXERCISES[it.swappedFrom].name} (not in your gear)`);
  if (it.made) say(`${it.made.weight} lb isn't in your gear: this is the nearest, with more reps`, 'nearest weight');
  if (it.usual > it.weight && it.last !== 'light') say(`lighter this time, back to ${it.usual} lb after`, `${it.usual} next time`);
  else if (it.last === 'light' && !it.usual && !it.asIs && !it.guess) say('back to your weight: last time was light', 'back to yours');
  else if (it.had > it.weight) say(`the harder version, begun lighter: you had ${it.had} lb`, `you had ${it.had}`);
  else if (it.last === 'harder') say('new: the harder version, weight is a guess', 'new: harder');
  else if (it.told) say('from what you usually lift');
  else if (it.wasLight) say("light on your easy day: go up if it's easy", 'light last time');
  else if (markGuess && isGuess(it)) say(it.like ? `a guess, from your ${EXERCISES[it.like].name.toLowerCase()}` : 'a guess', 'a guess');
  if (it.last === 'up') say('up from last time', 'up from last time');
  const brief = notes.find((n) => n.brief)?.brief ?? '';
  return { id: ex.id, name: ex.name, line, note: notes.map((n) => n.note).join('; '), brief, up: brief === 'up from last time', sets: `${it.sets} × ${it.reps}`, each: ex.side ? 'each side' : '', range: `${it.low}-${it.high}`, area: areaWord(it.ex), load: { load: ex.load, weight: it.weight }, pictures: moveFor(ex.id) ? thumbLabel(moveFor(ex.id)) : '', start: withReps(startText({ load: ex.load, weight: it.weight }, kit), `${it.sets} × ${it.low}-${it.high}${each}`) };
}

/** The rests of a day that are rests, not the walk between the two lifts of a pair, in seconds. */
const restsIn = (steps) => steps.filter((s) => s.kind === 'work' && s.restSec > PAIR_MOVE).map((s) => s.restSec);

/** A day's workout as the plain list: groups in order, each with its rest. */
export function dayList(workout, { kit, superset, steps = [] }) {
  let n = 0;
  const restOf = (g) => (g.length === 1 && restsIn(steps.filter((s) => s.ex === g[0].ex))[0]) || null;
  const weighted = workout.items.filter((it) => !['body', 'band'].includes(EXERCISES[it.ex].load));
  const markGuess = weighted.some(isGuess) && !weighted.every(isGuess);
  return groups(workout.items, superset).map((g) => {
    n += 1;
    const lifts = g.map((it, k) => ({ tag: g.length === 2 ? `${n}${'AB'[k]}` : `${n}`, ...liftLine(it, kit, { markGuess }) }));
    return { label: g.length === 2 ? `${n}. Superset (alternate ${n}A and ${n}B)` : `Lift ${n}`, rest: restOf(g) ? `rest ${restOf(g)} s between sets` : restText(g, superset, kit, workout), lifts };
  });
}

/** What to call each piece of the kit when it is fetched, in the order it is set up: the bench first, it is the heaviest. */
const FETCH = [['bench', 'bench'], ['legext', 'leg attachment'], ['legcurl', 'leg attachment'], ['preacher', 'preacher pad'], ['ezbar', 'EZ bar and plates'], ['dumbbells', 'adjustable dumbbells'], ['lightdb', 'fixed dumbbells'], ['bands', 'band'], ['anchor', 'door anchor']];

/** What a workout needs within reach, before Start: "Get out: bench, adjustable dumbbells, fixed dumbbells (8 lb)". */
export function gearOut(workout, kit) {
  const needs = new Set();
  const fixed = new Set<number>();
  for (const it of workout.items) {
    const ex = EXERCISES[it.ex];
    for (const k of ex.kit) if (!['dumbbells', 'lightdb'].includes(k)) needs.add(k);
    if (['ez', 'plates'].includes(ex.load) || !['each', 'one'].includes(ex.load)) continue;
    for (const lb of [it.weight, it.warm].filter(Boolean)) { // the light pair never turns a dial (words.ts fixedLine)
      const light = isFixed(kit, lb);
      needs.add(light ? 'lightdb' : 'dumbbells');
      if (light) fixed.add(lb);
    }
  }
  const names = FETCH.filter(([k]) => needs.has(k)).map(([k, name]) => (k === 'lightdb' ? `${name} (${[...fixed].sort((a, b) => a - b).join(' and ')} lb)` : name));
  return names.length ? `Get out: ${[...new Set(names)].join(', ')}.` : 'Nothing to get out.';
}

/** How the day runs, over its lifts: the only place that says what 1A and 1B mean. The rests are the plan's own. */
function howLine(all, steps) {
  const n = all.flatMap((g) => g.lifts).length;
  const rests = restsIn(steps);
  const [low, high] = [Math.min(...rests), Math.max(...rests)];
  const rest = !rests.length ? '' : low === high ? `${low} s` : `${low} to ${high} s`;
  return all.some((g) => g.lifts.length === 2) ? `${n} lifts, in pairs: do A, then B, then rest ${rest}.` : `${n} lift${n === 1 ? '' : 's'}, one at a time.${rest && ` Rest ${rest} between sets.`}`;
}

/** What to do about a weight that is a guess, in the day's own words; '' when none is. */
function guessHint(workout) {
  const weighted = workout.items.filter((it) => !['body', 'band'].includes(EXERCISES[it.ex].load));
  return weighted.length > 0 && weighted.every(isGuess) ? 'The weights are guesses: set your own, or find them in set 1.' : ''; // one among others says so on its tile
}

/** The workout done today, in a line: "Easy day: 13 sets in 36 min." */
const didLine = (x) => (x.coached === false || !x.setsDone ? `${x.name}, marked done.` : `${x.name}: ${x.setsDone} sets in ${x.minutes} min.`);

/** The guess line for a day: said once (P-37), or nothing when no weight is a guess. */
function guessLine(workout) {
  const weighted = workout.items.filter((it) => !['body', 'band'].includes(EXERCISES[it.ex].load));
  if (!weighted.some(isGuess)) return '';
  return weighted.every(isGuess) ? GUESS_LINE : SOME_GUESS_LINE;
}

/** The two notes a week can carry, one at a time: the plan changed, or a day was missed. The first names no days and no minutes: the strip beside it has the real ones, and a week begun on a Tuesday, or a lighter one, has others than the plan's. */
function weekNote(s, planned) {
  if (s.was) return { kind: 'plan', title: 'Your week is now four short days', sub: `${planned.at > s.now ? `It starts ${whenWord(planned.at, s.now).replace(/^To/, 'to')}. ` : ''}Upper body one day, legs the next. ${isEased(s) && buildWeek(s.then) <= EASE_WEEKS ? 'The first two weeks are lighter. ' : ''}Your weights came with you.`, options: [['ok', 'Sounds good'], ['back', `Back to ${s.was} days`]] };
  const miss = missedDay(s);
  if (miss) return { kind: 'miss', day: localDay(miss.day), id: miss.id, at: miss.day, ...missWords(miss, s.now), options: [...REASONS, DID, SKIP] };
  const answer = missAnswer(s.misses ?? [], s.now);
  return answer ? { kind: 'answer', title: '', sub: answer, options: [] } : null;
}

/**
 * Seven days from today for the start screen (week-plan.ts nextSeven); what was missed has its own note, and the week's
 * own screen has the days behind. own: the easy day a free day opens on, or an extra done today, on a day the plan leaves open.
 */
const stripOf = (cells, own = null) => cells.map((cell, n) => {
  const c = own && !n && !cell.id ? { ...cell, ...own } : cell, name = c.id ? DAYS[c.id]?.name ?? 'Done' : ''; // a day only a newer version knows, lifted on another device
  return { at: c.at, day: n ? WEEKDAYS[dowOf(c.at)] : 'Today', id: c.id, state: c.state, today: !n, half: name.split(' ')[0], name };
});
/** The same for a split without days of its own: today's, then its suggested week, in turn. @param done today's, once it is done @param next the workout that is next; what is left of another one (s.left) takes today, and it moves on */
function suggested(s, day, done: {dayId?: string}|null, next: string) {
  const { days, week } = SPLITS[s.days];
  const first = done?.dayId ?? s.left ?? next;
  let turn = days.indexOf(next) + (!done && first === next ? 1 : 0);
  return stripOf(WEEKDAYS.map((_, n) => {
    const at = dayAt(day, n);
    if (!n) return { at, id: first, state: done ? 'done' : 'plan' };
    return week.includes(WEEKDAYS[dowOf(at)]) ? { at, id: days[turn++ % days.length], state: 'plan' } : { at, id: null, state: 'open' };
  }));
}

/** The week with another workout taken into today: the days after it as the plan leaves them once it is done. */
function pulledWeek(s, cal: object|null, day) {
  const after = { ...s, sessions: [{ dayId: s.pulled, at: s.now, setsDone: 1, setsPlanned: 1 }, ...s.sessions] };
  return cal ? stripOf(sevenWith({ ...s, ...cal, sessions: after.sessions }, s.pulled)) : suggested({ ...after, left: s.pulled }, day, null, nextDay(s.days, after.sessions));
}
type Work = { items: {ex: string}[] };
/** Workouts a day with none of its own can take in: the plan's next one, the easy day, the bonus until it is done. Each with the picture of its first lift that has a weight in it and works a muscle none beside it shows. */
function extrasOf(ids: (string|null|undefined)[], workoutOf: (id: string) => Work, minutesOf: (w: Work) => number): Extra[] {
  const shown: string[] = [];
  return ids.filter((id) => id != null).map((id) => {
    const w = workoutOf(id), lifts = w.items.map((it) => it.ex), { name } = DAYS[id], lift = lifts.find((ex) => !shown.includes(EXERCISES[ex].muscles[0]) && EXERCISES[ex].load !== 'body') ?? lifts[0];
    shown.push(EXERCISES[lift].muscles[0]);
    return { id, name, word: bigName(name)[0], minutes: minutesOf(w), lift };
  });
}

/** Why today is off, in a few words: a day without a workout and without a reason reads as a fault (the owner, Dec 31). @param cells this week's @param all the week's workouts are done */
function offWhy(cells: Cell[], day, all: boolean) {
  if (all) return 'All done this week.';
  const before = cells.find((c) => c.at === dayAt(day, -1)), next = cells.find((c) => c.state === 'plan');
  const upper = (c: Cell) => Boolean(c.id?.startsWith('u'));
  if (before?.state === 'done' && SPLITS[4].days.includes(before.id ?? '') && next && upper(before) === upper(next)) return `Your ${upper(next) ? 'upper body rests' : 'legs rest'} today.`;
  return next ? 'A day off between workouts.' : cells.some((c) => c.state === 'done') ? 'No workouts left this week.' : 'Your plan starts Monday.';
}

/** The plan's state for one of its days: what is missing today is missing today, and back for the others. */
const withGear = <S extends Loose>(s: S, today: boolean): S => (today ? s : { ...s, kit: s.own ?? s.kit, away: null });

/**
 * The start screen: the program.
 * @param s planAt, was and misses: the split that keeps to a calendar (week-plan.ts); pick: another workout than today's, looked at by hand; left: the workout Start goes on with, when it is another one.
 *   It changes what stands on the screen and behind the quiet button, never what today is: the week and every word about today stay the plan's.
 *   pulled: another workout taken into today by hand, and nothing saved of it: the week stands as the plan leaves it once it is done
 */
export function programView(s: {days: number, phase: string, short?: boolean, superset: boolean, kit: Loose, own?: Loose, away?: {at: number, kit: object}|null, lifts: Loose,   sessions: Loose[], startAt: number, now: number, pick?: string|null, planAt?: number|null, was?: number|null, asWritten?: number[]|null, tookBack?: number|null, left?: string|null, pulled?: string|null,   misses?: Loose[]}) {
  const split = SPLITS[s.days];
  const wk = weekInfo(blockStart(s), s.now);
  const cal = keepsDays(s.days) ? { ...s, planAt: s.planAt ?? s.startAt } : null;
  const planned = cal && nextUp(cal);
  const cells = cal ? planWeek(cal).cells : [];
  const seven = cal ? nextSeven(cal) : [];
  const day = liftDay(s.now); // today, and the only one: every "today" below is this day
  const today = planned ? planned.id : nextDay(s.days, s.sessions);
  const open = planned && planned.at > day; // the plan leaves today free
  const own = open && longAway(s.sessions, s.now) ? EASY : today; // nothing lifted for two weeks, or ever: a free day opens on the easy one
  const picked = Boolean(s.pick) && s.pick !== own && ([EASY, BONUS].includes(s.pick) || split.days.includes(s.pick));
  const pick = picked ? s.pick : own;
  const taken = Boolean(s.pulled) && s.pulled === pick; // it is today's now
  const outside = [EASY, BONUS].includes(pick);
  const since = mondayOf(day);
  const doneIds = new Set(s.sessions.filter((x) => liftDay(x.at) >= since && didDay(x)).map((x) => x.dayId));
  const bonusDone = s.sessions.some((x) => x.dayId === BONUS && liftDay(x.at) === day);
  const then = { ...s, now: planned && open ? noonOf(planned.at) : s.now }; // the next workout is sized for its own day: on Friday, Monday's is next week's
  const written = (id) => dayPlan(id, withGear(then, id === pick)), geared = withGear(then, today === pick);
  const { workout: next, carried } = carryOver(today, (id) => dayPlan(id, geared), geared); // made around what the last one left, with the gear of its own day
  const resolve = (id) => (id === today ? next : written(id));
  const full = resolve(pick);
  const pace = ownPace(s.sessions);
  const minutesOf = (wk) => planMin(atOwnPace(buildSteps(wk, { superset: s.superset, kit: s.kit }), s.sessions, s.now), pace); // the length the finish time is made of (pace.ts), so the two always agree
  const shortW = fitMinutes(full, SHORT_MIN, s.kit);
  const shortMin = minutesOf(shortW);
  const w = s.short && !DAYS[pick].outside ? shortW : full;
  const sized = (id) => (s.short ? fitMinutes(resolve(id), SHORT_MIN, s.kit) : resolve(id));
  const superset = s.superset && !w.straight;
  const easy = resolve(EASY);
  const bonus = resolve(BONUS);
  const minutes = minutesOf(w);
  const weekly = weeklySets(split.days.map(written));
  const swapIn = wk.swapWeek - wk.week;
  const steps = buildSteps(w, { superset: s.superset, kit: s.kit });
  const seen = withHistory(w, s.sessions); // for the words alone: the workout that starts is w
  const all = dayList(seen, { kit: s.kit, superset, steps });
  const cellOf = (id) => cells.find((c) => c.id === id && c.state !== 'missed');
  const whenOf = (id, k) => (!cal ? split.week[k] : cellOf(id) ? WEEKDAYS[cells.indexOf(cellOf(id))] : 'Next week');
  const week = split.days.map((id, k) => ({ id, name: DAYS[id].name, focus: DAYS[id].focus, when: whenOf(id, k), done: doneIds.has(id), today: id === today, on: id === pick }));
  const now = cells.find((c) => c.at === day);
  const easyOffer = pick !== EASY && longAway(s.sessions, s.now);
  const lifted = s.sessions.some((x) => x.dayId && x.dayId !== BONUS && didDay(x) && liftDay(x.at) === day); // also a day before the plan begins
  const last = s.sessions.find((x) => x.dayId && didDay(x) && liftDay(x.at) === day);
  const part = lifted ? null : s.sessions.find((x) => x.dayId && x.setsDone && !didDay(x) && !x.discarded && liftDay(x.at) === day); // ended early today: the plan is still due, but it was not for nothing
  const early = own === today && (planned ? open : lifted); // nothing left to do today: Start still works, but it is the next workout's
  const nextWhen = !planned ? (lifted ? ' after a day off' : '') : ` ${planned.at === dayAt(day, 1) ? 'tomorrow' : `on ${whenWord(planned.at, s.now)}`}`; // no calendar: the plan's own rule, a day off after each (week-view.ts)
  const dueToday = planned ? planned.at === day : !lifted;
  const tomorrow = planned && dueToday ? nextUp({ ...cal, now: noonOf(dayAt(day, 1)) }) : null; // where it goes if today passes without it
  const dueWhen = !planned ? '' : !dueToday ? nextWhen.trim() : tomorrow.id === today && tomorrow.at === dayAt(day, 1) ? 'today or tomorrow' : 'today';
  const ownDone = s.sessions.find((x) => [EASY, BONUS].includes(x.dayId) && didDay(x) && liftDay(x.at) === day)?.dayId;
  const extra = ownDone ? { id: ownDone, state: 'done' } : own === EASY ? { id: EASY, state: 'plan' } : null;
  const week7 = s.pulled ? pulledWeek(s, cal, day) : cal ? stripOf(s.left && s.left !== seven[0].id ? sevenWith(cal, s.left) : seven, extra) : suggested(s, day, lifted ? last : null, today);
  const doneOn = (t) => s.sessions.find((x) => x.dayId && didDay(x) && liftDay(x.at) === t)?.dayId ?? null;
  const behind = cal ? cells.filter((c) => c.at < day).map((c) => (c.id || !doneOn(c.at) ? c : { ...c, id: doneOn(c.at), state: 'done' })) : daysBehind(since, day, doneOn);
  const twice = (r: Row) => s.sessions.find((x) => r.state === 'done' && x.dayId !== r.id && DAYS[x.dayId] && didDay(x) && liftDay(x.at) === r.at);
  const rows = startWeek(behind, week7).map((r) => { const x = twice(r); return x ? { ...r, also: DAYS[x.dayId].name } : r; }); // two in one day: both are told
  // how the week stands, counted once for every place that says it: workouts of the week, one of the plan before this one too, and never the extras
  const did = new Set(s.sessions.filter((x) => DAYS[x.dayId] && !DAYS[x.dayId].outside && didDay(x) && liftDay(x.at) >= since).map((x) => x.dayId)).size, whole = split.days.length;
  const left = cells.filter((c) => c.state === 'plan').length;
  const counted = cal && !did && !left ? 'Your plan starts Monday' : did === whole ? `All ${did} done` : did > whole ? `${did} done` : !cal || did + left === whole ? `${did} of ${whole} done` : `${did} done, ${left} to go`;
  // the workout looked at, when it isn't today's: whose it is, in words, and what its button does
  const at = picked && ((c) => c && { at: c.at, done: c.state === 'done' ? s.sessions.find((x) => x.dayId === pick && didDay(x) && liftDay(x.at) === c.at).at : null })([...cells, ...seven].find((c) => c.id === pick && c.state !== 'missed'));
  const whose = !picked ? '' : outside ? 'Extra, not in the plan' : at ? whoseDay(at.at, at.done, s.now) : doneIds.has(pick) ? 'Done this week' : "Not today's workout";
  const on = at ? seven.findIndex((c) => c.at === at.at) : cal || doneIds.has(pick) ? -1 : week7.findIndex((d) => d.id === pick); // its place in the seven days; one that is behind has none
  const look = picked && !taken ? { id: pick, on, whose, extra: outside, start: outside ? `Start the ${DAYS[pick].name.toLowerCase()}` : at?.done || doneIds.has(pick) ? 'Do it again today' : 'Do it today instead',
    back: early ? 'Back to today' : `Back to today's ${DAYS[own].name}` } : null;
  const phase = PHASES[s.phase] ?? PHASES.build;
  const daysMin = (n) => { const m = SPLITS[n].days.map((id) => minutesOf(dayPlan(id, { ...then, days: n, ease: false }))); return Math.round(m.reduce((a, b) => a + b) / m.length); };
  const ownW = picked ? sized(own) : w; // the settings speak of the plan's next workout, whatever is looked at
  const settings = settingsScreen({ s, steps: picked ? buildSteps(ownW, { superset: s.superset, kit: s.kit }) : steps, days: [2, 3, 4].map((n) => ({ n, minutes: daysMin(n) })), shortMin, saved: w.straight ? 0 : supersetSaves(w, s.kit), past: buildWeek(then) > EASE_WEEKS,
    today: { name: DAYS[own].name, minutes: picked ? minutesOf(ownW) : minutes }, when: planned && own === today ? whenWord(planned.at, s.now) : 'Today' });
  return {
    screen: 'pick',
    title: 'Your strength program',
    phases: Object.values(PHASES).map((p) => ({ id: p.id, name: p.name, on: p.id === s.phase })),
    phaseLine: phase.line,
    week,
    weekScreen: weekScreen({ week, counted, cells, sessions: s.sessions, now: s.now, planned, swapIn, workoutOf: sized, minutesOf, extras: [{ id: EASY, on: pick === EASY, minutes: minutesOf(easy) }, { id: BONUS, on: pick === BONUS, minutes: minutesOf(bonus) }] }),
    weekRow: `This week: ${week.map((d) => `${d.when} ${d.name}${d.done ? ' (done ✓)' : d.today ? ' (next up)' : ''}`).join(' · ')}`,
    weekSub: `${counted}${s.sessions.some((x) => liftDay(x.at) >= since && x.dayId === EASY && didDay(x)) ? ', plus the easy day' : ''} · ${DAYS[today].name} ${dueToday ? 'today' : planned ? nextWhen.trim() : 'next'}`,
    settingsRow: `Plan settings: ${s.days} days a week · ${phase.name} · ${s.short ? `shorter workouts, about ${shortMin} min` : `full workouts, about ${minutesOf(full)} min`} · supersets ${s.superset ? 'on' : 'off'}`,
    seven: week7, // today and the six days after it, for every screen that shows them
    rows, // the week as the first screen has it
    extras: extrasOf([week7.find((d) => !d.today && d.state === 'plan')?.id, EASY, bonusDone ? null : BONUS], (id) => (DAYS[id].outside ? resolve(id) : sized(id)), minutesOf), // what a free or a finished day can take in
    look, // another workout than today's is on the screen, or null
    note: cal ? weekNote({ ...cal, then }, planned) : null,
    settings,
    days: s.days,
    today: {
      id: pick,
      // a day with nothing left to do: what was done, and when the lifts on the screen are for
      rest: !early || picked || taken ? null : { word: last ? 'Done' : 'Rest day', title: `${todayWord(s.now)} · ${last ? 'Done' : 'Rest day'}`, did: last ? didLine(last) : '', why: last ? '' : offWhy(cells, day, did >= whole), next: `Next: ${DAYS[pick].name}${nextWhen}, about ${minutes} min.`, when: nextWhen.trim() },
      part: part ? `Done today: ${part.setsDone} set${part.setsDone === 1 ? '' : 's'} of ${part.name}, ended early.` : '',
      name: DAYS[pick].name,
      minutes,
      header: `${look ? whose : early && planned && !taken ? `Next: ${longDay(planned.at)}` : todayWord(s.now)} · ${DAYS[pick].name} · about ${minutes} min`,
      meta: `${DAYS[pick].focus} · ${workSets(steps)} sets`,
      gear: gearOut(w, s.kit),
      how: `${early && !picked && !taken ? 'Next time: ' : ''}${howLine(all, steps)}`,
      hint: guessHint(seen),
      groups: all,
      dropped: w.dropped?.length ? `Shorter workouts are on, so these are left out: ${w.dropped.map((x) => EXERCISES[x].name).join(', ')}. Switch it off in Plan settings to have them back.` : '',
    },
    // the easy day (program.ts): offered on top after two weeks away, always there under This week
    easy: { id: EASY, on: pick === EASY, offer: easyOffer,
      title: s.sessions.length ? 'Back after a break? Start easy' : 'First lift in a while? Start easy',
      sub: `${DAYS[EASY].name}: full body, light, about ${minutesOf(easy)} min` },
    guess: guessLine(seen),
    effort: effortLine(effortOf(s) ?? undefined),
    load: `Too heavy: ${LOAD_RULE}`,
    short: s.short,
    buildUp: buildUpLine(pick, then),
    ease: SPLITS[s.days].ease ? isEased(s) : null, // the switch in Plan settings; null: this split has none
    superset: s.superset,
    rules: RULE_LINES,
    ceiling: CEILING_LINE,
    weekly: `Hard sets per muscle a week (aim about 10; a row counts half for biceps): ${MUSCLES.map((m) => `${m.replace('-', ' ')} ${Math.round(weekly[m] ?? 0)}`).join(', ')}.`,
    carry: carried, // the list isn't the usual one, and the way back
    due: { id: today, when: dueWhen, from: cameFrom(carried) }, // the next workout still to do, and its day in words; '' without a calendar
    after: lifted && !dueToday ? `Next: ${DAYS[today].name}${nextWhen}.` : '', // a workout just finished: what is next, and when
    start: `Start ${DAYS[pick].name}${early && !picked && !taken ? ' early' : ''}`,
    markDone: `I did ${DAYS[pick].name} without the coach`,
    show: 'Watch a 1-minute made-up workout',
    fresh: !s.sessions.length, // never lifted here: the look round stands by Start
    workout: w,
  };
}

/** A lift's how-to page, as the page shows it (technique-ui.ts openSheet): the bench, and the pictures with the few words each has. */
export function techView(id) {
  const move = moveFor(id);
  return move && { screen: 'tech', title: move.name, bench: benchSays(id), shows: showsOf(id) };
}

/** The end of a rest, when it is time to be back at the weights: as the ten-second call (session.ts). */
export const SOON_SEC = 10;

/** The live screen, from Session.view(). */
export function liveView(v) {
  const s = v.step;
  const progress = `${v.setsDone} of ${v.setsTotal} sets · ${clock(v.elapsedSec)}`;
  const left = minLeft(v.leftSec);
  if (v.phase === 'set') {
    return {
      screen: 'set', progress, left,
      label: s.kind === 'warmup' ? `Go · Warm-up ${s.set} of ${s.of}` : `Go · Set ${s.set} of ${s.of}${s.pair ? ` · superset ${s.pair}` : ''}`,
      exercise: s.name, target: targetText(s), rir: rirText(s),
      note: s.guess && s.kind === 'work' && s.set === 1 && !['body', 'band'].includes(s.load) ? 'Starting guess. After this set you can go lighter or heavier.' : '',
      long: v.long ? 'Still going?' : '',
      done: 'Done',
    };
  }
  if (v.phase === 'rest' || v.phase === 'checkin') {
    const ask = v.asking ? { question: 'How many more could you have done?', options: RIR_OPTIONS, hint: RIR_HINT, logged: `Logged ${v.asking.name}: ${v.asking.reps} reps × ${weightText({ load: v.asking.load, weight: v.asking.weight })}`, answered: false } : null;
    if (v.phase === 'checkin') return { screen: 'checkin', progress, left: 'All sets done', label: 'Last set done', ask, finish: 'Finish' };
    const n = v.next;
    return {
      screen: 'rest', progress, left, label: v.toGoSec <= SOON_SEC ? 'Get set' : 'Rest', soon: v.toGoSec <= SOON_SEC, clock: clock(v.restLeftSec),
      why: restWhy(v.restSec, { warm: s.kind === 'warmup', pair: Boolean(s.pair) }),
      next: `Next: ${nextSetText(n)}`,
      ask, more: 'More rest', skip: 'Skip rest',
      answered: !v.asking && s.kind === 'work' ? 'Thanks, logged.' : '',
    };
  }
  return { screen: v.phase, progress };
}

/** Is it kept? Said only when it is. */
function savedLine(sum, { demo, kept }) {
  if (demo) return 'Made-up workout: not saved.';
  if (!sum.setsDone) return ''; // the line under the title says it (finish/line.ts)
  if (!kept) return 'Not saved: this device has no room for it. The workout is still open: free some space, go back to the program and press End workout.';
  return 'Saved on this device.';
}

/** "3 × 10" when every set was the same, else each set's reps: "12, 12, 11". */
const repsText = (reps, unsure = []) => (unsure.some(Boolean) ? reps.map((r, k) => `${r}${unsure[k] ? '?' : ''}`).join(', ') : reps.every((r) => r === reps[0]) ? `${reps.length} × ${reps[0]}` : reps.join(', '));
const short = (name) => name.replace(/ \(.*/, '');

/** What a done lift has to say in the list at the end, a few words or nothing: more than last time, or short of the plan. All its sets are a tap away. Eric, Dec 27: "I probably don't care as much ... how many reps I did". */
function newsOf(l, beat) {
  if (beat) return { brief: beat.by === 'weight' ? `+${beat.more} lb` : `+${beat.more} rep${beat.more === 1 ? '' : 's'}`, up: true };
  if (l.done < l.planned) return { brief: `${l.done} of ${l.planned} sets` };
  return l.low && l.reps.some((r, k) => r < l.low && !l.unsure[k]) ? { brief: `${l.reps.length > 3 ? `down to ${Math.min(...l.reps)}` : l.reps.join(', ')} (aim ${l.low})` } : {}; // alone, "10, 8, 6 reps" read as a leftover (fresh viewer, Dec 27)
}

/** Reps as they were done: one side at a time, each one twice. For the eye; what is saved counts a side (summary.ts). */
const bothSides = (sum) => sum.lifts.reduce((n, l) => n + l.reps.reduce((a, r) => a + r, 0) * (EXERCISES[l.ex]?.side ? 2 : 1), 0);

/** Too few sets for the plan to call the day done (didDay)? dayId: the plan's day it was, null for lifts picked on the body. */
const staysOpen = (sum, dayId) => Boolean(sum.setsDone && dayId && !DAYS[dayId]?.outside && !didDay(sum));

/** Where the rest of a workout stopped early goes: its own day again, into the plan's next one (carry.ts), or nowhere. counted: its time, when the week has no day to do it again */
const stillLine = (sum, dayId, due, counted) => (counted ? (due?.from === counted ? `What's left goes into ${DAYS[due.id].name}, ${due.when}.` : "There's no day left for the rest this week, so it counts as done.") : `${sum.name} is still to do${due?.id === dayId && due.when ? `, ${due.when}` : ''}.`);

/** What becomes of the lifts left undone. That the day itself is still to do stands under the title. */
function leftLine(sum, dayId) {
  if (!sum.setsDone || sum.setsDone >= sum.setsPlanned) return '';
  const missed = sum.lifts.filter((l) => !l.done).map((l) => short(l.name));
  const names = missed.join(', ');
  return [names && `Not today: ${names}.`, dayId && names && !staysOpen(sum, dayId) && `${missed.length === 1 ? 'It comes' : 'They come'} back with the next ${sum.name}.`].filter(Boolean).join(' ');
}

/** Every lift of the day for the recap's tiles (finish/recap.ts): what was done of it, or that it was skipped. @param beat by lift, how it beat its last time */
export const dayMenu = (sum: {lifts?: Loose[]}, beat: Loose = {}) => sum.lifts.map((l) => ({ id: l.ex, name: short(l.name), did: l.done > 0, ...(l.done ? { dose: repsText(l.reps, l.unsure), load: l.last, ...newsOf(l, beat?.[l.ex]), said: `${l.sets}${EXERCISES[l.ex]?.side ? ', each side' : ''}` } : { brief: 'skipped', said: 'skipped' }) }));

/**
 * After the workout. @param o kept: it read back from the phone (store.ts); if not, the lift is still open;
 *   beat: by lift, how it beat its last time (last-time.ts beats);
 *   next: the plan's next workout and its day, as the start screen has it now (programView after); due: the one still to do and when (programView due); counted: this workout's time, when its day is done although it was cut short (week-plan.ts joined); rest: a workout in goes (visits-ui.ts): the day's tiles over all of them, and its title and line while something is left
 */
export function summaryView(sum: Loose, { demo = false, kept = true, dayId = null, next = '', due = null, counted = null, beat = {}, rest = {} }: {demo?: boolean, kept?: boolean, dayId?: string|null, next?: string, due?: {id: string, when: string, from?: number|null}|null; counted?: number|null; beat?: any; rest?: any } = {}) {
  return {
    screen: 'summary',
    title: rest.title ? rest.title : !sum.setsDone ? `${sum.name}, not started` : sum.setsDone < sum.setsPlanned ? `${sum.name}, ended early` : sum.lifts.some((l) => !l.done) ? 'Done for today' : `${sum.name} done`, // lifts skipped one by one leave no set to do: over, but not the whole day
    still: rest.still ? rest.still : staysOpen(sum, dayId) ? stillLine(sum, dayId, due, counted) : '',
    any: sum.setsDone > 0,
    whole: rest.title ? !rest.still : sum.setsDone > 0 && sum.setsDone >= sum.setsPlanned, // the long stroke of paint under the title (garage.css)
    facts: [sum.setsDone < sum.setsPlanned ? `${sum.setsDone} of ${sum.setsPlanned} sets` : `${sum.setsDone} set${sum.setsDone === 1 ? '' : 's'}`, `${bothSides(sum)}${sum.lifts.some((l) => l.unsure?.some(Boolean)) ? '?' : ''} reps`, `${sum.minutes} min${sum.spent?.planned ? `, ${sum.spent.planned} planned` : ''}`],
    time: spentLine(sum),
    worked: sum.worked,
    up: [sum.upCount && `${sum.upCount} of ${sum.lifts.length} lifts go up next time`, sum.downCount && `${sum.downCount} of ${sum.lifts.length} start lighter`].filter(Boolean).join(', ') || sameLine(sum.lifts),
    same: !sum.upCount && !sum.downCount, // nothing changes next time: said in the details, not on the page itself
    menu: rest.menu ?? (sum.setsDone ? dayMenu(sum, beat) : []),
    lifts: sum.lifts.filter((l) => l.done).map((l) => ({ name: short(l.name), sets: `${l.sets}${EXERCISES[l.ex]?.side ? ', each side' : ''}`, reps: repsText(l.reps, l.unsure), each: EXERCISES[l.ex]?.side ? 'each side' : '', last: l.last, rir: l.rir ? `left in the tank: ${l.rir}` : '', next: l.mark.to === 'same' && l.done < l.planned ? 'Same weight next time' : l.nextText, mark: l.mark })),
    left: rest.still ? '' : leftLine(sum, dayId),
    next: sum.setsDone ? next : '',
    failed: !demo && !kept,
    saved: savedLine(sum, { demo, kept }),
    why: 'Up rule: when every set reaches the top of the rep range without going closer to failure than planned, use the next weight and start again at the bottom (double progression, standard practice). The last set of a lift is as many as you can: two past the top takes the step too. Every set short of the range, and it starts a step lighter.',
  };
}

/**
 * A view model as plain text, for blind lifters and tests. open lists the
 * start screen's rows shown open ('week', 'settings').
 */
export function toText(vm, { open = [] }: { open?: any } = {}) {
  const L = [];
  const push = (x) => x && L.push(x);
  if (vm.screen === 'pick') {
    const lift = (l) => push(`  ${l.tag} ${l.name}: ${l.line}${l.note ? ` (${l.note})` : ''}${l.pictures ? '' : ' [Picture coming]'}`);
    const lifts = () => {
      push([vm.today.how, vm.today.hint, 'Tap a lift to see how.'].filter(Boolean).join(' '));
      for (const g of vm.today.groups) {
        push(`${g.label} · ${g.rest}`);
        g.lifts.forEach(lift);
      }
    };
    push(vm.today.rest ? `# ${vm.today.rest.title}` : `# ${vm.today.header}`);
    push(vm.today.rest || !vm.look ? `[Week, a press shows that day] ${vm.rows.map((r) => `${r.wd}${r.today ? ' (today)' : ''} ${r.word}${{ done: ' ✓', missed: ' (missed)' }[r.state] ?? ''}`).join(' · ')}` : '');
    if (vm.today.rest) push(`${vm.today.rest.did ? 'Want more?' : 'Add a workout'} ${vm.extras.map((x) => `[Picture: ${x.word}, ${x.minutes} min]`).join(' ')}`);
    else { push(vm.look ? '[Button] Do it today' : `[Big button] ${vm.start}, ${vm.today.minutes} min`); lifts(); }
    if (vm.easy.offer) push(`[Quiet line ›] ${vm.easy.title}`);
    if (vm.note) push(`[Quiet line ›] ${[vm.note.title, vm.note.sub].filter(Boolean).join(' ')}${vm.note.options.map(([, o]) => ` [${o}]`).join('')}`);
    push(`[Progress] [Body] [Gear] [Plan] On Gear: ${vm.today.gear}`);
    push('## Plan, a press away');
    push(vm.buildUp);
    push(vm.today.dropped);
    push(`[Row ${open.includes('week') ? '⌄ open' : '›'}] ${vm.weekRow}`);
    if (open.includes('week')) {
      const w = vm.weekScreen;
      push(`  ${w.title}. ${w.sub}`);
      for (const c of w.columns) push(c.kind === 'day' ? `  [${c.on ? 'x' : ' '}] ${c.when} · ${c.name}${c.state ? ` · ${c.state}` : ''}${c.minutes ? ` · ${c.minutes}` : ''} · ${c.lifts.join(', ')} [${c.act}]` : `  ${c.when} · ${c.name}${c.state ? ` · ${c.state}` : ''}`);
      push(`  ${w.outside}`);
      for (const x of w.extras) push(`  [${x.on ? 'x' : ' '}] ${x.when} · ${x.name} · ${x.minutes} · ${x.line} [${x.act}]`);
      push(`  ${w.rule}`);
      push(`  ${w.change}`);
    }
    push(`[Row ${open.includes('settings') ? '⌄ open' : '›'}] ${vm.settingsRow}`);
    if (open.includes('settings')) {
      const o = vm.settings;
      const sw = (on, name, line) => push(`  [Switch ${on ? 'on' : 'off'}] ${name}: ${line}`);
      push(`  Your next workout: ${o.next}. ${o.counts}`);
      push(`  Days a week: ${o.days.map((d) => `[${d.on ? 'x' : ' '}] ${d.label}, ${d.note}, ${d.minutes}`).join(' ')}`);
      push(`  Goal: ${vm.phases.map((p) => `[${p.on ? 'x' : ' '}] ${p.name}`).join(' ')}`);
      push(`  ${vm.phaseLine}`);
      sw(vm.short, SHORTER, o.short);
      sw(vm.superset, 'Supersets', o.superset);
      if (vm.ease !== null) sw(vm.ease, 'Lighter start', o.ease);
      for (const [name, line] of Object.values(SWITCHES)) push(`  [Switch] ${name}: ${line}`);
      push(`  [What you usually lift ›] ${o.usual}`);
    }
    push(vm.guess);
    push(vm.effort);
    push(vm.load);
    push(`[Button] ${vm.markDone}`);
    push('## How it moves up');
    for (const r of vm.rules) push(r);
    push(vm.ceiling);
    push(vm.weekly);
    push('[Edit weights] [Where these rules come from]');
    push(`[Button] ${vm.show}`);
  } else if (vm.screen === 'tech') {
    push(`# ${vm.title} [Close]`);
    if (vm.bench) push(vm.bench);
    vm.shows.forEach((x, i) => push(`${i ? '[Small picture, a tap makes it big]' : 'Big:'} ${SHOWN[x.kind]}${x.film ? ', moving' : ''}${x.hears ? `: ${x.hears[0]}` : x.say.length ? `: ${x.say.join('. ')}` : ''}`));
    push('[Big button] Back to the workout');
  } else if (vm.screen === 'gear') {
    push(`# ${vm.title} [Close]`);
    push(vm.meta);
    push(`Pictures, left to right: ${vm.cards.join(' · ')}`);
    push('## In words');
    vm.steps.forEach((st, k) => push(`${k + 1}. ${st.label}: ${st.text}`));
    push('[Big button] Back to the program');
  } else if (vm.screen === 'set') {
    push(`Top bar: ${vm.left} · ${vm.progress} · [Finish]`);
    push(vm.label);
    push(`HUGE: ${vm.exercise}`);
    push(`Big: ${vm.target}`);
    push(`Big: ${vm.rir}`);
    push(vm.long || vm.note);
    push('[How to do it] [Skip this lift]');
    push(`[Giant button, half the screen] ${vm.done}`);
  } else if (vm.screen === 'rest' || vm.screen === 'checkin') {
    push(`Top bar: ${vm.left} · ${vm.progress} · [Finish]`);
    push(vm.label);
    if (vm.clock) push(`HUGE countdown: ${vm.clock}`);
    push(vm.next);
    if (vm.screen === 'rest') push('[How to do it] [Skip this lift]');
    if (vm.ask) {
      push(vm.ask.logged + ' [reps − +] [weight − +]');
      push(`${vm.ask.question} [${vm.ask.options.join('] [')}]`);
      push(vm.ask.hint);
    }
    push(vm.answered);
    if (!vm.ask) push(vm.why);
    if (vm.more) push(`[${vm.more}] [${vm.skip}]`);
    if (vm.finish) push(`[${vm.finish}]`);
  } else if (vm.screen === 'summary') {
    push(`# ${vm.title}`);
    push(vm.facts.join(' · '));
    push(vm.time);
    push(vm.up);
    for (const l of vm.lifts) push(`- ${l.name}: ${l.sets}${l.rir ? ` (${l.rir})` : ''}. ${l.next}`);
    push(vm.left);
    push(vm.next);
    push(vm.saved);
    push(vm.why);
    push('[Big button] Back to the program');
  }
  return L.join('\n');
}

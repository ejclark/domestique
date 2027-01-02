/**
 * Double progression (source: double-progression). Keep a rep range, 8 to
 * 12 by default. When every working set of a lift reached the top of the
 * range without going past the planned closeness to failure, move to the
 * next weight the kit can actually set (2.5 lb dumbbell steps to 25, then
 * 5; the EZ bar by plate pairs) and drop to the bottom of the range.
 * Otherwise keep the weight and aim for one more rep, up to the top.
 * The last set of a lift is open (build-up.ts): as many as they can, leaving their usual one or two. Two over the top there takes
 * the next step, whatever the first sets were asked for (the owner, Dec 24: "the natural organic point to get that feedback").
 * Every set under the bottom of the range starts one step lighter next time: with silence as the normal answer, nothing else would.
 * But a new weight that comes within two reps of it gets a second go, judged by the sets done at it: a lighter set after a short one
 * is the workout's own step, not a verdict (until Dec 27 it was read as one, and the second go never came). And where one step is a lot for a small muscle (a curl from 15
 * to 17.5 is a sixth more), the top has to be reached in two workouts running. Of a made-up season's raises one in seven came back
 * down, one in three on such lifts; with both it is one in twenty, and nobody ends lighter (tools/season).
 * A step up needs at least half the lift's sets done.
 * Lighter than their own weight for one day is that day's only (lightDay): next time begins at the weight they had. Lighter twice running
 * is their weight from then on.
 * The top reached with nothing left holds the weight once (`last: 'held'`), then it goes up all the same: an honest 0 must not keep
 * someone at one weight for weeks. The same for the hold after a day an area was pushed to the end twice.
 *
 * Reps in reserve (RIR) are a noisy guess (rir-accuracy: off by about one,
 * usually stopping early), so a missing answer doesn't block a raise; only
 * where the lifter chose how close they go, no word means they stopped there: `aim` on the set, never an answer they gave;
 * a set reported below the planned RIR (closer to failure than planned)
 * holds the weight, except a last set that ended with 1 left. Never more than one step at a time.
 *
 * The ceiling, never silent: at the heaviest weight (52.5 lb dumbbells, a
 * full EZ bar) or on a bodyweight or band lift, the lift climbs a ladder,
 * one rung each time the top is reached:
 *   1. reps: widen the range to 20 (maxed-load: 15 to 40 reps grow muscle
 *      when taken close to failure);
 *   2. tempo: lower over 3 seconds, back to the bottom of the range;
 *   3. harder: move to the lift's harder variant (a single-leg or 1½-rep
 *      version, or the EZ bar, which loads to about 195 lb), restoring load
 *      (harder-variant); only to one that is safe alone (library.ts
 *      SAFE_ALONE), so presses and rows have none;
 *   4. set: with no harder variant, add a set, up to 5 (add-set).
 * Bands climb medium band → heavy → both before the ladder.
 */
import { EXERCISES, RIR_FLOOR, nextWeight, prevWeight, startFor, type Exercise } from './library.ts';
import { areasOf, hardAreas } from './limits.ts';
import type { Kit, Numbers, NumbersByLift, Row } from './shapes.ts';

/** The top of a widened rep range, and the most sets the ladder adds to. */
export const CEILING = { high: 20, maxSets: 5 };
/** This many reps past the top of the range in an open last set, and the weight goes up. */
export const OVER = 2;

/** A new weight that ends this near the bottom of the range stays for one more workout. */
export const NEAR = 2;
/** Is one step up a lot here: an eighth or more, on a small muscle by itself, or the triceps? */
const bigStep = (ex: Exercise, from: number, up: number) => ex.load !== 'band' && up / from >= 1.125 && (ex.kind === 'isolation' || ex.muscles[0] === 'triceps');

/** What a harder lift begins at: the same weight, or its own first one where it is loaded another way. */
const firstOf = (to: Exercise, ex: Exercise, kit: Kit, from: number) => (to.load === ex.load ? from : startFor(to, kit, ex, from));

/** Which rung comes next for a lift that has topped out. */
export function ceilingStage(item: {high: number, tempo?: boolean, sets: number, fixedSets?: boolean}, ex: Pick<Exercise, 'harder'>) {
  if (item.high < CEILING.high) return 'reps';
  if (!item.tempo) return 'tempo';
  if (ex.harder) return 'harder';
  return item.sets < CEILING.maxSets && !item.fixedSets ? 'set' : 'done';
}

/**
 * Did a new weight come within two reps, and the workout by itself go on one step lighter? Then the lighter sets are no verdict on it.
 * Not after pain, a swap or an easy set, and not where they went lighter still or fell short there too: that weight was too much.
 */
function steppedDown(item: Planned, sets: Did[], ex: Exercise, kit: Kit) {
  if (item.last !== 'up' || item.light || item.asked != null || sets.some((s) => s.cut || s.unsure)) return false;
  const own = sets.filter((s) => s.weight === item.weight);
  const after = sets.slice(own.length);
  if (!own.length || !after.length || sets[own.length - 1].weight !== item.weight) return false;
  const one = prevWeight(ex, kit, item.weight);
  const step = item.weight - one < 1 ? prevWeight(ex, kit, one) : one; // as the workout steps (buddy-plan.ts lighterTo)
  return (own.at(-1)?.reps ?? 0) < item.low && Math.max(...own.map((s) => s.reps)) >= item.low - NEAR && after.every((s) => s.weight === step && s.reps >= item.low);
}

/** What a light day is told by, of a lift of the day. usual: their own weight, where this day's was set lighter before it began (program.ts withNumbers). */
type Day = {ex: string, low: number, weight: number, usual?: number, last?: string, had?: number, guess?: boolean, asIs?: boolean|string, stays?: boolean};
/**
 * The weight a lift comes back to after a lighter day: the one they have lifted. After a raise that is the one before it. None: where the plan's is a guess or
 * was only set by hand so far ('set'), where they went lighter the last time as well, and on a day something hurts (`asIs`, `stays`).
 */
export function ownWeight(item: Day, kit: Kit): number|null {
  const ex = EXERCISES[item.ex];
  if (ex.load === 'body' || item.guess || item.asIs || item.stays || item.had || ['light', 'set'].includes(item.last ?? '')) return null;
  return item.usual ?? (item.last === 'up' ? prevWeight(ex, kit, item.weight) : item.weight);
}
/** Is a lift at less than their own weight that for this day only? */
export const onlyToday = (item: Day, lb: number, kit: Kit): boolean => lb < (ownWeight(item, kit) ?? 0);
/** They took it lighter for the day, by voice or by tap, and the first set of that had its reps. Short there too, stuck or hurting is no light day; a last set that fell short is what a tired day looks like. @returns the weight to go back to, null when it was no light day */
function lightDay(item: Day, sets: Did[], kit: Kit): number|null {
  const own = ownWeight(item, kit), first = sets.findIndex((s) => s.weight < (own ?? 0));
  return onlyToday(item, sets[sets.length - 1].weight, kit) && sets.every((s, k) => !s.cut && (k > first || s.reps >= item.low)) ? own : null;
}

/**
 * A workout as it ended. A lift they said to stay lighter on, or that went down for a reason in doubt, doesn't come back up by itself; and where anything hurt, before it or during it (session.ts sore), none does:
 * which lift was lowered for it can't be told for sure. `stays` never goes online (HUSH in home/sync.ts); `sore` isn't kept in the lift's row at all.
 */
export function heldToday<I extends {ex: string, asIs?: boolean|string}, T extends {items: I[]}>(workout: T, { steps, log, sore }: {steps: {ex: string, stays?: boolean, doubt?: boolean}[], log: {cut?: string}[], sore?: boolean}): T & {sore?: boolean} {
  const hurt = Boolean(sore) || log.some((r) => r.cut === 'pain'), said = new Set(steps.filter((s) => s.stays || s.doubt).map((s) => s.ex));
  return hurt || said.size ? { ...workout, ...(hurt && { sore: true }), items: workout.items.map((it) => (hurt || said.has(it.ex) ? { ...it, stays: true } : it)) } : workout;
}

/** Reps left on every set but the last before a bodyweight lift gets a rep more; the last one may end with one fewer. */
const ROOM = 2;
/**
 * Next time for a lift that climbs by reps (library.ts climbs): all its sets got the number with room to spare, and each gets one more; one rep short
 * somewhere, the same number again; further off, one above the fewest. Nothing said about reps left counts as room, as everywhere. At the top of
 * the range the usual ladder goes on without its first rung: slower lowering, then a fifth set. Slow lowerings (`lower`) are no reps of it.
 */
function climbReps(item: Planned, sets: Did[], ex: Exercise): Next {
  const own = sets.filter((s) => !s.lower), aim = item.reps ?? item.low, asked = item.asked ?? item.sets ?? sets.length;
  const hold = (reps: number, why: Next['why']): Next => ({ action: 'hold', weight: 0, reps: Math.max(item.low, Math.min(item.high, reps)), from: 0, why });
  if (own.length * 2 < asked) return hold(aim, 'short');
  if (own.some((s) => s.unsure || s.cut)) return hold(aim, sets.some((s) => s.unsure) ? 'unsure' : 'short');
  const fewest = Math.min(...own.map((s) => s.reps));
  if (own.length < sets.length || own.length < asked || fewest < aim) return hold(Math.min(aim, fewest + 1), 'short');
  if (own.some((s, k: number) => s.rir != null && s.rir < (k === own.length - 1 ? ROOM - 1 : ROOM))) return hold(aim, 'too-close');
  if (aim < item.high) return { action: 'up', weight: 0, reps: aim + 1, from: 0, by: 'reps' };
  return { action: 'max', weight: 0, from: 0, reps: item.low, stage: ceilingStage({ tempo: false, ...item, high: CEILING.high, sets: asked }, ex) };
}

/** A lift as the day's plan has it. */
export type Planned = {asIs?: boolean|string, before?: unknown, ex: string, low: number, high: number, weight: number, usual?: number, reps?: number, last?: string, sets?: number, tempo?: boolean, assume?: boolean, rir?: number[], asked?: number, light?: boolean,
  guess?: boolean, stays?: boolean, had?: number, slot?: string, slotHigh?: number, addSets?: number, fixedSets?: boolean, swappedFrom?: string};
/** One set of it, as it was done. */
type Did = Pick<Row, 'reps'|'weight'|'rir'|'unsure'|'cut'|'lower'>;
/** What a lift keeps of it, for the day after. */
type Kept = {weight: number, reps: number, tempo: boolean, guess: boolean, last: string, start?: number, day?: number, high?: number, addSets?: number};
/** What it comes to next time. */
export type Next = {action: 'up'|'hold'|'max'|'none', weight: number, reps: number, from: number, back?: boolean, held?: boolean, why?: 'light-day'|'short'|'unsure'|'near'|'again'|'missed'|'too-close'|'hard-day'|'light'|'set', stage?: string, to?: string, low?: number, high?: number, toName?: string, toLoad?: string, by?: string};

/**
 * What to do next time with one lift.
 * @param item the plan for the lift
 * @param sets this session's working sets of it
 * */
export function nextTime(item: Planned, sets: Did[], kit: Kit): Next {
  const ex = EXERCISES[item.ex];
  const from = sets.length ? sets[sets.length - 1].weight : item.weight;
  if (!sets.length) return { action: 'none', weight: item.weight, reps: item.reps ?? item.low, from };
  if (ex.climbs === 'reps') return climbReps(item, sets, ex);
  const rirLow = ((item.assume ? item.rir : null) ?? RIR_FLOOR[ex.kind])[0]; // under what they go for, by their own word
  const topAll = sets.every((s) => s.reps >= item.high);
  // the last set goes as far as it can with 1 or 2 left, so 1 there is the plan working, however many they keep on the others
  const past = sets.length > 1 && sets[sets.length - 1].reps >= item.high + OVER && sets.every((s) => s.reps >= item.low);
  const close = sets.some((s, k) => s.rir != null && s.rir < (k === sets.length - 1 ? Math.min(1, rirLow) : rirLow));
  const topped = topAll || past;
  const cut = sets.some((s) => s.cut); // stuck under it, or it hurt: that is no top reached
  const tooClose = close && !(topped && item.last === 'held' && item.weight === from); // the reps are there: nothing left holds the weight once, not for good, and only the weight it was about
  const fewest = Math.min(...sets.filter((s) => s.weight === from).map((s) => s.reps)); // what a heavier weight stopped short says nothing about this one
  const hold: Next = { action: 'hold', weight: from, reps: Math.min(item.high, Math.max(item.low, fewest + 1)), from, why: tooClose ? 'too-close' : 'short' };
  const up = ex.load === 'body' ? null : nextWeight(ex, kit, from);
  const lighter = ex.load === 'body' ? from : prevWeight(ex, kit, from);
  const half = sets.length * 2 >= (item.asked ?? item.sets ?? sets.length); // asked: swapped partway, what the plan wanted (swap.ts)
  if (half && steppedDown(item, sets, ex, kit)) return { ...hold, weight: item.weight, reps: item.low, from: item.weight, why: 'near', back: true };
  const own = lightDay(item, sets, kit);
  if (own != null) return { ...hold, weight: own, reps: item.reps ?? item.low, from, why: 'light-day', back: true };
  if (half && lighter < from && sets.every((s) => s.reps < item.low && s.weight === from)) {
    if (item.last === 'up' && sets[0].reps >= item.low - NEAR) return { ...hold, reps: item.low, why: 'near' };
    return { action: 'hold', weight: lighter, reps: item.low, from, why: 'missed' };
  }
  if (!half) return hold;
  if (sets.some((s) => s.unsure)) return { ...hold, reps: Math.min(hold.reps, Math.max(item.low, item.reps ?? item.low)), why: 'unsure' }; // it may have been less: nothing goes up on a set nobody spoke for
  if (cut) return hold; // nothing goes up on a set they were stuck under, or that hurt
  /** The top was reached: a step up, or first once more. */
  const waited = item.last === 'again' || (item.last === 'held' && item.weight === from); // a wait at one weight says nothing about another
  const raise = (up: number): Next => (bigStep(ex, from, up) && !waited ? { ...hold, reps: item.high, why: 'again' } : { action: 'up', weight: up, reps: item.low, from });
  if (up != null && !tooClose && !item.light && past) return raise(up);
  // 4 or more in the tank on every set was too light, whether or not the weight is still a guess
  // (asked once a lift, so a set nobody spoke about is no answer against it; at the weight it is about)
  const light = sets.some((s) => s.rir != null && s.rir >= 4 && s.weight === from) && sets.every((s) => (s.rir == null || s.rir >= 4) && s.reps >= item.low);
  if (!item.light && up != null && light) return { action: 'up', weight: up, reps: item.low, from };
  if (tooClose && topped && up != null) return { ...hold, reps: item.high, held: true };
  if (!topAll || tooClose) return hold;
  if (up != null) return raise(up);
  const stage = ceilingStage({ tempo: false, ...item, sets: item.asked ?? item.sets ?? 3 }, ex);
  const max = { action: 'max' as const, weight: from, from, stage };
  if (stage === 'reps') return { ...max, reps: item.high + 1, high: CEILING.high };
  if (stage === 'tempo') return { ...max, reps: item.low };
  if (stage === 'harder' && ex.harder) {
    const to = EXERCISES[ex.harder];
    return { ...max, to: to.id, toName: to.name, toLoad: to.load, weight: firstOf(to, ex, kit, from), reps: item.low };
  }
  return { ...max, reps: item.low };
}

/**
 * Next time for every lift in a workout, from a session log. After a day an area was pushed to the end twice, its lifts
 * keep their weight next time; a lift made lighter today because something hurt keeps the numbers it had.
 * */
export function nextForWorkout(workout: {items: Planned[], easy?: boolean}, log: (Did & {kind?: string, ex?: string})[], kit: Kit): (Next & {ex: string})[] {
  const hard = hardAreas(log);
  return workout.items.map((it): Next & {ex: string} => {
    const sets = log.filter((l) => l.kind === 'work' && l.ex === it.ex);
    let n: Next & {ex: string} = { ex: it.ex, ...nextTime(it, sets, kit) };
    if (n.back && (workout.easy || hard.some((a) => areasOf(it.ex).includes(a)))) n = { ex: it.ex, ...nextTime({ ...it, last: 'hold' }, sets, kit) }; // no second go off a hard day, or one they asked to be easy
    if (it.asIs && n.action !== 'none') return { ex: it.ex, action: 'none', why: it.before ? 'set' : 'light', weight: it.weight, reps: it.reps ?? it.low, from: n.from };
    const held = n.action === 'up' && !(it.last === 'held' && it.weight === n.from) && hard.find((a) => areasOf(it.ex).includes(a));
    return held ? { ...n, action: 'hold', weight: n.from, reps: it.high, why: 'hard-day', held: true } : n;
  });
}

/** How this time went, as the next one goes by it. */
const lastOf = (n: {why?: string, held?: boolean, action: string}) => (n.why === 'again' ? 'again' : n.why === 'light-day' ? 'light' : n.held ? 'held' : n.action);
/**
 * What to keep per lift for next time (the program reads it back by lift,
 * on every day it appears): weight and target reps moved on, no longer
 * guesses, and any ceiling rung taken (a widened top, tempo, added sets).
 * A move to a harder variant leaves a pointer (to) on the old lift and
 * starts the new one at a guess, the day's own range, normal tempo. One
 * that has a weight of its own already keeps it, whatever its age, and is
 * begun at the lighter of the two (`start`, program.ts withNumbers).
 * @param lifts the numbers he has for every lift as the workout ends
 * */
export function liftUpdates(workout: {items: Planned[], sore?: boolean, earlier?: Record<string, number>|null}, next: (Next & {ex?: string})[], lifts: NumbersByLift): NumbersByLift {
  const out: NumbersByLift = {};
  workout.items.forEach((it, k) => {
    const n = next[k];
    if (!n || n.action === 'none') return;
    // begun lighter (had), and lifted: from here it goes by what was lifted
    const keep: Kept = { weight: n.weight, reps: n.reps, tempo: Boolean(it.tempo), guess: false, last: lastOf(n), ...(it.had && { start: 0 }), ...(it.usual && { day: 0 }) };
    if (it.high > (it.slotHigh ?? it.high) || n.high) keep.high = n.high ?? it.high;
    if (it.addSets) keep.addSets = it.addSets;
    if (n.stage === 'tempo') keep.tempo = true;
    if (n.stage === 'set') keep.addSets = (it.addSets ?? 0) + 1;
    if (n.stage === 'harder' && n.to) {
      out[it.ex] = { ...keep, weight: n.from, to: n.to };
      const today: Numbers|undefined = out[n.to], his = today?.weight ? today : lifts[n.to];
      if (!his?.weight || his.guess) out[n.to] = { weight: n.weight, reps: n.reps, tempo: false, guess: true, last: 'harder' };
      else if (his !== today) out[n.to] = { start: Math.min(n.weight, today?.start ?? n.weight) }; // two can lead there on one day
      return;
    }
    out[it.ex] = keep;
  });
  return workout.sore ? { ...out, ...settled(workout.earlier ?? {}, lifts, out) } : out;
}

/** A day something hurt: a lighter weight from before it was told stays too, set on the list (`day`) or lifted in an earlier go that day. */
function settled(earlier: Record<string, number>, lifts: NumbersByLift, out: NumbersByLift): NumbersByLift {
  const open = Object.entries(lifts).filter(([ex, l]) => l.day && !out[ex]).map(([ex, l]) => [ex, { weight: l.day, day: 0, last: 'hold' }]);
  const before = Object.entries(earlier).filter(([ex]) => lifts[ex]?.last === 'light' && !out[ex]).map(([ex, weight]) => [ex, { weight, day: 0, last: 'hold' }]);
  return Object.fromEntries([...open, ...before]);
}

/** What each lift was last done at in these workouts, the oldest first. */
export const lastDone = (rows: {log?: {ex: string, kind: string, weight: number}[]}[]): Record<string, number> => Object.fromEntries(rows.flatMap((r) => r.log ?? []).filter((l) => l.kind === 'work').map((l) => [l.ex, l.weight]));

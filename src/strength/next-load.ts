/**
 * After a set: what the next set of that lift could weigh, and how many reps to shoot for at each weight. The lifter
 * asked for it mid-workout (Dec 24): "tell me the next weight down and how many reps I should be shooting for".
 *
 * The reps come from the set just done: reps plus reps left is what it could have gone to; Brzycki's equation
 * (reps-at-weight) turns that into the same effort at another weight, less the 2 the program keeps in the tank. It is
 * an estimate, best under 10 reps, so the screen says "about". It is not used where the lifter's own body is most of
 * the load (legs) or a lever is (the leg attachment): there the plan's reps stand.
 * Which weights are offered is the program's rule, not this file's (buddy-plan.ts). Pure.
 */
import { EXERCISES, RIR, atOrBelow, nextWeight, prevWeight, weightsFor } from './library.ts';
import { MOST as FAR } from './program.ts';
import { mayGoUp, lighterTo, missedLow } from './buddy-plan.ts';
import { warmTo, warmWeight } from './planner.ts';
import { climbing } from './warm-weight.ts';
import type { Exercise } from './library.ts';
import type { Session } from './session.ts';
import type { Kit, Row, Step, Work } from './shapes.ts';

/** Nobody is sent past the top of the program's widened range (progression.ts CEILING). */
const MOST = 20;
const LEGS = ['quads', 'glutes', 'hamstrings', 'calves'];

/** Can the reps be worked out for this lift: the number on it is the whole load. */
const fits = (ex: Exercise) => ['each', 'one', 'ez'].includes(ex.load) && !ex.muscles.some((m: string) => LEGS.includes(m));

/**
 * Reps to shoot for at another weight, or null when it can't be said (no reps-left answer, legs, bands, the attachment).
 * @param row the set just done */
export function repsAt(row: Pick<Row, 'ex'|'reps'|'rir'|'weight'|'unsure'|'aim'>, to: number) {
  const ex = EXERCISES[row.ex];
  if (row.rir == null || row.unsure || !(row.weight > 0) || !(to > 0) || !fits(ex)) return null;
  const most = Math.min(row.reps + row.rir, 30); // the equation runs out at 37
  const there = 37 - ((37 - most) * to) / row.weight;
  return Math.max(1, Math.min(MOST, Math.floor(there + 1e-9) - (row.aim ?? RIR[ex.kind])[0]));
}

const later = (session: Session, ex: string) => session.steps.slice(session.i + 1).find((s): s is Work => s.ex === ex && s.kind === 'work') ?? null;

/**
 * The weights to choose from before this lift's next set, lightest first: a step down, the one just lifted, a step up
 * where the program allows it, or would only wait: tapping that one asks first (limits-live.ts).
 * @param row its last logged set, reps left answered
 * @returns [] when there is nothing to choose
 */
export function nextLoads(session: Session, row: Row|null, kit: Kit): {weight: number, reps: number, on: boolean, way: 'down'|'same'|'up'}[] {
  if (!row || row.kind !== 'work' || row.rir == null || ['body', 'band'].includes(row.load ?? '')) return [];
  const plan = later(session, row.ex);
  if (!plan) return [];
  const may = mayGoUp(session, row, kit, session.raised, row.rir > 0 && row.reps >= plan.low);
  const up = may.to ?? (may.code === 'day' ? may.could : null); // on a starting guess the step up is there every set: theirs to tap
  const weights = new Set([lighterTo(session, row, kit), row.weight, up, plan.weight].filter((w) => w != null));
  if (weights.size < 2) return [];
  return [...weights].sort((a, b) => a - b).map((weight: number) => ({
    weight, on: weight === plan.weight, way: weight < row.weight ? 'down' : weight > row.weight ? 'up' : 'same',
    reps: aimAt(row, plan, weight),
  }));
}

/**
 * The same weight as something to set (lift-tile.ts weightWays): a step each way, or any weight the kit has, so a first guess that was far
 * off is one pick away and not a set for every step. Whatever is picked goes the way a step does, with its question (limits-live.ts).
 * Nobody has to say first how many more they could have done: the control stood behind that question, and was missed (Dec 30).
 * @param row its last logged set
 * @returns null: nothing to choose
 */
export function loadAim(session: Session, row: Row|null, kit: Kit, take: (weight: number) => void): Loose|null {
  const plan = row?.kind === 'work' && !['body', 'band'].includes(row.load ?? '') ? later(session, row.ex) : null;
  return plan && row ? aimOf(plan, kit, take, aimAt(row, plan, plan.weight, kit)) : null;
}

/** The most a set can be put to: held for what hurts, or gone on with, never more than the day had, by tap as by voice; a tap down can be taken back. */
export const mostOf = (step: Step) => (step.asIs ? step.day?.weight ?? step.weight : Infinity);

/** @param plan the coming set @param reps to shoot for */
function aimOf(plan: Step, kit: Kit, take: (weight: number) => void, reps: number) {
  const ex = EXERCISES[plan.ex], at = plan.weight, most = mostOf(plan);
  const [up, down] = [nextWeight(ex, kit, at), prevWeight(ex, kit, at)];
  const weights = [...new Set([...weightsFor(ex, kit), at])].filter((w) => w <= most).sort((a, b) => a - b);
  return weights.length < 2 ? null : {
    id: plan.ex, weight: at, reps, unit: ex.load === 'each' ? 'lb each' : 'lb', weights,
    set: (lb: number) => { if (lb !== at && lb <= most) take(lb); },
    up: up == null || up > most ? null : () => take(up), // also on a light day, or a second time: then it asks, and says why (limits-live.ts pick)
    down: down < at ? () => take(down) : null,
  };
}

/**
 * The same for the lift on the screen, at any moment: the one that comes, before its first set too, or the one under way. A set under way
 * keeps its weight, so what is logged is what was lifted: the sets after it get the new one (from: 'next'). In a real workout
 * (Dec 30) the first weights were far off, and until a set of a lift was done nothing on the page could change it.
 * @returns null: it has no weight, or no set left. warm: what it is warmed up with next; fresh: it isn't the lift just done, so "too heavy?" would be read as about that one
 */
export function comingAim(session: Session, kit: Kit, take: (ex: string, weight: number) => void): Loose|null {
  const now = ['ready', 'set'].includes(session.phase), next = now ? session.step : session.next;
  const plan = next && comingSet(session, next.ex);
  if (!plan || ['body', 'band'].includes(plan.load ?? '')) return null;
  const row = session.log.findLast((r) => r.ex === plan.ex && r.kind === 'work') ?? null;
  const aim = aimOf(plan, kit, (lb: number) => take(plan.ex, lb), row && !now ? aimAt(row, plan, plan.weight, kit) : plan.reps);
  const last = session.log.findLast((r) => r.kind === 'work');
  return aim && { ...aim, fresh: now || last?.ex !== plan.ex, warm: session.phase !== 'set' && next.kind === 'warmup' ? next.weight : null, from: session.phase === 'set' && next.kind === 'work' ? 'next' : '' };
}

/** The next working set of a lift that hasn't begun. */
export const comingSet = (session: Session, ex: string) => session.steps.slice(session.i + (session.phase === 'ready' ? 0 : 1)).find((s): s is Work => s.ex === ex && s.kind === 'work') ?? null;

/**
 * Another weight for a lift's sets still to come, the one being set up included, and for its warm-ups: theirs from here on. By voice and by tap.
 * @param {{tap?: boolean}} [o] tap: the set under way keeps its weight, where a voice says what is in their hands; and back at the day's weight nothing was said, so a tap by mistake costs nothing
 */
export function putOn(session: Session, ex: string, lb: number, kit: Kit, { tap = false }: { tap?: boolean } = {}) {
  const now = session.phase === 'ready' || (session.phase === 'set' && !tap), step = session.steps.slice(session.i + (now ? 0 : 1)).find((s) => s.ex === ex && s.kind === 'work');
  const day = step?.day ?? step, back = tap && day?.weight === lb;
  if (step && lb > step.weight) session.raised.add(ex);
  if (back && !session.log.some((r) => r.ex === ex && r.kind === 'work')) session.raised.delete(ex);
  session.setWeight(ex, lb, (n: number) => warmWeight(ex, kit, lb, n), { now });
  session.steps = climbing(warmTo(session.steps, session.i, session.phase === 'ready', ex, lb, kit)
    .map((x) => (x.ex !== ex ? x : x.fixed ? { ...x, full: x.full ?? x.weight, weight: Math.min(x.full ?? x.weight, lb) } : { ...x, told: back ? day.told ?? false : true })), ex); // limits.ts cameFrom
}

/** What a weight was put on the steps with, by hand or by word, and what was heard beside it (session.ts stays, doubt). */
type Theirs = {ex: string, kind: string, weight: number, told?: boolean, stays?: boolean, doubt?: boolean};
/** The workout is laid out anew before its first set ("What do you usually lift?" is answered): a weight they said meanwhile stays, with what was heard beside it. On a day something hurts a heavier one doesn't. */
export function keepTheirs(session: Session, was: Theirs[], kit: Kit) {
  for (const s of new Map(was.filter((x) => x.kind === 'work' && x.told).map((x) => [x.ex, x] as const)).values()) {
    const now = session.steps.find((x) => x.ex === s.ex && x.kind === 'work');
    if (!now || (session.sore && s.weight > now.weight)) continue;
    putOn(session, s.ex, s.weight, kit);
    if (s.stays) session.stays(s.ex);
    if (s.doubt) session.doubt(s.ex);
  }
}
/** They name what they usually lift, by word or by pick: the newest counts, so a weight said for it before that is over. One said after it is theirs again. */
export const nameAgain = (session: Session, lifts: string[]) => { session.steps = session.steps.map((s) => (lifts.includes(s.ex) ? { ...s, told: false } : s)); };

/** At the same weight never more than the plan asks; at another, what the set says, else the plan's own reps. More than a step up the set says little: the low end of the plan then, as by voice, and the next set tells. */
function aimAt(row: Row, step: Step, weight: number, kit: Kit|null = null) {
  const n = repsAt(row, weight);
  const planned = step.plan?.reps ?? step.reps;
  if (n == null) return planned;
  if (kit && weight > (nextWeight(EXERCISES[row.ex], kit, row.weight) ?? weight)) return Math.max(step.plan?.low ?? step.low ?? n, n);
  return weight === row.weight ? Math.min(planned, n) : n;
}

/** Take one of them for this lift's sets still to come. @param kit given: a jump aims for the low end of the plan (aimAt) */
export function takeLoad(session: Session, row: Row, weight: number, kit: Kit|null = null) {
  const plan = later(session, row.ex);
  if (!plan) return;
  if (weight > row.weight) session.raised.add(row.ex);
  else if (plan.weight > row.weight) session.raised.delete(row.ex); // the step up was tapped, then taken back
  session.setLoad(row.ex, weight, aimAt(row, plan, weight, kit));
}

/** A first set that finds the weight: nobody has told us one, so it goes on until they are where they always stop, and the count says the rest. */
export const finds = (step?: Partial<Step>|null) => Boolean(step?.assume && step.guess && !step.told && step.kind === 'work' && step.set === 1 && step.load !== 'body' && step.load !== 'band');

/** A set whose reps are the one thing asked for after it: an open one, and one they went on in. */
export const asksReps = (step?: Partial<Step>|null) => Boolean(step?.open || step?.more);
/** Does this set go on past its number: the last one of a lift some days (build-up.ts), and one that finds the weight, and one they said "keep going" in (ends.ts). The count goes on with them. */
export const goesOn = (step?: Partial<Step>|null) => asksReps(step) || finds(step);

/**
 * What that count makes the next sets, the same day: the weight the planned reps would have ended at the same place with
 * (reps-at-weight), never past FAR times the guess; a step up where the reps can't say (legs, the attachment).
 * @param row the set, its reps told @returns null: it stays
 */
export function found(session: Session, row: Row, kit: Kit): number|null {
  const plan = later(session, row.ex);
  const ex = EXERCISES[row.ex];
  if (!plan || !plan.guess || plan.told || row.set !== 1 || !row.toldReps || !row.aim || row.reps <= plan.high) return null;
  if (mayGoUp(session, row, kit, session.raised, true).to == null) return null; // light today, or another lift for the same arms went up
  if (!fits(ex)) return nextWeight(ex, kit, row.weight);
  const most = Math.min(row.reps + (row.rir ?? row.aim[0]), 30);
  const to = atOrBelow(ex, kit, row.weight * Math.min(FAR, (37 - plan.reps - row.aim[0]) / (37 - most)));
  return to > row.weight ? to : null;
}

/**
 * The reps left were just answered, by tap or voice: the sets to come follow what was lifted. A weight changed on the bar
 * stays changed, and a set that missed the low end takes a step off, which is the rule the screen already states. A weight
 * they picked themselves for the next set is theirs: only its reps follow.
 */
export function followSet(session: Session, row: Row|null|undefined, kit: Kit) {
  if (row?.kind === 'work' && EXERCISES[row.ex].climbs) return; // no weight to take off: the session itself turns the sets to come into slow lowerings (session.ts ranOut)
  if (!row || row.kind !== 'work' || (row.rir == null && !(row.aim && missedLow(session, row)))) return;
  const plan = later(session, row.ex);
  if (plan && session.picked(row.ex)) return takeLoad(session, row, plan.weight, kit);
  const down = missedLow(session, row) ? lighterTo(session, row, kit) : null;
  takeLoad(session, row, down ?? row.weight);
}

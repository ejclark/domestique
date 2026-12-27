/**
 * What talk may change in a workout, and what it may not. The program's own rule for a guessed weight (render.js
 * ADJUST_RULE) is the limit: after a set, one step heavier only when it hit the top of the range with reps to spare,
 * and never twice in a workout, nor two lifts for the same part of the body in one workout, unless they ask for it themselves (finding a first weight is what the guess is for); lighter whenever the lifter wants it or missed the low end. Nothing here adds a set.
 */
import { EXERCISES, nextWeight, prevWeight } from './library.js';
import { AREAS } from './areas.js';
import { weightText } from './words.js';

/** Reps left the program keeps in the tank, where the lifter has not said how close they go. */
const KEEP_BACK = 2;

const steps = (session, ex) => session.steps.slice(session.i + 1).filter((s) => s.ex === ex && s.kind === 'work');
const noLoad = (ex) => EXERCISES[ex].load === 'body';

const areasOf = (ex) => Object.keys(AREAS).filter((a) => AREAS[a].muscles.some((m) => EXERCISES[ex].muscles.includes(m)));
/** Another lift for the same part of the body that already went up today, and the part. */
function wentUp(ex, raised) {
  for (const other of raised) {
    const area = other !== ex && areasOf(other).find((a) => areasOf(ex).includes(a));
    if (area) return { area, ex: other, name: EXERCISES[other].name };
  }
  return null;
}

/**
 * May this lift go up a step now? @param {import('./session.js').Session} session @param {object|null} row its last logged set
 * @param {boolean} [theirs] they asked for it themselves: while a weight is still a starting guess, their word goes, every set
 * @returns {{to: number|null, why: string, code?: 'day'|'plan', could?: number, by?: string}} to: the next weight, or null with the reason, worded to the lifter;
 *   code and could: the program would wait, and what they could still take on their own word (limits-live.js); by: the lift that went up instead
 */
export function mayGoUp(session, row, kit, raised, theirs = false) {
  if (!row || row.kind !== 'work' || noLoad(row.ex)) return { to: null, why: "there's nothing to add on this one" };
  const left = steps(session, row.ex);
  const plan = left[0] ?? null;
  if (plan?.light) return { to: null, why: 'this one stays light today' };
  if (!plan) return { to: null, why: 'that was its last set today' };
  const to = nextWeight(EXERCISES[row.ex], kit, row.weight);
  if (to == null) return { to: null, why: "that's as heavy as your gear goes" };
  const other = wentUp(row.ex, raised);
  // small muscles take a new load slowest: for the arms it holds for their own ask too, short of saying the number itself
  if (other && (other.area === 'arms' || !(theirs && plan.guess))) return { to: null, code: 'day', could: to, by: other.ex, why: `one ${AREAS[other.area].name.toLowerCase().replace(/s$/, '')} lift goes up in a day, and that was ${other.name}` };
  if (theirs && plan.guess) return { to, why: '' };
  if (raised.has(row.ex)) return { to: null, code: 'plan', could: to, why: 'it already went up once today' };
  if (!plan.guess) return { to: null, code: 'plan', could: to, why: 'it goes up next session if today goes well' };
  if (row.unsure) return { to: null, why: 'nobody said how many the last set was' };
  const keep = plan.assume ? plan.rir[0] : KEEP_BACK;
  const need = plan.high + keep - row.reps; // reps left that would make room for more weight; 4 is the most anyone reports
  if (row.rir == null && need <= 4) return { to: null, why: `only with ${need} or more left in the tank` };
  if (need > Math.min(4, row.rir ?? 0)) return { to: null, why: `you'd want ${plan.high} reps with ${keep} to spare first` };
  return { to, why: '' };
}

/** One step down for the sets of this lift still to come. null: none left, or already the lightest. */
export function lighterTo(session, row, kit) {
  if (!row || noLoad(row.ex) || !steps(session, row.ex).length) return null;
  const step = (w) => prevWeight(EXERCISES[row.ex], kit, w);
  let to = step(row.weight);
  if (row.weight - to < 1) to = step(to); // the fixed 8s down to a dial at 7.5 is a trip for nothing
  return to < row.weight ? to : null;
}

/** Did the set miss the low end of the range? Then a step lighter is the program's own rule. Not on a count nobody has confirmed (unsure). */
export const missedLow = (session, row) => {
  const plan = row && steps(session, row.ex)[0];
  return Boolean(plan && !row.unsure && row.reps < plan.low);
};

/** What the program allows for the last lift, as one line for Claude. */
export function weightLine(session, row, kit, raised) {
  if (!row || row.kind !== 'work' || noLoad(row.ex)) return '';
  const words = (w) => weightText({ load: row.load, weight: w });
  const up = mayGoUp(session, row, kit, raised);
  const down = lighterTo(session, row, kit);
  return `${row.name} is at ${words(row.weight)}. Lighter: ${down == null ? 'not possible' : `allowed, ${words(down)}`}. Heavier: ${up.to == null ? `not allowed, ${up.why}` : `allowed if they want it, ${words(up.to)}`}.`;
}

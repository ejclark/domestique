/**
 * The warm-up's own weight, in the lifter's words: "warm up with 12 pounds". It was let go as talk, and "start with 12" before the first set
 * took the sets themselves down, with a warm-up lighter still (Jan 1).
 */
import { EXERCISES, atOrBelow } from './library.ts';
import type { Session } from './session.ts';

const LB = '(?:the )?(\\d{1,3})( 5)?s?( pounds?| lbs?)?';
const LEAD = '^(?:(?:so|ok|okay|alright|yeah|and|well|then|actually|i think|maybe|just|please|coach|no|nope|i mean|i said) )*';
const WANT = '(?:(?:im|i am) )?(?:(?:going to|gonna|ill|i will|lets|let me|i want to|i wanna|id like to|i would like to|i need to|can i|can we|could i|could we) )?(?:just )?';
const VERB = '(?:make|change|set|put|use|do|give me|start with|start at|go with|lets do|ill do|ill use|lets use)';
const WARM = '(?:(?:the|my|a|this|first) )*warm ?ups?(?: sets?| weight)?';
const END = '(?: (?:please|first|today|instead|then|now|(?:in |on )?each(?: hand| side)?))*$';
/** "Warm up with 12", "make the warm-up 12", "12 for the warm-up". */
const WARMS = [
  `${LEAD}${WANT}warm(?:ing)? ?up (?:with|at|using)`,
  `${LEAD}(?:can (?:you|we) |could you )?(?:make|change|set|put|start|drop|lower|raise|switch|bump) ${WARM}(?: (?:to|at|with|up to|down to))?`,
].map((r) => new RegExp(`${r} ${LB}${END}`));
/** "Warm-up, 12 pounds", "warm-up at 12". */
const NAMED = new RegExp(`${LEAD}${WARM} (at |to )?${LB}${END}`);
const FOR_IT = new RegExp(`${LEAD}(${VERB} )?${LB} (for|on|in) ${WARM}${END}`);

/**
 * The weight for the warm-up in a whole line, or null.
 * @param d the line with its numbers as digits (heard.ts) */
export function warmIn(d: string): {type: 'weight', weight: number, warm: true}|null {
  const is = (whole: string, half: string|undefined) => ({ type: 'weight' as const, weight: Number(whole) + (half ? 0.5 : 0), warm: true as const });
  const m = WARMS.map((r) => d.match(r)).find(Boolean);
  if (m) return is(m[1], m[2]);
  const on = d.match(NAMED) ?? d.match(FOR_IT);
  return on && (on[1] || (on[4] && !['on', 'in'].includes(on[5]))) ? is(on[2], on[3]) : null; // "8 on the warm-up" may be how many they did, "10 pounds on the warm-up" what it was
}

/** "Start with 12": about what comes first. "My starting weight is 12" and "start with 12 from now on" are about the lift. */
export const startsIn = (line: string): boolean => /\b(start|starting)( me| it| that| off)* (with|at|on)\b/.test(line);

/** A weight asked for in any other line with the warm-up in it is the warm-up's, never the sets'. Not "make it 30 after the warm-up". */
export const ofWarm = (line: string): boolean => /\bwarm(ing)? ?ups?\b/.test(line) && !/\b(after|skip|no|without|past)( (the|my|a))? warm/.test(line);

/**
 * The warm-up that comes, or is under way, and the sets it is for: of the lift at hand, or of a later one where that has no weight.
 * @param last the one before the sets, for "the second warm-up" @returns null: none is left */
export function warmAhead(session: Session, last = false): {at: number, sets: Session['steps'][number]}|null {
  const { steps, i, phase } = session, from = phase === 'rest' ? i + 1 : i, hand = steps[from];
  const mine = (x: {kind: string, help?: boolean, weight: number, ex: string}) => x.kind === 'warmup' && !x.help && x.weight > 0 && (x.ex === hand.ex || ['body', 'band'].includes(hand.load));
  const at = steps.findIndex((x, k) => k >= from && mine(x) && !(last && steps[k + 1]?.kind === 'warmup'));
  const sets = at < 0 ? null : steps.find((x, k) => k > at && x.kind === 'work' && x.ex === steps[at].ex);
  return sets ? { at, sets } : null;
}

/**
 * That weight on the warm-up that comes, and no later one of the lift lighter than it. Theirs from here on (fixed): another weight for
 * the sets leaves it, but for one below it (next-load.ts putOn).
 * @returns what it weighs now: the nearest their gear sets; null: more than the sets */
export function putWarm(session: Session, want: number, kit: Parameters<typeof atOrBelow>[1], last = false): number|null {
  const { at, sets } = warmAhead(session, last), lb = atOrBelow(EXERCISES[sets.ex], kit, want);
  if (lb > sets.weight) return null;
  session.steps = session.steps.map((x, k) => (k < at || x.kind !== 'warmup' || x.ex !== sets.ex || (k > at && x.weight >= lb) ? x : { ...x, weight: lb, full: lb, fixed: true, told: true }));
  return lb;
}

/** No later warm-up of a lift lighter than the one before it, once one of them is their own. */
export const climbing = (steps: Session['steps'], ex: string): Session['steps'] => steps.reduce((done, x) => {
  const before = done.at(-1);
  return [...done, x.kind === 'warmup' && x.ex === ex && !x.fixed && before?.fixed && before.ex === ex && x.weight < before.weight ? { ...x, weight: before.weight } : x];
}, [] as Session['steps']);

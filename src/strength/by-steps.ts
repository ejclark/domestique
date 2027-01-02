/**
 * What the plus and the minus on the screen do, said: "five pounds lighter", "take a rep off". Only a whole line counts, and a line that
 * could be pounds or reps ("five less") is neither: heard.ts leaves it to be talk. "One more" stays what was left in the tank. Nor is one
 * that counts sets ("one down"), or lost its "to" ("go up 30" is 30, never 30 more), or plans the next set's reps ("one less next time").
 */

const OPEN = '^(?:(?:so|ok|okay|alright|yeah|no|and|well|then|actually|maybe|just|please|lets|can we|can you|could you|i want to|i need to|coach) )*';
const SHUT_REPS = '(?: (?:please|now|then|instead|on that|on that one|on that set|from (?:that|it|there)))*$';
const SHUT = '(?: (?:please|now|then|next|next time|next set|instead|on that|on that one|on it|on this|on this one|for the next set|for the next one|from (?:that|it|there)))*$';
const IT = '(?: (?:it|that|this|them|me|the (?:weight|load|dumbbells?)))?';
const LB = '(?:another |by )?(\\d{1,2})( 5)?( more| extra)?( pounds?| lbs?)?';
const line = (r, shut = SHUT) => new RegExp(OPEN + r + shut);
const repLine = (r) => line(r, SHUT_REPS);
/** Steps people name without "pounds"; anything else said that way is likelier the weight itself. */
const BARE_STEPS = [2.5, 5, 10];
const MOST_UP_BY = 10;

/** [which way, the words, whether pounds have to be named ("add five" may be reps), whether a "to" may have been lost] */
const POUNDS: [number, RegExp, boolean|'more', boolean?][] = [
  [-1, line(`(?:(?:go|come|move|step|bring|knock|drop|bump|take|dial)${IT} down|(?:lower|reduce|decrease)${IT}) ${LB}`), false, true],
  [-1, line(`down ${LB}`), true, true],
  [-1, line(`(?:(?:take|knock|drop|cut)(?: off)?|minus|subtract) ${LB}(?: off)?`), true],
  [-1, line(`(?:(?:go|make it|make that|do) )?${LB} lighter`), false],
  [-1, line(`(?:(?:go|make it|make that|do) )?${LB} down`), true],
  [-1, line(`(?:(?:go|make it|make that|do|with) )?${LB} less`), true],
  [1, line(`(?:(?:go|come|move|step|bring|bump|take|dial)${IT} up|(?:raise|increase|bump)${IT}) ${LB}`), false, true],
  [1, line(`up ${LB}`), true, true],
  [1, line(`(?:add|plus|(?:put|throw) on|(?:give|get) me|do|go|go for|try)? ?${LB}`), 'more'],
  [1, line(`(?:(?:go|make it|make that|do) )?${LB} heavier`), false],
  [1, line(`(?:(?:go|make it|make that|do) )?${LB} up`), true],
];

/** @param t in lower case, no marks, numbers as digits (heard.ts digits) @returns pounds, up or down */
export function poundsBy(t: string): number|null {
  if (/\bi (want|need) to (drop|cut|take|lose)\b/.test(t)) return null; // likelier off themselves
  for (const [way, r, needs, to] of POUNDS) {
    const m = t.match(r);
    if (!m) continue;
    if (needs && !m[4]) continue;
    if (needs === 'more' && !m[3] && !/\b(add|plus|on|another)\b/.test(t)) continue; // "five pounds" is a weight
    const lb = Number(m[1]) + (m[2] ? 0.5 : 0);
    if (!m[4] && !BARE_STEPS.includes(lb)) continue;
    if (to && lb > MOST_UP_BY && !/\bby\b/.test(t)) continue;
    if (lb > 0 && lb <= 50) return way * lb;
  }
  return null;
}

const N = '(a|an|one|1|two|2|three|3)';
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3 };
const I = '(?:(?:i|it was|that was|make it|make that|i think i|i only|i actually) )?(?:(?:did|got|had|was) )?';
const FEWER = [
  repLine(`${I}${N} (?:reps? )?(?:less|fewer|short)(?: reps?)?`),
  repLine(`(?:take|knock|drop) ${N}(?: reps?)? off`),
  repLine(`(?:(?:take|knock|drop) off |minus |subtract )${N}(?: reps?)?`),
  repLine(`(?:take|drop|lose) ${N} reps?`),
];
const MORE = [
  repLine(`(?:add|plus) ${N}(?: more)?(?: reps?)?`),
  repLine(`${N} reps? more`),
  repLine(`(?:i|i actually|i think i) did ${N} (?:more|extra)(?: one| reps?)?(?: than (?:that|it says))?`),
];
/** @param t in lower case, no marks @returns reps more or fewer than the set is kept as */
export function repsBy(t: string): number|null {
  if (/\b(next|lets|want|need|can|could)\b/.test(t)) return null; // a plan, and the set is done
  for (const [way, all] of [[-1, FEWER], [1, MORE]] as [number, RegExp[]][]) for (const r of all) {
    const n = t.match(r)?.[1];
    if (n) return way * (NUM[n] ?? Number(n));
  }
  return null;
}

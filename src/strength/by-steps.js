/**
 * What the plus and the minus on the screen do, said: "five pounds lighter", "take a rep off". Only a whole line counts, and a line that
 * could be pounds or reps ("five less") is neither: heard.js leaves it to be talk. "One more" stays what was left in the tank.
 */

const OPEN = '^(?:(?:so|ok|okay|alright|yeah|no|and|well|then|actually|maybe|just|please|lets|can we|can you|could you|i want to|i need to|coach) )*';
const SHUT = '(?: (?:please|now|then|next|next time|next set|instead|on that|on that one|on it|on this|on this one|for the next set|for the next one|from (?:that|it|there)))*$';
const IT = '(?: (?:it|that|this|them|me|the (?:weight|load|dumbbells?)))?';
const LB = '(?:another |by )?(\\d{1,2})( 5)?( more| extra)?( pounds?| lbs?)?';
const line = (r) => new RegExp(OPEN + r + SHUT);

/** [which way, the words, whether pounds have to be named: "add five" may be reps] */
const POUNDS = [
  [-1, line(`(?:(?:go|come|move|step|bring|knock|drop|bump|take|turn|dial)${IT} down|down|(?:lower|reduce|decrease)${IT}) ${LB}`), false],
  [-1, line(`(?:(?:take|knock|drop|cut)(?: off)?|minus|subtract|lose) ${LB}(?: off)?`), true],
  [-1, line(`(?:(?:go|make it|make that|thats|do) )?${LB} (?:lighter|down)`), false],
  [-1, line(`(?:(?:go|make it|make that|do|with) )?${LB} less`), true],
  [1, line(`(?:(?:go|come|move|step|bring|bump|take|turn|dial)${IT} up|up|(?:raise|increase|bump)${IT}) ${LB}`), false],
  [1, line(`(?:add|plus|(?:put|throw) on|(?:give|get) me|do|go|go for|try)? ?${LB}`), 'more'],
  [1, line(`(?:(?:go|make it|make that|do) )?${LB} (?:heavier|up)`), false],
];

/** @param {string} t in lower case, no marks, numbers as digits (heard.js digits) @returns {number|null} pounds, up or down */
export function poundsBy(t) {
  for (const [way, r, needs] of POUNDS) {
    const m = t.match(r);
    if (!m) continue;
    if (needs && !m[4]) continue;
    if (needs === 'more' && !m[3] && !/\b(add|plus|on|another)\b/.test(t)) continue; // "five pounds" is a weight
    const lb = Number(m[1]) + (m[2] ? 0.5 : 0);
    if (lb > 0 && lb <= 50) return way * lb;
  }
  return null;
}

const N = '(a|an|one|1|two|2|three|3)';
const NUM = { a: 1, an: 1, one: 1, two: 2, three: 3 };
const I = '(?:(?:i|it was|that was|make it|make that|i think i|i only|i actually) )?(?:(?:did|got|had|was) )?';
const FEWER = [
  line(`${I}${N} (?:reps? )?(?:less|fewer|short)(?: reps?)?`),
  line(`(?:take|knock|drop) ${N}(?: reps?)? off`),
  line(`(?:(?:take|knock|drop) off |minus |subtract )${N}(?: reps?)?`),
  line(`(?:take|drop|lose) ${N} reps?`),
];
const MORE = [
  line(`(?:add|plus) ${N}(?: more)?(?: reps?)?`),
  line(`${N} reps? more`),
  line(`(?:i|i actually|i think i) did ${N} (?:more|extra)(?: one| reps?)?(?: than (?:that|it says))?`),
];
/** @param {string} t in lower case, no marks @returns {number|null} reps more or fewer than the set is kept as */
export function repsBy(t) {
  for (const [way, all] of [[-1, FEWER], [1, MORE]]) for (const r of all) {
    const n = t.match(r)?.[1];
    if (n) return way * (NUM[n] ?? Number(n));
  }
  return null;
}

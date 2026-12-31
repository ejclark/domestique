/**
 * A set that ended before its last rep: "one short", "couldn't get the last two". How many were left has an answer for one more or four
 * more, and had none for this (Eric, Dec 31). What is kept is the reps really done, the plan's less that many, with none left. A number
 * of reps somebody has given wins, whichever came first, and nothing is ever taken off that.
 */

const N = { a: 1, one: 1, two: 2, to: 2, too: 2, couple: 2, three: 3, four: 4, for: 4, five: 5, six: 6 };
const num = (w) => (w === undefined ? null : /^\d+$/.test(w) ? Number(w) : N[w] ?? null);
const NUM = '(\\d|one|two|to|too|three|four|for|five|six)';
const OPEN = '^(?:(?:so|ok|okay|alright|yeah|no|and|well|then|actually|maybe|about|like|just|probably|i think|i guess|done|failed|oh|man|uh|um) )*';
const SHUT = '(?: (?:there|today|that time|this time|on that|on that one|on that set|on this one|of them|though|sorry|i think|i guess))*$';
const line = (r) => new RegExp(`${OPEN}(?:${r})${SHUT}`);

/** "One short", "I was two reps short", "came up one short of ten". */
const SHORT = line(`(?:(?:i|it|that) )?(?:(?:was|am|were|im|came up|come up|fell|stopped|ended|ended up|got) )?(?:(?:about|maybe|like|just|only) )?(a|${NUM.slice(1, -1)})(?: reps?)? (?:short|shy)(?: of (?:it|that|the (?:plan|goal|target|set|end)|\\w+))?`);
const BY = line(`(?:(?:i|it|that) )?(?:(?:was|am|were|im|came up|fell|stopped) )?(?:short|shy) by (?:about |like )?${NUM}(?: reps?)?`);
/** "Two or more short": the number still has to be told. */
const MORE = line(`(?:(?:i|it|that) )?(?:(?:was|im|came up|fell) )?(?:${NUM} or more|more than one|a few|a couple|several|\\d (?:or|to) \\d)(?: reps?)? short`);
/** "Couldn't get the last two", "missed the last rep", "failed on the last one". */
const NOT_GOT = "(?:(?:i|we|but|but i) )?(?:just )?(?:(?:couldnt|could not|didnt|did not|wasnt able to|was not able to|unable to|cant|can not|cannot) (?:quite |even |really )?(?:get|do|finish|make|hit|complete|manage|lift|push|press|squeeze)(?: out| up| off| in)?|missed|(?:failed|failing)(?: on| at)?|dropped|skipped|had to (?:skip|drop))";
const LAST = line(`${NOT_GOT} (?:the|that|my) (?:very )?(?:last|final) (?:(?:${NUM.slice(1, -1)}|couple|few|rep|reps)\\b(?: of)?(?: reps?| ones?)?)`);
const WHICH = new RegExp(`(?:last|final) (${NUM.slice(1, -1)}|couple|few|reps?)\\b`);
/** "Couldn't finish the set": some short, and nobody has said how many. */
const NOT_ALL = line('(?:(?:i|but|but i) )?(?:just )?(?:couldnt|could not|wasnt able to|cant|cannot)(?: quite)? (?:finish|complete)(?: (?:it|that|them|that one|that set|the set|them all|all of them))?');
/** "Negative two": under nothing left. */
const NEGATIVE = line(`negative ${NUM}(?: reps?)?`);

/**
 * @param {string} t in lower case, no marks @returns {{n: number|null}|null} how many of the plan's reps were missing; n null: some, and how many has to be asked. null: about something else
 */
export function shortIn(t) {
  if (MORE.test(t) || NOT_ALL.test(t)) return { n: null };
  const m = SHORT.exec(t) ?? BY.exec(t) ?? NEGATIVE.exec(t);
  if (m) return { n: num(m[1]) };
  if (!LAST.test(t)) return null;
  const w = WHICH.exec(t)?.[1];
  return { n: w === 'few' || w === 'reps' ? null : w === 'rep' ? 1 : num(w) };
}

/** How many numbers a count is offered as: the likely ones, and another way to any (our own number). */
const COUNTS = 5;

/** The set ended before its last rep (short-set.js): beside how many more there were. */
export const SHORTS = [['s2', '2+ short'], ['s1', '1 short']];
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, k) => from + k);
/** The likely counts of a set, as it is kept now. fewer: it was less than that. @param {number} reps @param {boolean} [fewer] */
export const likely = (reps, fewer = false) => (fewer ? range(Math.max(1, reps - COUNTS), Math.max(1, reps - 1)) : range(Math.max(1, reps - 1), Math.max(1, reps - 1) + COUNTS - 1));

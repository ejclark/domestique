/**
 * Do the marks on how he says things make a real difference in a talk? (how-said-talk.html, ADR 0147.) The rule stood here before the first talk.
 *
 * Each talk tosses a coin: Claude gets his words with the marks, or the same words without them. He doesn't know which until he has answered one question,
 * "Did it get what you meant?", yes or not quite. After sixteen talks the marks stay only if both hold:
 *   - with the marks, "yes" came at least 40 points in 100 more often than without;
 *   - a gap that large, or larger, would come by chance in fewer than 10 of 100 such trials (Fisher's exact test, one-sided).
 * Anything else, a tie or a small gain included, and they go. With fewer than five talks on a side it goes on until both have five.
 * It ends early when no answer still to come could keep them.
 * What that finds, played 4,000 times: marks that do nothing stay in 4 of 100 trials at most. Yes in 9 of 10 talks against 3 of 10 is found in 80 of 100, 9 against 5 in 42,
 * 8 against 5 in 27. So a large difference shows and a small one doesn't, and a small one isn't worth keeping them for.
 */
export const RULE = { talks: 16, side: 5, gap: 0.4, chance: 0.1 };

const choose = (n, k) => { let c = 1; for (let i = 1; i <= k; i += 1) c = (c * (n - k + i)) / i; return k < 0 || k > n ? 0 : c; };
/** The chance of at least so many of the yeses falling on the marked side, if the marks did nothing. @param {number} a yes with marks, of @param {number} m @param {number} b yes without, of @param {number} n */
export function byChance(a, m, b, n) {
  let p = 0;
  for (let k = a; k <= Math.min(m, a + b); k += 1) p += choose(m, k) * choose(n, a + b - k);
  return p / choose(m + n, a + b);
}
const holds = ({ a, m, b, n }) => m >= RULE.side && n >= RULE.side && a / m - b / n >= RULE.gap && byChance(a, m, b, n) < RULE.chance;
const ended = ({ m, n }) => m + n >= RULE.talks && m >= RULE.side && n >= RULE.side;

/** @param {{marks: boolean, got: boolean}[]} list talks that count, judged @returns {{m: number, a: number, n: number, b: number, verdict: 'keep'|'drop'|null, left: number}} a of m with marks, b of n without; left: at least so many talks to go */
export function standing(list) {
  const on = list.filter((x) => x.marks), off = list.filter((x) => !x.marks), s = { m: on.length, a: on.filter((x) => x.got).length, n: off.length, b: off.filter((x) => x.got).length };
  const left = Math.max(RULE.talks - list.length, Math.max(0, RULE.side - s.m) + Math.max(0, RULE.side - s.n));
  let hope = false; // the best that can still come: yes on every marked talk, no on every other
  for (let k = 0; k <= left; k += 1) hope ||= holds({ a: s.a + k, m: s.m + k, b: s.b, n: s.n + left - k });
  return { ...s, left: ended(s) ? 0 : left, verdict: ended(s) ? (holds(s) ? 'keep' : 'drop') : hope ? null : 'drop' };
}

/** A fair coin. */
export const toss = (rnd = crypto.getRandomValues(new Uint8Array(1))[0]) => rnd % 2 === 1;

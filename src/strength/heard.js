/**
 * Hands-free: what the lifter said, as an action. Optional (Chrome's
 * speech recognition); the big buttons always work.
 *   "done" / "finished" / "next"    → the set is done
 *   "zero" ... "four", "none"        → reps left in the tank
 *   "skip"                           → cut the rest short
 *   "more time" / "add 30"           → 30 s more rest
 */
const NUM = { zero: 0, none: 0, nothing: 0, oh: 0, one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, tree: 3, four: 4, for: 4, more: 4 };

/** @param {string} text @returns {{type: 'done'|'skip'|'more'}|{type: 'rir', n: number}|null} */
export function parseHeard(text) {
  const t = String(text ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim();
  if (!t) return null;
  if (/\b(done|finished|next|got it)\b/.test(t)) return { type: 'done' };
  if (/\bskip\b/.test(t)) return { type: 'skip' };
  if (/\b(more time|add 30|thirty more|30 more)\b/.test(t)) return { type: 'more' };
  const words = t.split(/\s+/);
  for (const w of words.reverse()) {
    if (/^[0-4]$/.test(w)) return { type: 'rir', n: Number(w) };
    if (w in NUM) return { type: 'rir', n: NUM[w] };
  }
  return null;
}

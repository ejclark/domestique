/**
 * Changes of rules, tried in a copy: [file, what is there, what it becomes]. A try is a question asked of a whole season, not a
 * decision: the files belong to the app, and a try that no longer fits its file says so and stops. Join two with a plus:
 * --try one+two. `does`: what those who do the reps on screen do instead, where the screen asks for something else.
 */
/** The tries of Dec 24 (room, open, down, swap, weeks, ladder, apart, once, again, near) are the rules now: ADR 0082. */
const P = 'src/strength/progression.js';
export const TRIES = {
  twice: { says: 'a weight that misses the range on every set gets a second workout before it comes down',
    edits: [[P, "    return { action: 'hold', weight: lighter, reps: item.low, from, why: 'missed' };", "return item.last === 'missed' ? { action: 'hold', weight: lighter, reps: item.low, from, why: 'missed' } : { ...hold, why: 'missed' };"], [P, "last: n.why === 'again' ? 'again'", "last: ['again', 'missed'].includes(n.why) ? n.why"]] },
};

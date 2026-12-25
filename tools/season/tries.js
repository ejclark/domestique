/**
 * Changes of rules, tried in a copy: [file, what is there, what it becomes]. A try is a question asked of a whole season, not a
 * decision: the files belong to the app, and a try that no longer fits its file says so and stops. Join two with a plus:
 * --try room+swap. `does`: what those who do the reps on screen do instead, where the screen asks for something else.
 */
const P = 'src/strength/progression.js';
export const TRIES = {
  room: { says: '"4 or more left" on every set takes the next step, whether or not the weight is still a guess',
    edits: [[P, 'if (item.guess && !item.light && up', 'if (!item.light && up']] },
  open: { says: 'the last set of a lift is asked as "as many as you can, keep the usual few back"; two or more over the top of the range takes the next step, with nothing to answer', does: 'last',
    edits: [[P, '  // a starting guess that left 4', `  if (up != null && !item.light && sets.length > 1 && sets.at(-1).reps >= item.high + 2 && sets.every((s) => s.reps >= item.low)) return { action: 'up', weight: up, reps: item.low, from };
  // a starting guess that left 4`]] },
  down: { says: 'a workout where every set missed the range, and no lighter weight was taken, starts one step lighter next time',
    edits: [[P, 'if (!sets.length) return { action', `const missed = sets.length > 0 && ex.load !== 'body' && sets.every((s) => s.reps < item.low);
  if (missed && sets.every((s) => s.weight === from)) return { action: 'hold', weight: prevWeight(ex, kit, from), reps: item.low, from, why: 'short' };
  if (!sets.length) return { action`], [P, 'nextWeight, startFor }', 'nextWeight, prevWeight, startFor }']] },
  swap: { says: 'the swapped-in raise starts at 5 lb and the kickback at 5 lb, not 15 and 8',
    edits: [['src/strength/program.js', "'lateral-raise': ['lean-lateral-raise', 15]", "'lateral-raise': ['lean-lateral-raise', 5]"], ['src/strength/program.js', "triceps: ['kickback', 8]", "triceps: ['kickback', 5]"]] },
  weeks: { says: 'the five weeks before a swap are counted from the first day of the four-day plan, not from the day the app was first opened',
    edits: [['src/strength/build-up.js', 'weekInfo(s.startAt, s.now)', 'weekInfo(s.planAt ?? s.startAt, s.now)']] },
  ladder: { says: 'the bonus keeps its own number of sets, and no lift goes over five',
    edits: [['src/strength/program.js', 'const sets = slot.sets + (mine.addSets ?? 0);', 'const sets = day.id === BONUS ? slot.sets : Math.min(5, slot.sets + (mine.addSets ?? 0));']] },
  apart: { says: 'the easy day counts as an upper day, so Upper 1 does not come the morning after it',
    edits: [['src/strength/week-plan.js', 'const slot = (id) => (order.includes(id)', 'const slot = (id) => (id === EASY ? 0 : order.includes(id)']] },
  once: { says: 'what comes after this week is read from next week\'s own plan, so a Monday done on Saturday is not offered again on Sunday',
    edits: [['src/strength/week-plan.js', "  const { days: order, on } = SPLITS[s.days];\n  return { id: order[0], at: dayAt(cells[0].at, 7 + on[0]) };", "  const next = planWeek({ ...s, now: dayAt(cells[0].at, 7) }).cells.find((x) => x.state === 'plan');\n  return { id: next.id, at: next.at };"]] },
};

/**
 * Changes of rules, tried in a copy: [file, what is there, what it becomes]. A try is a question asked of a whole season, not a
 * decision: the files belong to the app, and a try that no longer fits its file says so and stops. Join two with a plus:
 * --try room+reach+keep.
 */
const P = 'src/strength/progression.js';
export const TRIES = {
  room: { says: '"4 or more left" on every set takes the next step, whether or not the weight is still a guess',
    edits: [[P, 'if (item.guess && !item.light && up', 'if (!item.light && up']] },
  reach: { says: 'up only when the next step still leaves the low end of the range, by the page\'s own equation (next-load.js); until then a rep more, up to 20',
    edits: [
      [P, "const up = ex.load === 'body' ? null : nextWeight(ex, kit, from);", `const up = ex.load === 'body' ? null : nextWeight(ex, kit, from);
  const bodyLift = !['plates'].includes(ex.load) && ex.muscles.some((m) => ['quads', 'glutes', 'hamstrings', 'calves'].includes(m));
  const fits = up == null || bodyLift || ex.load === 'band' || !(from > 0) || sets.every((s) => s.reps >= CEILING.high || 37 - ((37 - Math.min(30, s.reps + (s.rir ?? 2))) * up) / s.weight >= item.low);`],
      [P, 'if (!topAll || tooClose) return hold;', `if (!topAll || tooClose) return hold;
  if (!fits) return { ...hold, reps: Math.min(CEILING.high, fewest + 1), high: Math.min(CEILING.high, fewest + 1) };`],
    ] },
  keep: { says: 'next time starts at the heaviest weight that made the range today, not at the weight of the last set',
    edits: [
      [P, 'const from = sets.length ? sets[sets.length - 1].weight : item.weight;', `const made = sets.filter((s) => s.reps >= item.low).map((s) => s.weight);
  const from = made.length ? Math.max(...made) : sets.length ? sets[sets.length - 1].weight : item.weight;`],
      [P, 'const fewest = Math.min(...sets.map((s) => s.reps));', 'const fewest = Math.min(...sets.filter((s) => s.weight === from).map((s) => s.reps));'],
      [P, 'const topAll = sets.every((s) => s.reps >= item.high);', 'const topAll = sets.every((s) => s.reps >= item.high && s.weight >= from);'],
    ] },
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
  stall: { says: 'the progress screen calls a lift stalled when its last four times brought nothing, not when it is under its first try',
    edits: [['src/strength/finish-line.js', "same.length >= STALL ? 'stuck'", "same.length >= STALL && !((best.weight - same.at(-STALL).weight || best.reps - same.at(-STALL).reps) > 0) ? 'stuck'"]] },
};

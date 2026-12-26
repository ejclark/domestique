/**
 * What goes wrong in a season, one check a fault. Each says in words what counts, and returns the moments it happened:
 * none is a clean season. `app: true` checks need nothing but what the app itself was told or did, so they can't be blamed on
 * the made-up lifter; the others compare the app with what was true of the lifter, and are only as good as he is.
 */
const last = (list) => list.at(-1);
const top = (sets) => Math.max(...sets.map((s) => s.weight));
const DAYS_A_WEEK = 4;

/** Every time a lift was done, oldest first. @returns {Record<string, object[]>} */
function byLift(s) {
  const out = {};
  let easy = -99;
  for (const w of s.workouts) {
    if (w.dayId === 'easy') easy = w.day;
    if (w.dayId === 'bonus' || w.dayId === 'easy') continue;
    for (const it of w.asked) {
      const sets = w.sets.filter((x) => x.ex === it.ex);
      if (sets.length) (out[it.ex] ??= []).push({ ...it, day: w.day, week: w.week, planned: it.sets, sets, sinceEasy: easy > (last(out[it.ex])?.day ?? -99) });
    }
  }
  return out;
}
const loaded = (R, ex) => !['body', 'band'].includes(R.EXERCISES[ex].load);
/** Runs of `n` or more things in a row. */
const runs = (list, is, n) => {
  let k = 0;
  let hits = 0;
  for (const x of list) { k = is(x) ? k + 1 : 0; if (k === n) hits += 1; }
  return hits;
};

/** @type {{id: string, app?: boolean, says: string, find: (s: object, R: object, lifts: Record<string, object[]>) => object[]}[]} */
export const CHECKS = [
  { id: 'told-too-light', app: true, says: 'the lifter said 4 or more left on every set, three workouts running, and the weight stayed',
    find: (s, R, lifts) => Object.entries(lifts).filter(([ex]) => loaded(R, ex)).flatMap(([ex, list]) => {
      const easy = (x) => x.sets.every((z) => z.says === 4 && z.reps >= z.asked);
      const n = runs(list.map((x, i) => easy(x) && (!i || top(x.sets) <= top(list[i - 1].sets))), Boolean, 3);
      return n ? [{ ex }] : [];
    }) },
  { id: 'up-then-back', says: 'the weight went up, the first try at it failed, and the next workout was back at the old weight', app: true,
    find: (s, R, lifts) => Object.entries(lifts).filter(([ex]) => loaded(R, ex)).flatMap(([ex, list]) => list.flatMap((x, i) => {
      const next = list[i + 1];
      return i && x.last === 'up' && !x.guess && next && next.weight < x.weight ? [{ ex, week: x.week, from: list[i - 1].weight, to: x.weight }] : [];
    })) },
  { id: 'lost-for-good', app: true, says: 'a set missed the range, the weight came down, and three workouts later it was still down though every set since was made with 4 or more left',
    find: (s, R, lifts) => Object.entries(lifts).filter(([ex]) => loaded(R, ex)).flatMap(([ex, list]) => list.flatMap((x, i) => {
      const down = last(x.sets).weight < x.sets[0].weight;
      const after = list.slice(i + 1, i + 4);
      return down && after.length === 3 && after.every((y) => top(y.sets) < x.sets[0].weight) && after.slice(1).every((y) => y.sets.every((z) => z.says === 4)) ? [{ ex, week: x.week }] : [];
    })) },
  { id: 'swap-too-heavy', says: 'a lift the program swapped in opened at a weight they could not lift even half the lowest reps with',
    find: (s, R, lifts) => Object.entries(lifts).flatMap(([ex, list]) => (list[0].slot !== ex && list[0].last !== 'harder' && list[0].sets[0].reps < list[0].low / 2 ? [{ ex, week: list[0].week, weight: list[0].weight, reps: list[0].sets[0].reps }] : [])) },
  { id: 'never-comes-down', says: 'two workouts running opened at a weight that missed the lowest reps by three or more', app: true,
    find: (s, R, lifts) => Object.entries(lifts).filter(([ex]) => loaded(R, ex)).flatMap(([ex, list]) => (runs(list.map((x, i) => x.sets[0].reps <= x.low - 3 && i > 0 && x.weight >= list[i - 1].weight && list[i - 1].sets[0].reps <= x.low - 3), Boolean, 1) ? [{ ex }] : [])) },
  { id: 'jumped', app: true, says: 'the weight asked for went up more than one step of the gear between two workouts',
    find: (s, R, lifts) => Object.entries(lifts).filter(([ex]) => loaded(R, ex)).flatMap(([ex, list]) => list.flatMap((x, i) => {
      if (!i || x.sinceEasy) return []; // the easy day in between moved it
      const was = top(list[i - 1].sets);
      return x.weight > (R.nextWeight(R.EXERCISES[ex], R.DEFAULT_KIT, was) ?? was) ? [{ ex, week: x.week, from: was, to: x.weight }] : [];
    })) },
  { id: 'one-set-raise', app: true, says: 'a lift went up after fewer than half its sets were done',
    find: (s, R, lifts) => Object.entries(lifts).flatMap(([ex, list]) => list.flatMap((x, i) => (i && x.last === 'up' && !list[i - 1].guess && list[i - 1].sets.length * 2 < list[i - 1].planned && x.weight > last(list[i - 1].sets).weight ? [{ ex, week: x.week }] : []))) },
  { id: 'still-coasting', says: 'in the last three weeks a main lift ended every set with 6 or more reps left',
    find: (s, R, lifts) => s.main.flatMap((ex) => {
      const l = (lifts[ex] ?? []).filter((x) => x.week >= 6);
      return l.length && l.every((x) => x.sets.every((z) => z.spare >= 6)) ? [{ ex }] : [];
    }) },
  { id: 'not-up', says: 'a main lift ended February at or under the weight it started at, though they had got at least 8% stronger on it',
    find: (s, R, lifts) => s.main.flatMap((ex) => {
      const l = lifts[ex];
      if (!l || l.length < 4) return [];
      const [a, b] = [s.truth[0].strength[ex], last(s.truth).strength[ex]];
      return last(l).sets.at(-1).weight <= l[0].sets[0].weight && b >= a * 1.08 ? [{ ex }] : [];
    }) },
  { id: 'few-sets', app: true, says: 'a full week from the third on held fewer than 8 hard sets for chest, back, arms or thighs',
    find: (s, R) => fullWeeks(s, R).flatMap(({ week, sets }) => ['chest', 'back', 'biceps', 'triceps', 'quads', 'hamstrings'].filter((m) => (sets[m] ?? 0) < 8).map((m) => ({ week, muscle: m, sets: sets[m] ?? 0 }))) },
  { id: 'many-sets', app: true, says: 'a full week held more than 20 hard sets for one muscle',
    find: (s, R) => fullWeeks(s, R).flatMap(({ week, sets }) => Object.entries(sets).filter(([, n]) => n > 20).map(([muscle, n]) => ({ week, muscle, sets: n }))) },
  { id: 'bonus-grows', app: true, says: 'the bonus of under 15 minutes was announced at 20 or more',
    find: (s) => s.workouts.filter((w) => w.dayId === 'bonus' && w.says >= 20).map((w) => ({ week: w.week, minutes: w.says })) },
  { id: 'too-many-sets', app: true, says: 'a lift was asked for in more than five sets, the ladder\'s own most',
    find: (s) => s.workouts.flatMap((w) => w.asked.filter((it) => it.sets > 5).map((it) => ({ ex: it.ex, week: w.week, sets: it.sets }))) },
  { id: 'easy-then-upper', app: true, says: 'Upper 1 was planned for the morning after the easy day, which is mostly chest and arms',
    find: (s) => s.calendar.filter((c, i) => c.did === 'u4a' && c.state === 'plan' && s.calendar[i - 1]?.did === 'easy').map((c) => ({ day: c.day })) },
  { id: 'says-too-long', app: true, says: 'from the third week on the app itself announced a workout of more than 38 minutes, for a plan of about 35',
    find: (s) => s.workouts.filter((w) => w.week >= 2 && !['bonus', 'easy'].includes(w.dayId) && w.says > 38).map((w) => ({ dayId: w.dayId, week: w.week, minutes: w.says })) },
  { id: 'over-time', says: 'a workout from the third week on took more than 40 minutes',
    find: (s) => s.workouts.filter((w) => w.week >= 2 && w.dayId !== 'bonus' && w.minutes > 40).map((w) => ({ dayId: w.dayId, week: w.week, minutes: w.minutes })) },
  { id: 'piled-up', app: true, says: 'two upper days or two lower days ran together, two workouts fell on one day, or a week asked for more than four',
    find: (s) => {
      const half = { u4a: 'u', u4b: 'u', l4a: 'l', l4b: 'l' };
      const did = s.calendar.filter((c) => half[c.did]);
      const close = did.filter((c, i) => i && c.day - did[i - 1].day === 1 && half[c.did] === half[did[i - 1].did]);
      const weeks = Object.values(Object.groupBy(did.filter((c) => c.state === 'plan'), (c) => Math.floor(c.day / 7))).filter((w) => w.length > DAYS_A_WEEK);
      return [...close.map((c) => ({ day: c.day, what: 'together' })), ...weeks.map((w) => ({ day: w[0].day, what: 'more than four' }))];
    } },
  { id: 'called-stalled', says: 'at the end of a week the progress screen called a main lift stalled that had got at least 8% stronger',
    find: (s) => s.progress.flatMap((p, i) => p.lifts.lifts.filter((l) => l.state === 'stuck' && l.slot && s.truth[i].strength[l.slot] >= s.truth[0].strength[l.slot] * 1.08).map((l) => ({ ex: l.slot, week: i }))) },
  { id: 'called-off-track', says: 'the progress screen said "Not on track" with every workout done and every main lift at least 5% stronger',
    find: (s) => s.progress.flatMap((p, i) => (p.verdict.title === 'Not on track' && p.workouts.state !== 'no' && s.main.every((ex) => s.truth[i].strength[ex] >= s.truth[0].strength[ex] * 1.05) ? [{ week: i, text: p.verdict.text }] : [])) },
  { id: 'praised-idle', app: true, says: 'the progress screen said on track with fewer than four workouts in two weeks',
    find: (s) => s.progress.flatMap((p, i) => (i && p.verdict.tone === 'yes' && new Set(s.workouts.filter((w) => w.dayId !== 'bonus' && w.day > p.day - 14 && w.day <= p.day).map((w) => w.day)).size < DAYS_A_WEEK ? [{ week: i, text: p.verdict.text }] : [])) },
  { id: 'called-up', says: 'the progress screen called a main lift up that had not got stronger',
    find: (s) => s.after.lifts.lifts.filter((l) => l.state === 'up' && last(s.truth).strength[l.slot] <= s.truth[0].strength[l.slot] * 1.005).map((l) => ({ ex: l.slot })) },
  { id: 'wrong-count', app: true, says: 'the progress screen counted another number of workouts than were done, or put one in the wrong week',
    find: (s) => {
      const done = s.workouts.filter((w) => w.dayId !== 'bonus' && w.sets.length >= w.setsPlanned / 2);
      const weeks = s.after.workouts.weeks.map((_, k) => new Set(done.filter((w) => w.week === k).map((w) => w.day)).size);
      return weeks.flatMap((n, k) => (n !== s.after.workouts.weeks[k] ? [{ week: k, done: n, says: s.after.workouts.weeks[k] }] : []));
    } },
  { id: 'wrong-day', app: true, says: 'the start screen had today, the week or a finished day wrong',
    find: (s) => s.calendar.flatMap((c) => {
      const monday = Math.floor(c.day / 7) * 7;
      const done = s.workouts.filter((w) => w.dayId !== 'bonus' && w.sets.length >= w.setsPlanned / 2 && w.day >= monday && w.day < c.day).map((w) => w.day - monday);
      const shown = c.strip.flatMap((x, n) => (x === 'done' ? [n] : []));
      const right = c.day < 0 || (c.strip.length === 7 && String(shown) === String([...new Set(done)]) && (c.state !== 'plan' || c.header.startsWith('Today')));
      return right ? [] : [{ day: c.day, header: c.header, strip: c.strip.join(' ') }];
    }) },
  { id: 'swap-too-soon', app: true, says: 'the lifts were swapped "every five weeks" before five weeks of this plan were done, or in the middle of a week',
    find: (s) => {
      const w = s.workouts.find((x) => x.dayId === 'u4a' && x.asked.some((it) => it.slot === 'lateral-raise' && it.ex !== it.slot)) ?? null;
      const b = s.workouts.find((x) => x.dayId === 'u4b' && x.asked.some((it) => it.slot === 'triceps' && it.ex !== it.slot)) ?? null;
      const first = [w, b].filter(Boolean).toSorted((x, y) => x.day - y.day)[0];
      return first && (first.week < 5 || first.dayId === 'u4b') ? [{ week: first.week, dayId: first.dayId }] : [];
    } },
];

/** Weeks from the third on with all four workouts done to the end, and the hard sets each muscle got. */
function fullWeeks(s, R) {
  return Object.entries(Object.groupBy(s.workouts.filter((w) => w.week >= 2 && !['easy'].includes(w.dayId)), (w) => w.week)).flatMap(([week, list]) => {
    const four = list.filter((w) => w.dayId !== 'bonus');
    if (new Set(four.map((w) => w.dayId)).size < DAYS_A_WEEK || four.some((w) => w.sets.length < w.setsPlanned || w.light)) return []; // light: fewer on purpose
    return [{ week: Number(week), sets: R.weeklySets(list.map((w) => ({ items: [...new Set(w.sets.map((x) => x.ex))].map((ex) => ({ ex, sets: w.sets.filter((x) => x.ex === ex).length })) }))) }];
  });
}

/** One season, judged and boiled down. */
export function judge(s, R) {
  const lifts = byLift(s);
  const hits = Object.fromEntries(CHECKS.map((c) => [c.id, c.find(s, R, lifts)]).filter(([, l]) => l.length));
  const main = s.main.filter((ex) => lifts[ex]?.length);
  const raises = Object.entries(lifts).filter(([ex]) => loaded(R, ex)).flatMap(([ex, list]) => list.flatMap((x, i) => (i && list[i + 1] && x.last === 'up' && !x.guess && x.weight > last(list[i - 1].sets).weight
    ? [{ ex, step: x.weight / last(list[i - 1].sets).weight - 1, back: list[i + 1].weight < x.weight, cost: list[i + 1].weight < x.weight ? list.slice(i + 1).findIndex((y) => y.sets[0].weight >= x.weight && y.sets[0].reps >= y.low) + 1 : 0,
      second: list[i + 1].weight === x.weight && x.sets.every((y) => y.reps < x.low) ? (list[i + 1].sets[0].reps >= x.low ? 'made' : 'missed') : null }] : []))); // second: the second go after a near miss; cost: workouts until that weight is lifted for the lowest reps, 0 with back: not again by the end
  const share = (list, of) => (of ? list / of : 0);
  const lastSets = main.flatMap((ex) => last(lifts[ex]).sets);
  return {
    seed: s.who.seed, traits: Object.fromEntries(['does', 'tells', 'taps', 'misses', 'away', 'badNights', 'gain', 'spare', 'leaves', 'bonus', 'easy', 'weekend', 'early', 'told', 'openedBefore'].map((k) => [k, s.who[k]])),
    hits,
    raises,
    facts: {
      workouts: s.after.workouts.done,
      planned: s.calendar.filter((c) => c.state === 'plan').length,
      upSaid: s.after.lifts.up, of: s.after.lifts.of,
      stronger: share(main.reduce((a, ex) => a + last(s.truth).strength[ex] / s.truth[0].strength[ex] - 1, 0), main.length),
      heavier: share(main.reduce((a, ex) => a + last(lifts[ex]).sets[0].weight / lifts[ex][0].sets[0].weight - 1, 0), main.length),
      left: share(lastSets.reduce((a, x) => a + x.spare, 0), lastSets.length),
      leftOn: Object.fromEntries(main.map((ex) => [ex, share(last(lifts[ex]).sets.reduce((a, x) => a + x.spare, 0), last(lifts[ex]).sets.length)])),
      says: Math.max(...s.workouts.filter((w) => w.dayId !== 'bonus').map((w) => w.says), 0),
      minutes: Math.max(...s.workouts.filter((w) => w.dayId !== 'bonus').map((w) => w.minutes), 0),
      title: s.after.verdict.title,
      last: ['u4a', 'l4a', 'u4b', 'l4b'].map((id) => s.workouts.filter((w) => w.dayId === id).length),
    },
  };
}

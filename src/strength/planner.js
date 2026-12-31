/**
 * Turns a workout into the ordered list of sets the coach walks through,
 * with the rest after each one, and estimates how long it takes.
 *
 * Straight sets: every set of one exercise, then the next; 90 s rest
 * (rest-interval: past about 90 s no clear extra gain).
 * Supersets: items pair up in order (1 with 2, 3 with 4); the pair
 * alternates A1 B1 A2 B2 ..., with a short move between A and B and one
 * shared rest after B, so each muscle still rests about 2 minutes
 * (supersets: about 37% less time, similar gains). An odd last item runs
 * as straight sets.
 */
import { EXERCISES, LIGHT_DB, RIR, atOrBelow } from './library.js';

/**
 * Seconds. SET_SEC (one set of 8 to 12 reps), SIDE_SEC (the same on one side, then the other), DIAL (turn the adjustable
 * dumbbells to the other lift's weight) and SETUP (dial the dumbbells, load the bar, move to the next pair) are our design
 * estimates for the minutes shown, not sourced numbers.
 */
export const TIMING = { SET_SEC: 40, SIDE_SEC: 60, REST_STRAIGHT: 90, REST_SMALL: 60, MOVE: 15, DIAL: 10, ROUND_REST: 75, WARM_REST: 45, SETUP: 60 };

/** The longest gap between the two lifts of a pair: up to here a rest is a move, and the next lift is named at once. */
export const PAIR_MOVE = TIMING.MOVE + TIMING.DIAL;

/** One step's fields from a workout item. */
function workStep(it, set, kit) {
  const ex = EXERCISES[it.ex];
  return {
    kind: 'work', ex: ex.id, name: ex.name, load: ex.load, set, of: it.sets,
    reps: it.reps, low: it.low, high: it.high, weight: ex.load === 'body' ? 0 : it.weight,
    rir: it.rir ?? RIR[ex.kind], guess: Boolean(it.guess), side: Boolean(ex.side), tempo: Boolean(it.tempo),
    ...(it.light && { light: true }), ...(it.asIs && { asIs: true }), ...(it.told && { told: true, by: it.by }),
    ...(it.open && set === it.sets && { open: true }), // the last one: as many as they can (build-up.js)
    ...(it.quiet && { quiet: true }), // light on purpose: how much was left says nothing
    ...(it.assume && { assume: true }), // no word after a set means it ended where they always stop
  };
}

/** A warm-up set's share of the working weight, by set. */
const WARM_SHARE = [0.5, 0.75];
/** What a warm-up set weighs for a working weight. @param {string} id @param {object} kit @param {number} weight @param {number} set 1 or 2 */
export const warmWeight = (id, kit, weight, set) => atOrBelow(EXERCISES[id], kit, weight * WARM_SHARE[set - 1]);

/** Two light warm-up sets of the first lift, if it takes a weight (warm-up: a short specific warm-up). */
function warmups(it, kit) {
  const ex = EXERCISES[it?.ex];
  if (ex?.climbs) return [{ kind: 'warmup', ex: ex.id, name: ex.name, load: ex.load, side: false, set: 1, of: 1, reps: 5, weight: 0, help: true, restSec: TIMING.WARM_REST }]; // the same lift with some of the weight taken off: by the legs
  if (!ex || ex.load === 'body' || ex.load === 'band' || !it.weight) return [];
  const side = Boolean(ex.side);
  return [
    { kind: 'warmup', ex: ex.id, name: ex.name, load: ex.load, side, set: 1, of: 2, reps: 8, weight: warmWeight(ex.id, kit, it.weight, 1), restSec: TIMING.WARM_REST },
    { kind: 'warmup', ex: ex.id, name: ex.name, load: ex.load, side, set: 2, of: 2, reps: 5, weight: warmWeight(ex.id, kit, it.weight, 2), restSec: TIMING.WARM_REST },
  ];
}

/** The one set whose effort is asked for: a lift's first with a weight that is still a guess. After any other, silence means it went to plan (ADR 0077). */
export const checksGuess = (s) => s.kind === 'work' && Boolean(s.guess) && !s.told && !s.quiet && s.set === 1 && !['body', 'band'].includes(s.load);

/** One light set is enough up to this many times its weight (our own number). */
const ONE_WARM = 3;
/** The one light set a day can name for a lift (program.js warm), with the fixed dumbbells, so the dials are set once. */
const oneWarm = (it, kit) => {
  const ex = EXERCISES[it.ex];
  if (it.warm && it.weight > it.warm * ONE_WARM) return warmups(it, kit); // too far to go in one: half, then three quarters
  return it.warm && ex.load === 'each' && kit.lightdb ? [{ kind: 'warmup', ex: ex.id, name: ex.name, load: ex.load, side: Boolean(ex.side), set: 1, of: 1, reps: 10, weight: it.warm, fixed: true, restSec: TIMING.SETUP }] : [];
};

/**
 * A day's one light set was enough for the weight it was planned with. For a new one that is too far above it, the two that lead
 * there: in its place, or the second of them when the light one is done or under way. Not once they stand at the first set with the weight in hand.
 * @param {object[]} steps @param {number} i the step at hand @param {boolean} ready it can still change @param {string} ex @param {number} weight @param {object} kit
 */
export function warmTo(steps, i, ready, ex, weight, kit) {
  const first = steps.findIndex((s) => s.ex === ex && s.kind === 'work');
  const light = first - 1;
  if (light < 0 || first <= i || !steps[light].fixed || steps[light].ex !== ex || weight <= steps[light].weight * ONE_WARM) return steps;
  const two = warmups({ ex, weight }, kit);
  return light >= (ready ? i : i + 1) ? [...steps.slice(0, light), ...two, ...steps.slice(first)] : [...steps.slice(0, first), two[1], ...steps.slice(first)];
}

/** Do two lifts of a pair need the adjustable dumbbells turned between them? Two single dumbbells are one weight each, and the fixed pairs have no dial. */
function turnsDials(a, b, kit) {
  const [la, lb] = [a, b].map((it) => EXERCISES[it.ex].load);
  const dialled = (it, load) => ['each', 'one'].includes(load) && !(kit.lightdb && LIGHT_DB.includes(it.weight));
  return dialled(a, la) && dialled(b, lb) && a.weight !== b.weight && !(la === 'one' && lb === 'one');
}
/** Seconds from the first lift of a pair to the second. */
const moveSec = (a, b, kit) => TIMING.MOVE + (turnsDials(a, b, kit) ? TIMING.DIAL : 0);

const sameMuscle = (a, b) => Boolean(EXERCISES[a.ex]?.muscles.some((m) => EXERCISES[b.ex]?.muscles.includes(m)));

/**
 * Items grouped for the order: pairs when supersets are on, else one each. Two lifts for the same muscle are never
 * alternated (one is no rest for the other); the program has no such pair, a body area picked on the map can.
 */
export function groups(items, superset) {
  const out = [];
  for (let i = 0; i < items.length; i += 2) {
    const pair = items.slice(i, i + 2);
    out.push(...(superset && !(pair[1] && sameMuscle(...pair)) ? [pair] : pair.map((it) => [it])));
  }
  return out;
}

/**
 * The rest between two sets of one lift done alone. On a short day (program.js brisk) a small lift takes a minute, the low end
 * of what helps growth (rest-interval); before another lift the whole rest stays, for the dials and the bench.
 */
const aloneRest = (it, workout) => (workout.brisk && EXERCISES[it.ex].kind === 'isolation' ? TIMING.REST_SMALL : TIMING.REST_STRAIGHT);

/**
 * The ordered sets, each with restSec (rest after it) and pair (A or B in a superset).
 * @param {{items: object[], straight?: boolean, brisk?: boolean}} workout
 * @param {{superset?: boolean, kit: object, warmup?: boolean}} o
 */
export function buildSteps(workout, { superset = false, kit, warmup = true }) {
  if (workout.straight) superset = false;
  const [first, second] = workout.items;
  const steps = warmup && !workout.straight ? warmups(first, kit) : []; // a straight day names its own
  const next = warmup && !workout.straight && EXERCISES[first?.ex]?.climbs ? warmups(second, kit) : []; // a lift their gear put in front of the day's own first one: that one keeps its warm-up
  for (const g of groups(workout.items, superset)) {
    if (g.includes(second)) steps.push(...next);
    if (g.length === 1) {
      if (warmup) steps.push(...oneWarm(g[0], kit));
      for (let s = 1; s <= g[0].sets; s++) steps.push({ ...workStep(g[0], s, kit), restSec: workout.straight && EXERCISES[g[0].ex].load === 'body' && s < g[0].sets ? TIMING.WARM_REST : s < g[0].sets ? aloneRest(g[0], workout) : TIMING.REST_STRAIGHT }); // an easy day's bodyweight sets are there to warm up
      continue;
    }
    const [a, b] = g;
    const move = moveSec(a, b, kit);
    for (let s = 1; s <= Math.max(a.sets, b.sets); s++) {
      if (s <= a.sets) steps.push({ ...workStep(a, s, kit), pair: 'A', restSec: s <= b.sets ? move : TIMING.ROUND_REST });
      if (s <= b.sets) steps.push({ ...workStep(b, s, kit), pair: 'B', restSec: TIMING.ROUND_REST });
    }
  }
  if (steps.length) steps[steps.length - 1] = { ...steps[steps.length - 1], restSec: 0 };
  return steps;
}

/** Estimated seconds for a list of steps: sets, rests, and a setup each time a new lift or pair starts. */
export function estimateSec(steps, seen = new Set()) {
  let t = 0;
  const under = seen.size > 0; // part of a workout: its first lift may need setting up too
  steps.forEach((s, k) => {
    t += (s.side ? TIMING.SIDE_SEC : TIMING.SET_SEC) + s.restSec;
    if ((k > 0 || under) && !seen.has(s.ex) && s.pair !== 'B') t += TIMING.SETUP;
    seen.add(s.ex);
  });
  return t;
}

/**
 * About how long a workout under way still takes, seconds: the rest on the clock, then every set, rest and setup to come.
 * It is worked out from what is left, so it answers "when am I done" and not "am I on time".
 */
export function leftSec(session, now) {
  if (session.phase === 'done') return 0;
  const over = session.phase === 'rest' || session.phase === 'checkin';
  const from = session.i + (over ? 1 : 0);
  const seen = new Set(session.steps.slice(0, from).map((s) => s.ex));
  if (!over) seen.add(session.step.ex); // set up already
  const rest = session.phase === 'rest' ? Math.max(0, (session.restEnd - now) / 1000) : 0;
  return rest + estimateSec(session.steps.slice(from), seen);
}

/** Rest words for one group of the plan, as the week list shows them. */
export function restText(group, superset, kit, workout = {}) {
  if (group.length === 2 && superset) return `rest ${moveSec(...group, kit)} s between, ${TIMING.ROUND_REST} s after each pair`;
  return `rest ${aloneRest(group[0], workout)} s between sets`;
}

/** Working sets in a list of steps (warm-ups don't count). */
export const workSets = (steps) => steps.filter((s) => s.kind === 'work').length;

/**
 * Both orders' estimates, for the picker: minutes straight, with supersets, and saved.
 * @returns {{straight: number, superset: number, saved: number, sets: number}}
 */
export function estimates(workout, kit) {
  const straight = Math.round(estimateSec(buildSteps(workout, { kit })) / 60);
  const superset = workout.straight ? straight : Math.round(estimateSec(buildSteps(workout, { kit, superset: true })) / 60);
  return { straight, superset, saved: straight - superset, sets: workSets(buildSteps(workout, { kit })) };
}

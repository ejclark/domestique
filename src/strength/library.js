/**
 * The home free-weight exercise list, the equipment a lifter can have, and
 * the starting workouts. Templates follow the brief's sourced pattern
 * (strength-home.md section 3): three antagonist pairs, 3 sets each,
 * 8 to 12 reps, compounds stopped 1 to 3 reps short, isolation 0 to 1.
 *
 * load says what the weight number means:
 *   each = one dumbbell in each hand (the number is one dumbbell)
 *   one  = a single dumbbell
 *   bar  = barbell, total weight on the bar
 *   body = bodyweight, no number
 */

/** @typedef {{id: string, name: string, kit: string[], load: 'each'|'one'|'bar'|'body', kind: 'compound'|'isolation', muscle: string, alt?: string}} Exercise */

/** @type {Record<string, Exercise>} */
export const EXERCISES = {
  'goblet-squat': { id: 'goblet-squat', name: 'Goblet squat', kit: ['dumbbells'], load: 'one', kind: 'compound', muscle: 'legs', alt: 'bodyweight-squat' },
  'split-squat': { id: 'split-squat', name: 'Split squat', kit: ['dumbbells'], load: 'each', kind: 'compound', muscle: 'legs', alt: 'bodyweight-squat' },
  rdl: { id: 'rdl', name: 'Romanian deadlift', kit: ['dumbbells'], load: 'each', kind: 'compound', muscle: 'hamstrings', alt: 'bb-rdl' },
  'db-bench': { id: 'db-bench', name: 'Dumbbell bench press', kit: ['dumbbells', 'bench'], load: 'each', kind: 'compound', muscle: 'chest', alt: 'floor-press' },
  'floor-press': { id: 'floor-press', name: 'Floor press', kit: ['dumbbells'], load: 'each', kind: 'compound', muscle: 'chest', alt: 'push-up' },
  'push-up': { id: 'push-up', name: 'Push-up', kit: [], load: 'body', kind: 'compound', muscle: 'chest' },
  row: { id: 'row', name: 'One-arm row', kit: ['dumbbells'], load: 'one', kind: 'compound', muscle: 'back', alt: 'bb-row' },
  'pull-up': { id: 'pull-up', name: 'Pull-up', kit: ['pullup'], load: 'body', kind: 'compound', muscle: 'back', alt: 'row' },
  ohp: { id: 'ohp', name: 'Overhead press', kit: ['dumbbells'], load: 'each', kind: 'compound', muscle: 'shoulders', alt: 'bb-press' },
  curl: { id: 'curl', name: 'Curl', kit: ['dumbbells'], load: 'each', kind: 'isolation', muscle: 'biceps' },
  'lateral-raise': { id: 'lateral-raise', name: 'Lateral raise', kit: ['dumbbells'], load: 'each', kind: 'isolation', muscle: 'shoulders' },
  triceps: { id: 'triceps', name: 'Overhead triceps extension', kit: ['dumbbells'], load: 'one', kind: 'isolation', muscle: 'triceps' },
  'bodyweight-squat': { id: 'bodyweight-squat', name: 'Bodyweight squat', kit: [], load: 'body', kind: 'compound', muscle: 'legs' },
  'bb-rdl': { id: 'bb-rdl', name: 'Barbell Romanian deadlift', kit: ['barbell'], load: 'bar', kind: 'compound', muscle: 'hamstrings', alt: 'bodyweight-squat' },
  'bb-row': { id: 'bb-row', name: 'Barbell row', kit: ['barbell'], load: 'bar', kind: 'compound', muscle: 'back', alt: 'push-up' },
  'bb-press': { id: 'bb-press', name: 'Barbell overhead press', kit: ['barbell'], load: 'bar', kind: 'compound', muscle: 'shoulders', alt: 'push-up' },
};

/** Equipment a lifter can tick. Weights in pounds. */
export const DEFAULT_KIT = { dumbbells: true, dbMax: 50, dbStep: 5, barbell: false, barStep: 5, bench: true, pullup: true };

/** Reps in reserve to aim for, by kind (brief: compounds 1-3, isolation 0-1). */
export const RIR = { compound: [1, 3], isolation: [0, 1] };

const item = (ex, weight, extra = {}) => ({ ex, sets: 3, low: 8, high: 12, reps: 10, weight, guess: true, ...extra });

/** Starting workouts. Weights are starting guesses until the lifter sets or logs them. */
export const TEMPLATES = {
  a: {
    id: 'a', name: 'Full body A', blurb: 'Squat, bench, press, with rows, hinges and curls',
    items: [item('goblet-squat', 35), item('row', 30), item('db-bench', 30), item('rdl', 30), item('ohp', 20), item('curl', 15)],
  },
  b: {
    id: 'b', name: 'Full body B', blurb: 'Split squat, pull-ups, floor press, raises',
    items: [item('split-squat', 20), item('pull-up', 0), item('floor-press', 30), item('rdl', 30), item('lateral-raise', 10), item('triceps', 20)],
  },
  q: {
    id: 'q', name: 'Short day', blurb: 'Two pairs for a 20-minute window',
    items: [item('goblet-squat', 35), item('row', 30), item('push-up', 0), item('rdl', 30)],
  },
};

/** Does the kit cover this exercise? */
export const hasKit = (ex, kit) => ex.kit.every((k) => Boolean(kit[k]));

/**
 * Swap any exercise the kit can't do for its alternative (following the
 * alt chain), keeping sets and reps. Weight is kept when the load kind
 * matches, else it becomes a guess at a sensible start.
 * @param {{items: object[]}} workout
 * @param {typeof DEFAULT_KIT} kit
 */
export function fitKit(workout, kit) {
  const items = workout.items.map((it) => {
    let ex = EXERCISES[it.ex];
    const from = ex;
    for (let hops = 0; ex && !hasKit(ex, kit) && hops < 4; hops++) ex = EXERCISES[ex.alt];
    if (!ex || !hasKit(ex, kit)) ex = EXERCISES['push-up'];
    if (ex === from) return { ...it };
    const weight = ex.load === 'body' ? 0 : ex.load === from.load ? it.weight : ex.load === 'bar' ? 45 : 20;
    return { ...it, ex: ex.id, weight, guess: true, swappedFrom: from.id };
  });
  return { ...workout, items };
}

/** Weight step for an exercise with this kit: dumbbell step, barbell step, none for bodyweight. */
export function stepFor(ex, kit) {
  if (ex.load === 'body') return 0;
  return ex.load === 'bar' ? kit.barStep : kit.dbStep;
}

/** Heaviest weight the kit allows, or Infinity for a barbell (plates add up). */
export function maxFor(ex, kit) {
  if (ex.load === 'body') return 0;
  return ex.load === 'bar' ? Infinity : kit.dbMax;
}

/** Exercises the kit can do, for the add list. */
export const available = (kit) => Object.values(EXERCISES).filter((ex) => hasKit(ex, kit));

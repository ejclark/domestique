/**
 * The exercises a home lifter can do, the equipment that makes each one
 * possible, and the weights that equipment can actually be set to.
 *
 * The default kit is one home set (docs/strength.md): adjustable dumbbells
 * from 5 to 52.5 lb in the maker's steps (dumbbell-steps), light fixed
 * dumbbells (3, 5, 8 lb), an EZ curl bar with one pair each of 45, 25, 10,
 * 5 and 2.5 lb plates (ez-bar-weight: the bar's own weight is an estimate),
 * a bench with a plate-loaded leg attachment (leg-attachment), and two
 * resistance bands. No rack, so no heavy barbell squat or bench from a rack:
 * bar lifts start from the floor.
 *
 * load says what the weight number means:
 *   each   = one dumbbell in each hand (the number is one dumbbell)
 *   one    = a single dumbbell
 *   ez     = EZ bar total, bar included
 *   plates = plates on the leg attachment, both pegs together
 *   band   = which band: 1 lighter, 2 heavier, 3 both
 *   body   = bodyweight, no number
 * leans: areas a lift leans on without training them (hurt.ts), said here for a new lift.
 * climbs: 'reps' marks a bodyweight lift that is a main lift: it gets harder by one rep a set, not by weight (progression.ts climbReps), and
 * when a set falls short the rest are slow lowerings (next-load.ts followSet).
 * side marks a lift done one side at a time (reps are per side).
 * fixedOnly marks a lift that only a light fixed dumbbell fits: an adjustable one is too long for it (overhead
 * behind the head it meets the pad on the way down and the head on the way up), so past the heaviest the reps climb.
 * easy marks a lift that is also a step of the warm-up (warm-up.ts), light and slow: its name and line there, the parts of the body it uses, its tempo, and the band.
 * alt is the swap when a piece of kit is missing; harder is where the lift
 * moves once it tops out at the heaviest weight (progression.ts): only to a
 * lift in SAFE_ALONE.
 */

export type Exercise = {id: string, name: string, kit: string[], load: 'each'|'one'|'ez'|'plates'|'band'|'body',   kind: 'compound'|'isolation', muscles: string[], also: string[], side?: boolean, fixedOnly?: number[], alt?: string, harder?: string, start?: number, climbs?: 'reps', leans?: string[], easy?: {name: string, line: string, uses: string[], tempo: Loose, lb?: number}};

const X = (id, name, kit, load, kind, muscles, more = {}) => ({ id, name, kit, load, kind, muscles, also: [], ...more });

export const EXERCISES: Record<string, Exercise> = Object.fromEntries([
  // legs
  X('rfe-split-squat', 'Bulgarian split squat', ['dumbbells', 'bench'], 'each', 'compound', ['quads', 'glutes'], { side: true, alt: 'split-squat', harder: 'rfe-1half', start: 15 }),
  X('rfe-1half', 'Bulgarian split squat, 1½ reps', ['dumbbells', 'bench'], 'each', 'compound', ['quads', 'glutes'], { side: true, alt: 'split-squat' }),
  X('split-squat', 'Split squat', ['dumbbells'], 'each', 'compound', ['quads', 'glutes'], { side: true, alt: 'bodyweight-squat', harder: 'rfe-split-squat', start: 10 }),
  X('db-squat', 'Dumbbell squat', ['dumbbells'], 'each', 'compound', ['quads', 'glutes'], { alt: 'bodyweight-squat', harder: 'rfe-split-squat', start: 15 }),
  X('goblet-squat', 'Goblet squat', ['dumbbells'], 'one', 'compound', ['quads', 'glutes'], { alt: 'bodyweight-squat', harder: 'rfe-split-squat', start: 25 }),
  X('reverse-lunge', 'Reverse lunge', ['dumbbells'], 'each', 'compound', ['quads', 'glutes'], { side: true, alt: 'bodyweight-squat', harder: 'rfe-split-squat' }),
  X('leg-extension', 'Leg extension (bench attachment)', ['legext'], 'plates', 'isolation', ['quads'], { alt: 'split-squat' }),
  X('leg-curl', 'Lying leg curl (bench attachment)', ['legcurl'], 'plates', 'isolation', ['hamstrings'], { alt: 'rdl' }),
  X('ez-rdl', 'EZ-bar Romanian deadlift', ['ezbar'], 'ez', 'compound', ['hamstrings', 'glutes'], { alt: 'rdl' }),
  X('rdl', 'Dumbbell Romanian deadlift', ['dumbbells'], 'each', 'compound', ['hamstrings', 'glutes'], { alt: 'glute-bridge', harder: 'ez-rdl', start: 15 }),
  X('sl-rdl', 'Single-leg Romanian deadlift', ['dumbbells'], 'one', 'compound', ['hamstrings', 'glutes'], { side: true, alt: 'glute-bridge', harder: 'ez-rdl', start: 15 }),
  X('ez-hip-thrust', 'EZ-bar hip thrust (back on the bench)', ['ezbar', 'bench'], 'ez', 'compound', ['glutes'], { also: ['hamstrings'], alt: 'db-hip-thrust' }),
  X('db-hip-thrust', 'Dumbbell hip thrust (back on the bench)', ['dumbbells', 'bench'], 'one', 'compound', ['glutes'], { also: ['hamstrings'], alt: 'glute-bridge', harder: 'ez-hip-thrust', start: 25 }),
  X('calf-raise', 'Single-leg calf raise', ['dumbbells'], 'one', 'isolation', ['calves'], { side: true, alt: 'calf-raise-bw' }),
  // core (docs/strength-moves.md): no gear, so nothing swaps in for them
  X('reverse-crunch', 'Reverse crunch', [], 'body', 'isolation', ['core']),
  X('dead-bug', 'Dead bug', [], 'body', 'isolation', ['core'], { side: true }),
  // push
  X('db-bench', 'Dumbbell bench press', ['dumbbells', 'bench'], 'each', 'compound', ['chest'], { also: ['triceps'], alt: 'floor-press' }),
  X('incline-press', 'Incline dumbbell press', ['dumbbells', 'bench'], 'each', 'compound', ['chest'], { also: ['triceps'], alt: 'floor-press' }),
  X('floor-press', 'Dumbbell floor press', ['dumbbells'], 'each', 'compound', ['chest'], { also: ['triceps'], alt: 'push-up', start: 40 }),
  X('ez-floor-press', 'EZ-bar floor press', ['ezbar'], 'ez', 'compound', ['chest'], { also: ['triceps'], alt: 'floor-press' }),
  X('seated-ohp', 'Seated dumbbell shoulder press', ['dumbbells', 'bench'], 'each', 'compound', ['shoulders'], { also: ['triceps'], alt: 'ohp' }),
  X('ohp', 'Standing dumbbell shoulder press', ['dumbbells'], 'each', 'compound', ['shoulders'], { also: ['triceps'], alt: 'push-up', start: 25 }),
  X('ez-ohp', 'EZ-bar overhead press', ['ezbar'], 'ez', 'compound', ['shoulders'], { also: ['triceps'], alt: 'ohp' }),
  X('lateral-raise', 'Lateral raise', ['dumbbells'], 'each', 'isolation', ['shoulders'], { alt: 'band-lateral-raise', start: 5 }),
  X('lean-lateral-raise', 'Lean-away lateral raise', ['dumbbells'], 'one', 'isolation', ['shoulders'], { side: true, alt: 'lateral-raise' }),
  X('skull-crusher', 'EZ-bar skull crusher', ['ezbar', 'bench'], 'ez', 'isolation', ['triceps'], { alt: 'triceps' }),
  X('triceps', 'Overhead dumbbell triceps extension', ['lightdb'], 'one', 'isolation', ['triceps'], { fixedOnly: [8], alt: 'kickback', start: 8 }),
  X('close-press', 'Close-grip dumbbell press', ['dumbbells', 'bench'], 'each', 'compound', ['triceps'], { also: ['chest'], alt: 'triceps', start: 35 }),
  X('kickback', 'Dumbbell kickback', ['dumbbells'], 'one', 'isolation', ['triceps'], { side: true, alt: 'triceps', start: 5 }),
  // pull
  X('row', 'One-arm dumbbell row', ['dumbbells'], 'one', 'compound', ['back'], { side: true, also: ['biceps', 'rear-delts'], alt: 'band-row', start: 30 }),
  X('cs-row', 'Chest-supported row (incline bench)', ['dumbbells', 'bench'], 'each', 'compound', ['back'], { also: ['biceps', 'rear-delts'], alt: 'row' }),
  X('ez-row', 'EZ-bar bent-over row', ['ezbar'], 'ez', 'compound', ['back'], { also: ['biceps', 'rear-delts'], alt: 'row' }),
  X('pull-up', 'Pull-up', ['pullbar'], 'body', 'compound', ['back'], { also: ['biceps'], alt: 'cs-row', climbs: 'reps', leans: ['shoulders'] }),
  X('chin-up', 'Chin-up', ['pullbar'], 'body', 'compound', ['back'], { also: ['biceps'], alt: 'cs-row', climbs: 'reps', leans: ['shoulders'] }),
  X('band-pull-apart', 'Band pull-apart', ['bands'], 'band', 'isolation', ['rear-delts'], { alt: 'rear-delt-fly', easy: { name: 'Band pull-aparts', line: 'Medium band. Pull it apart, arms straight.', uses: ['shoulders', 'arms', 'back'], tempo: { down: 1.5, up: 1.5, hold: 0.5 }, lb: 1 } }),
  X('face-pull', 'Band face pull (band anchored at face height)', ['bands', 'anchor'], 'band', 'isolation', ['rear-delts'], { alt: 'rear-delt-fly' }),
  X('rear-delt-fly', 'Rear-delt fly (light dumbbells)', ['dumbbells'], 'each', 'isolation', ['rear-delts'], { alt: 'band-pull-apart', start: 5 }),
  X('ez-curl', 'EZ-bar curl', ['ezbar'], 'ez', 'isolation', ['biceps'], { alt: 'curl' }),
  X('curl', 'Dumbbell curl', ['dumbbells'], 'each', 'isolation', ['biceps'], { alt: 'band-curl', start: 20 }),
  X('incline-curl', 'Incline dumbbell curl', ['dumbbells', 'bench'], 'each', 'isolation', ['biceps'], { alt: 'curl', start: 20 }),
  X('hammer-curl', 'Hammer curl', ['dumbbells'], 'each', 'isolation', ['biceps'], { alt: 'band-curl', harder: 'ez-curl', start: 15 }),
  X('ez-reverse-curl', 'EZ-bar reverse curl', ['ezbar'], 'ez', 'isolation', ['biceps'], { alt: 'hammer-curl' }),
  X('preacher-curl', 'Preacher curl (EZ bar on the preacher pad)', ['ezbar', 'preacher'], 'ez', 'isolation', ['biceps'], { alt: 'ez-curl' }),
  // bands and bodyweight: the last swaps
  X('band-row', 'Band row', ['bands'], 'band', 'compound', ['back'], { also: ['biceps'], alt: 'push-up' }),
  X('band-lateral-raise', 'Band lateral raise', ['bands'], 'band', 'isolation', ['shoulders'], { alt: 'push-up' }),
  X('band-curl', 'Band curl', ['bands'], 'band', 'isolation', ['biceps'], { alt: 'push-up' }),
  X('bodyweight-squat', 'Bodyweight squat', [], 'body', 'compound', ['quads', 'glutes'], { easy: { name: 'Slow squats', line: 'Slow squats, as deep as feels easy.', uses: ['legs', 'back'], tempo: { down: 2, up: 2, hold: 0.5 } } }),
  X('glute-bridge', 'Glute bridge', [], 'body', 'compound', ['glutes'], { also: ['hamstrings'] }),
  X('calf-raise-bw', 'Bodyweight calf raise', [], 'body', 'isolation', ['calves']),
  X('push-up', 'Push-up', [], 'body', 'compound', ['chest'], { also: ['triceps'] }),
].map((e) => [e.id, e]));

/**
 * The only lifts another may lead to when its weight runs out, each with the way out of a failed rep: there is no rack and
 * nobody to help. Never a bar over the face, chest or head. Nor the bent-over bar row: heavy, it ends with a back that rounds
 * where nobody sees it. A press or a row stays the same lift and gets reps, then slower ones, then a set. Any of them can still
 * be picked by hand.
 */
export const SAFE_ALONE = {
  'rfe-split-squat': 'back knee to the floor, weights down beside you',
  'rfe-1half': 'back knee to the floor, weights down beside you',
  'ez-rdl': 'bend the knees and set the bar down',
  'ez-hip-thrust': 'hips to the floor, the bar rolls to the thighs',
  'ez-curl': 'let the bar down to the thighs',
};

/** The adjustable dumbbell's settings, lb, from the maker's manual (dumbbell-steps). */
export const SELECTTECH_552 = [5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45, 50, 52.5];

/** The fixed pairs, lb, until somebody says which are theirs (kit.fixed): picked up as they are, nothing to dial. */
export const LIGHT_DB = [8, 15];
/** Their fixed pairs, lb. */
export const fixedOf = (kit: Loose): number[] => (kit.lightdb ? kit.fixed ?? LIGHT_DB : []);
/** Is this weight one of their fixed pairs? A pair wins over the same number on the dials. */
export const isFixed = (kit, lb) => fixedOf(kit).includes(lb);

/** One plate of each per side, lb (the kit has a pair of each). */
export const PLATES = [45, 25, 10, 5, 2.5];

/** Band levels as the screen names them. */
// Eric's two Peloton bands (Dec 19): medium and heavy, named as printed on them.
export const BANDS = ['no band', 'medium band', 'heavy band', 'both bands'];

/**
 * The home kit, as the page's default. ezBar is an estimate: Olympic EZ bars
 * weigh about 16 to 35 lb (ez-bar-weight), so weigh yours and fix it here.
 * legcurl is on: the owner's attachment loads plates on pegs and does both
 * extension and curl (Dec 19). preacher stays off until ticked: its lifts are
 * "if your bench has it" upgrades, never required. pullbar stays off until they say it is there: it changes the upper days (program.ts JOINS).
 */
export const DEFAULT_KIT = {
  dumbbells: true, dbWeights: SELECTTECH_552, lightdb: true, fixed: LIGHT_DB,
  ezbar: true, ezBar: 20, plates: PLATES,
  bench: true, legext: true, legcurl: true, preacher: false, bands: true, bandSet: [1, 2], anchor: false, pullbar: false,
};




/** Reps in reserve to aim for, by kind (brief: compounds 1-3, isolation 0-1). */
// Beginner block (Dec 19): every lift stops with 2-3 reps in reserve, the picture cards' rule, since the owner is still learning the lifts.
/** How close to failure, reps left at the end of a set: the choices, and the one a lifter who knows their weights starts from. */
export const EFFORTS = [[3, 4], [2, 3], [1, 2], [0, 1]];
export const KNOWS_EFFORT = [1, 2];
export const RIR = { compound: [2, 3], isolation: [2, 3] };
/** How close to failure a set may land and still count toward going up (the progression rule; unchanged). */
export const RIR_FLOOR = { compound: [1, 3], isolation: [0, 1] };

/** Is there a pair of dumbbells at all, fixed or adjustable? */
const anyPair = (kit) => Boolean(kit.dumbbells) || fixedOf(kit).length > 0;
/** Does the kit cover this exercise? A dumbbell lift takes any pair; whether one is near their weight is for fitLoad. */
export const hasKit = (ex, kit) => ex.kit.every((k) => (k === 'dumbbells' ? anyPair(kit) : Boolean(kit[k]))) && weightsFor(ex, kit).length > 0;

/** Every per-side plate total reachable with one plate of each size, ascending. */
function sideSums(plates) {
  let sums = [0];
  for (const p of plates) sums = [...new Set([...sums, ...sums.map((s) => s + p)])];
  return sums.sort((a, b) => a - b);
}

/** The band levels they have: 1 lighter, 2 heavier, and 3 for both at once. */
const bandsOf = ({ bandSet = [1, 2] }) => (bandSet.length > 1 ? [1, 2, 3] : [...bandSet]);

/**
 * Every weight this kit can set for an exercise, ascending. Dumbbells: the
 * adjustable steps plus the fixed pairs. EZ bar: the bar plus equal
 * plates a side (some totals can't be made with one plate of each size;
 * a size named twice is two pairs of it).
 * Leg attachment: plates on both pegs. Bands: 1 to 3.
 */
export function weightsFor(ex, kit) {
  if (ex.load === 'body') return [0];
  if (ex.load === 'band') return bandsOf(kit);
  if (ex.load === 'ez' || ex.load === 'plates') {
    const base = ex.load === 'ez' ? kit.ezBar ?? 20 : 0;
    return sideSums(kit.plates ?? PLATES).map((s) => base + 2 * s);
  }
  if (ex.fixedOnly) return fixedOf(kit).filter((w) => w <= ex.fixedOnly[0]).sort((a, b) => a - b); // the 15 is nearly twice the 8, over the head: more reps first, and the kickback for more
  const set = new Set([...(kit.dumbbells ? kit.dbWeights ?? SELECTTECH_552 : []), ...fixedOf(kit)]);
  return [...set].sort((a, b) => a - b);
}

/** The next weight up from w, or null at the top. */
export const nextWeight = (ex, kit, w) => weightsFor(ex, kit).find((x) => x > w) ?? null;

/** The next weight down from w (or the lightest at the bottom). */
export function prevWeight(ex, kit, w) {
  const ws = weightsFor(ex, kit);
  const below = ws.filter((x) => x < w);
  return below.length ? below[below.length - 1] : ws[0];
}

/** The heaviest settable weight at or below w (the lightest if none is; w itself for a lift they have no gear for, which fitKit then swaps). */
export function atOrBelow(ex, kit, w) {
  const ws = weightsFor(ex, kit);
  if (!ws.length) return w;
  const below = ws.filter((x) => x <= w);
  return below.length ? below[below.length - 1] : ws[0];
}

/** Heaviest weight the kit allows for an exercise. */
export const maxFor = (ex, kit) => weightsFor(ex, kit).at(-1);

/** Plates a side for a per-side total, largest first, or null if it can't be made. The largest that fits first, and without it where that leads nowhere (40 from a 25 and two 20s). */
export function perSide(side, plates) {
  const make = (left, own) => {
    if (Math.abs(left) < 1e-9) return [];
    const k = own.findIndex((p) => p <= left + 1e-9);
    if (k < 0) return null;
    const rest = make(left - own[k], own.slice(k + 1));
    return rest ? [own[k], ...rest] : make(left, own.slice(k + 1));
  };
  return make(side, [...plates].sort((a, b) => b - a));
}

/** Plates as words: "a 25, a 5 and a 2.5". */
const plateWords = (used) => {
  const a = used.map((p) => `a ${p}`);
  return a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0];
};
/** The plates for an EZ-bar total, beyond the bar: "a 25, a 5 and a 2.5 on each side", or null if it can't be made. */
export function platesText(total, kit) {
  const side = (total - (kit.ezBar ?? 20)) / 2;
  if (side === 0) return 'empty bar';
  const used = perSide(side, kit.plates ?? PLATES);
  return used ? `${plateWords(used)} on each side` : null;
}
/** Plates on the leg attachment's two pegs: "a 10 and a 2.5 on each peg". */
export function hornText(total, kit) {
  if (!total) return 'no plates';
  const used = perSide(total / 2, kit.plates ?? PLATES);
  return used ? `${plateWords(used)} on each peg` : null;
}
/**
 * A starting guess when one lift replaces another with a different kind of
 * load (a design estimate, shown as a guess): two dumbbells move to the bar
 * at about 90% of their sum, one dumbbell at about 1.5 times; otherwise the
 * lift's own start weight.
 */
export function startFor(ex, kit, from, fromWeight) {
  if (ex.load === 'body') return 0;
  if (ex.load === 'band') return 1;
  const weighted = from && (from.load === 'each' || from.load === 'one' || from.load === 'ez');
  if (ex.load === 'ez') {
    const mult = from?.load === 'each' ? 1.8 : from?.load === 'one' ? 1.5 : 1;
    return atOrBelow(ex, kit, weighted ? fromWeight * mult : (kit.ezBar ?? 20) + 20);
  }
  if (weighted && from.load !== 'ez') return atOrBelow(ex, kit, fromWeight);
  return atOrBelow(ex, kit, ex.start ?? 20);
}

/** The most reps a lift takes to make up for a lighter weight: the top the ceiling ladder goes to as well (progression.ts CEILING). */
export const MOST_REPS = 20;
/** Under this much of their number the lighter weight is another exercise: about what 8 reps become at 20 (our own rule). */
const NEAR_ENOUGH = 0.6;
/**
 * The weight they have that does the work of this one: itself, or the nearest one below with the reps that make up for it (the same
 * sum as next-load.ts), 20 at most. Null when it is too far below (NEAR_ENOUGH), or when all they have is heavier: never more than their number to make it fit.
 * @param {{weight: number, reps: number}} it */
export function fitLoad(ex, kit, { weight, reps }: {weight?: number, reps?: number}): {weight: number, reps: number}|null {
  const ws = weightsFor(ex, kit);
  if (ex.load === 'body' || ws.includes(weight)) return { weight, reps };
  const at = ws.findLast((w) => w <= weight);
  if (at == null) return null;
  const n = ex.load === 'band' ? reps : Math.max(reps, Math.round(37 - ((37 - reps) * at) / weight));
  return ex.load === 'band' || at >= weight * NEAR_ENOUGH ? { weight: at, reps: Math.max(reps, Math.min(MOST_REPS, n)) } : null;
}

/** What can stand in for a lift: its own list first (alt, on and on while it trains the same thing), then any other for the same muscle, the same kind first. */
function standIns(from, first) {
  const same = (ex) => ex.muscles.some((m) => from.muscles.includes(m));
  const chain = [];
  for (let ex = EXERCISES[first] ?? EXERCISES[from.alt]; ex && same(ex) && !chain.includes(ex); ex = EXERCISES[ex.alt]) chain.push(ex);
  const others = Object.values(EXERCISES).filter((ex) => ex !== from && !chain.includes(ex) && ex.muscles[0] === from.muscles[0]);
  return [...chain, ...others.filter((ex) => ex.kind === from.kind), ...others.filter((ex) => ex.kind !== from.kind)];
}

/**
 * The day with the gear there is. A lift stays wherever one of their weights does its work (fitLoad); else the nearest lift for the
 * same muscle comes in, with their own numbers for it (`own`) or a first guess, and never one the day already has. Where
 * nothing is left for that muscle, the lift is left out and named (`without`).
 * @param own their own numbers for a lift that stands in (program.ts withNumbers)
 */
export function fitKit<W extends {items: Loose[]}>(workout: W, kit: Partial<typeof DEFAULT_KIT>, own: (it: Loose) => Loose = (it) => it): Omit<W, 'items'> & {items: (import('./progression.ts').Planned & Loose)[], without?: string[]} {
  const day = new Set(workout.items.map((it) => it.ex));
  const without = [];
  const items = workout.items.flatMap((it) => {
    const from = EXERCISES[it.ex];
    const load = hasKit(from, kit) && fitLoad(from, kit, it);
    if (load) return [load.weight === it.weight ? { ...it } : { ...it, ...load, high: Math.max(it.high, load.reps), slotHigh: it.slotHigh ?? it.high, made: { weight: it.weight, reps: it.reps } }];
    for (const ex of standIns(from, it.alt)) {
      if (day.has(ex.id) || !hasKit(ex, kit)) continue;
      const like = ex.load === from.load, start = like ? it.weight : ['each', 'one'].includes(ex.load) ? ex.start ?? it.weight : Infinity;
      const weight = like ? atOrBelow(ex, kit, it.weight) : startFor(ex, kit, from, it.weight);
      const { last, addSets, wasLight, told, by, like: _, ...slot } = it; // of the lift that goes, not of this one
      const mine = own({ ...slot, ex: ex.id, weight, guess: true, swappedFrom: from.id, tempo: false });
      const fits = fitLoad(ex, kit, mine);
      if (!fits || (mine.guess && weightsFor(ex, kit)[0] > start)) continue; // the lightest they have is more than a first try should be
      day.add(ex.id);
      return [{ ...mine, ...fits, high: Math.max(mine.high, fits.reps) }];
    }
    without.push(it.ex);
    return [];
  });
  return { ...workout, items: items as (import('./progression.ts').Planned & Loose)[], ...(without.length && { without }) };
}

/** Exercises the kit can do. */
export const available = (kit) => Object.values(EXERCISES).filter((ex) => hasKit(ex, kit));

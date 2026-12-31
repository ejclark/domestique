/**
 * What each group of his numbers may hold (ADR 0127), field by field. The pages take these values as they are, into sums and onto the screen, so
 * a row that comes down with anything else in it is not taken; and a new field on the device stays there until it is named here.
 */
const DAY_OR_WORD = /^[\w:.+-]{1,40}$/;
const num = (v) => Number.isFinite(v) && v >= 0 && v < 1e14;
const word = (v) => typeof v === 'string' && DAY_OR_WORD.test(v);
const when = (v) => num(v) || word(v);
const yes = (v) => typeof v === 'boolean';
const nums = (v) => Array.isArray(v) && v.length <= 60 && v.every(num);
const oneOf = (...list) => (v) => list.includes(v);
const isObject = (o) => Boolean(o) && typeof o === 'object' && !Array.isArray(o);

/** The fields named here, those that are set. sure: anything else than what is asked is an error, not left out. @param {object} o @param {Record<string, (v: any) => boolean>} spec */
export function named(o, spec, sure = false) {
  if (sure && !isObject(o)) throw new TypeError('not a set of fields');
  return Object.fromEntries(Object.entries(spec).flatMap(([k, ok]) => {
    const v = isObject(o) && Object.hasOwn(o, k) ? o[k] : undefined;
    if (v === undefined || v === null) return [];
    if (!ok(v) && sure) throw new TypeError(`${k} is not what it should be`);
    return ok(v) ? [[k, v]] : [];
  }));
}
/** One value an exercise. A name nobody here knows stays: a newer page may have it. */
const byExercise = (o, one, sure) => {
  if (sure && !isObject(o)) throw new TypeError('not a list by exercise');
  return Object.fromEntries(Object.entries(isObject(o) ? o : {}).filter(([ex]) => DAY_OR_WORD.test(ex) && ex !== '__proto__').flatMap(([ex, v]) => one(ex, v)));
};
const numberEach = (o, sure) => byExercise(o, (ex, v) => Object.entries(named({ [ex]: v }, { [ex]: num }, sure)), sure);

const ANCHORS = { power: num, hr: num, lthr: num };
const EASED = { from: num, to: num, at: when, prevAt: when, day: when, skip: word };
/** Of an exercise's next time (liftUpdates in strength/progression.js), and of the program (store.js). */
const LIFT = { weight: num, reps: num, tempo: yes, guess: yes, own: yes, last: word, high: num, addSets: num, to: word };
export const PLAN = { days: num, phase: oneOf('build', 'lean'), short: yes, superset: yes, ease: yes, effort: (v) => nums(v) && v.length === 2 };
const DATES = { startAt: num, planAt: num, was: num };
/** What the first screen shows today beside the program: the day they picked, the workout they ended for good, what the lifter wears, the gear that is missing today, which missed days were answered (never why). */
const KIT = { dumbbells: yes, dbWeights: nums, lightdb: yes, fixed: nums, ezbar: yes, ezBar: num, plates: nums, bench: yes, legext: yes, legcurl: yes, preacher: yes, bands: yes, bandSet: nums, anchor: yes, pullbar: yes };
/** The gear that is different on one day (kit.js partOf): the same fields, those that differ. */
const away = (v) => isObject(v) && num(v.at) && isObject(v.kit) && Object.entries(v.kit).every(([k, x]) => Object.hasOwn(KIT, k) && KIT[k](x));
const TODAY = { pick: word, pickAt: num, letGo: num, top: word, away, missed: (v) => Array.isArray(v) && v.length <= 60 && v.every(word) };

/** @type {Record<string, (v: object, sure?: boolean) => object>} */
export const FITS = {
  numbers: (v, sure) => ({ anchors: named(v.anchors, ANCHORS, sure), anchorsAt: named(v.anchorsAt ?? {}, { power: when, hr: when, lthr: when }, sure), eased: named(v.eased ?? {}, EASED, sure) }),
  weight: (v, sure) => ({ value: null, ...named(v, { value: num, unit: oneOf('kg', 'lb') }, sure) }),
  kit: (v, sure) => ({ kit: named(v.kit, KIT, sure), seen: Boolean(v.seen) }),
  weights: (v, sure) => ({
    lifts: byExercise(v.lifts, (ex, l) => [[ex, named(l, LIFT, sure)]], sure),
    usual: v.usual ? { ...named(v.usual, { at: num }, sure), weights: numberEach(v.usual.weights ?? {}, sure) } : null,
    ...(v.hand && { hand: numberEach(v.hand, sure) }),
  }),
  program: (v, sure) => named(v, { ...PLAN, ...DATES }, sure),
  today: (v, sure) => named(v, TODAY, sure),
};
/** Fields without which the group is no use to a page. */
const NEEDS = { numbers: (v) => v.anchors.power && v.anchors.hr, weight: (v) => v.unit, kit: () => true, weights: () => true, program: (v) => v.days && v.phase, today: () => true };

/** A set from the home as the pages may have it, or null. @param {string} g @param {any} set */
export function fit(g, set) {
  try {
    const v = isObject(set) ? FITS[g](set, true) : null;
    return v && NEEDS[g](v) ? v : null;
  } catch {
    return null;
  }
}
/** Which lifts are in the weights (sets.js), or null. */
export const fitKnows = (k) => (isObject(k) && num(k.upTo) ? { upTo: k.upTo, ...(Array.isArray(k.but) && { but: k.but.filter(when).map(String) }) } : null);

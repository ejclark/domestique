/**
 * What the saved lifts say, in the lifting page's own value (store.js): which are in the list, and what weights they leave for next time.
 * One place for a lift that comes from another device, one thrown away here or there, and one put back (ADR 0104). The weights go lift by
 * lift, not workout by workout: a bench day that arrives late still sets the bench, also after a leg day done since.
 */
import { K } from '../saved-keys.js';
import { KEEP, StrengthStore, mergeLifts } from './store.js';

/** What the list holds of a lift; the rest is the row's own (liftDetail in lift-rows.js). */
const LISTED = ['dayId', 'name', 'at', 'coached', 'minutes', 'setsDone', 'setsPlanned', 'reps', 'upCount', 'lifts', 'changed', 'counted', 'spent', 'partOf'];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Is this lift's next weight the one a workout left? If not, a later one or a hand changed it. */
const leftBy = (now, set) => Boolean(now && set) && Object.entries(set).every(([k, v]) => same(now[k], v));
/** Two weights, or two times none. */
const equal = (a, b) => (!a && !b) || (leftBy(a, b) && leftBy(b, a));
/**
 * The weight a lift had as this workout ended, from its row (`was`, lift-rows.js): undefined where the row doesn't say, null for none. One that
 * an earlier workout left which is itself left out now doesn't stand: then what that one began from.
 */
function weightBefore(row, rows, ex) {
  let was = row.was?.[ex];
  for (const r of rows.filter((x) => x.discarded && x.id < row.id && x.was && ex in x.was).sort((a, b) => b.id - a.id)) if (was && equal(was, r.weights?.[ex])) was = r.was[ex];
  return was;
}
/** The kept workouts but this one, newest first. */
const besides = (row, rows) => rows.filter((r) => !r.discarded && r.id !== row.id).sort((a, b) => b.id - a.id);

/** The workouts this lift's weight grew through, this one first, where the first of them began at the app's own guess: a device that had none of his weights. Else none. */
function fromGuess(row, rows, ex) {
  const way = [];
  for (let r = row; r; r = besides(r, rows).find((x) => x.id < r.id && x.weights?.[ex])) {
    const began = r.items?.find((it) => it.ex === ex);
    if (!began || (way.length && way.at(-1).began !== r.weights[ex].weight)) return [];
    way.push({ left: r.weights[ex], began: began.weight });
    if (began.guess) return way;
  }
  return [];
}

/** Into the list, and its weights where nothing newer has them. @param {object} d the page's value @returns {boolean} whether anything changed */
function putIn(d, row, rows, known) {
  const said = Object.fromEntries(LISTED.filter((k) => row[k] !== undefined).map((k) => [k, row[k]]));
  const others = d.sessions.filter((s) => s.at !== row.at);
  // a full list drops nothing of its own for an old one: that one has its row
  if (others.length >= KEEP && row.at < Math.min(...others.map((s) => s.at))) return false;
  const newest = others.every((s) => s.at < row.at);
  const kept = besides(row, rows);
  d.sessions = [...others, said].sort((a, b) => b.at - a.at);
  for (const [ex, set] of known ? [] : Object.entries(row.weights ?? {})) {
    const later = kept.some((r) => r.id > row.id && r.weights?.[ex]) || others.some((s) => s.at > row.at && s.lifts?.some((l) => l.ex === ex));
    const before = kept.find((r) => r.weights?.[ex])?.weights[ex];
    const was = weightBefore(row, rows, ex), grew = fromGuess(row, rows, ex),
      his = d.lifts[ex] && !d.lifts[ex].guess && grew.length > 0 && !grew.some((g) => leftBy(d.lifts[ex], g.left)), // here is a weight that guess knew nothing of (Dec 29: 20 lb from the starter plan over his 47.5)
      byHand = was === undefined ? his : !equal(d.lifts[ex], was); // changed since this workout, so not by it
    if (!later && !(d.hand?.[ex] > row.at) && ((newest && !byHand) || !d.lifts[ex] || leftBy(d.lifts[ex], before) || leftBy(d.lifts[ex], row.before?.weights?.[ex]))) mergeLifts(d, { [ex]: set }); // else a hand changed it, maybe since
  }
  return true;
}

/** Out of the list, and each weight it had left goes back: to the newest other workout's, to what it began with, or to the program's start. */
function takeOut(d, row, rows, known) {
  d.sessions = d.sessions.filter((s) => s.at !== row.id);
  if (d.forRows) d.forRows = d.forRows.filter((x) => x.at !== row.id);
  const kept = besides(row, rows);
  for (const [ex, set] of known ? [] : Object.entries(row.weights ?? {})) {
    if (!leftBy(d.lifts[ex], set)) continue;
    const from = kept.some((r) => r.id > row.id && r.weights?.[ex]) ? undefined : weightBefore(row, rows, ex); // what it was, to the pound, also where a hand had set it
    const was = from ?? (from === null ? null : kept.find((r) => r.weights?.[ex])?.weights[ex]);
    const began = row.items?.find((it) => it.ex === ex);
    if (was) d.lifts[ex] = was;
    else if (from !== null && began && !began.guess && began.weight) d.lifts[ex] = { weight: began.weight, reps: began.reps, guess: false };
    else delete d.lifts[ex];
  }
}

const edit = (storage, change) => {
  let did = false;
  return new StrengthStore(storage).edit((d) => { did = change(d); }, { again: false }) && did;
};

/** One lift, new here or changed, or thrown away. @param {Storage} storage @param {object} row @param {object[]} [rows] every lift kept here
 * @param {boolean} [known] it is in the weights here already (home/sets.js), so it only joins the list @returns {boolean} whether the list took it */
export const settleLift = (storage, row, rows = [], known = false) => (row.discarded ? edit(storage, (d) => { takeOut(d, row, rows, known); return true; }) : Boolean(row.at) && edit(storage, (d) => putIn(d, row, rows, known)));

/** The lifts kept here that belong in the list and aren't, newest first. @param {Storage} storage @param {object[]} rows */
export function unlisted(storage, rows) {
  const listed = new Set(new StrengthStore(storage).sessions.map((s) => s.at));
  return rows.filter((r) => !r.discarded && r.at).sort((a, b) => b.id - a.id).slice(0, KEEP).filter((r) => !listed.has(r.at));
}

/**
 * The list and the rows say the same again: a lift that came while the phone had no room, or as the page closed, joins the list; one thrown
 * away meanwhile leaves it. A round fetches nothing twice, so nobody else would. Lifts older than a full list stay out.
 * @param {Storage} storage @param {object[]} rows every lift kept here @param {(row: object) => boolean} [known] as in settleLift, for each @returns {boolean} whether the list changed
 */
export function settleLifts(storage, rows, known = () => false) {
  if (storage.getItem(K.liftOpen)) return false; // a full phone keeps a finished lift open: finishing it again adds it
  const listed = new Set(new StrengthStore(storage).data.sessions.map((s) => s.at));
  const gone = rows.filter((r) => r.discarded && listed.has(r.id));
  const missing = unlisted(storage, rows);
  if (!gone.length && !missing.length) return false;
  return edit(storage, (d) => {
    for (const r of gone) takeOut(d, r, rows, known(r));
    return missing.reverse().map((r) => putIn(d, r, rows, known(r))).some(Boolean) || gone.length > 0;
  });
}

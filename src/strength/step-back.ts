/**
 * "Back": the last thing they did in a workout, undone, whatever it was, and the one before it the next time. Eric, Dec 27: "it felt like
 * only ever forward". A tap and a word both come through tried(), which keeps how things stood just before; back() puts them back there.
 *
 * It is about what they did, never about time: a rest that is gone back to has room to get ready again, and a set begins its own clock
 * anew. A set taken off the list is kept aside (Session.undone), so nothing that was logged is ever lost. "Back" is no pause:
 * a set, a clock and a voice all go on, and "stop" always comes first.
 */

/** This many steps back; a workout has some fifty (our own number). */
const MOST = 60;
/** A rest gone back to has at least this left, seconds: they were not ready. */
const AGAIN_SEC = 30;

const FIELDS = ['phase', 'i', 'steps', 'pending', 'dropped', 'chosen', 'restSec', 'restEnd', 'restAt', 'times', 'startedAt', 'quick', 'got'];

/** How the workout stands. */
const asItStands = (s: import('./session.ts').Session) => ({ ...Object.fromEntries(FIELDS.map((k) => [k, s[k]])), times: { ...s.times }, log: s.log.map((r) => ({ ...r })), page: s.page?.keep?.() });

const sameRows = (a, b) => a.length === b.length && a.every((r, k) => ['reps', 'weight', 'rir'].every((f) => r[f] === b[k][f]));
/** Did that do anything there is a way back from? */
const moved = (was, s) => was.phase !== s.phase || was.i !== s.i || was.steps !== s.steps || was.restSec !== s.restSec || !sameRows(was.log, s.log);

/**
 * Something they did, by tap or by word, with a way back from it. What it sets off (a set ended by its number, a lift left out by an answer) is one step with it.
 * @template T */
export function tried<T>(s: import('./session.ts').Session, act: () => T): T {
  if (s.trying) return act();
  const was = asItStands(s);
  s.trying = true;
  try {
    return act();
  } finally {
    s.trying = false;
    if (s.phase !== 'done' && moved(was, s)) s.trail = [...s.trail, was].slice(-MOST);
  }
}

/**
 * What "back" would do now, for the button's title and a screen reader; '' when there is nothing to undo.
 * */
export function backTo(s: import('./session.ts').Session) {
  const was = s.trail.at(-1);
  if (!was) return s.phase === 'rest' && s.log.length ? 'Back to the set' : '';
  if (was.phase === 'ready') return 'Back to before the first set';
  if (was.phase === 'set' && s.phase !== 'set') return 'Back to the set';
  if (was.phase === 'rest' && s.phase === 'set') return 'Back to the rest';
  return was.steps.length > s.steps.length ? 'Bring the lift back' : 'Undo that';
}

/** The weight each lift's sets to come stand at. */
const weights = (steps: {kind: string, ex: string, weight: number}[]): Record<string, number> => Object.fromEntries(steps.filter((x) => x.kind === 'work').map((x) => [x.ex, x.weight]));
/** The one set whose weight this step back put right, for the words: none when no weight moved. */
function changed(s: import('./session.ts').Session, stood: Record<string, number>): {weighs?: (typeof s.steps)[number]} {
  const weighs = s.steps.findLast((x) => x.kind === 'work' && stood[x.ex] !== undefined && x.weight !== stood[x.ex]);
  return weighs ? { weighs } : {};
}

/** One step back. @returns what happened, for the voice and the page; none: there is nothing to undo */
export function back(s: import('./session.ts').Session, now: number): Loose[] {
  const was = s.trail.pop();
  if (!was) return s.phase === 'rest' || s.phase === 'checkin' ? s.undo(now) : []; // a workout picked up again has no steps kept, but its last set
  s.alive(now);
  const [from, at, steps] = [s.phase, s.i, s.steps], stood = weights(steps);
  const gone = s.log.slice(was.log.length);
  if (gone.length) s.undone = [...s.undone, ...gone.map((r) => ({ ...r, undoneAt: now }))];
  Object.assign(s, Object.fromEntries(FIELDS.map((k) => [k, was[k]])), { log: was.log });
  if (was.page !== undefined) s.page.put(was.page);
  if (s.phase === 'ready') return [{ type: 'ready-back', step: s.step }];
  if (s.phase === 'set') {
    if (from === 'set' && at === s.i) return [{ type: 'put-back', step: s.step, ...changed(s, stood) }]; // a weight, in the middle of the set: that goes on
    s.begun();
    return [{ type: 'undone', step: s.step }];
  }
  if (s.phase === 'checkin') return [{ type: 'put-back', step: s.step }];
  s.fired = new Set();
  s.hold(now, AGAIN_SEC);
  if (from === 'set') return [{ type: 'rest-back', step: s.step, next: s.next, sec: Math.round((s.restEnd - now) / 1000) }];
  return [steps !== s.steps && s.next && s.steps.length > steps.length ? { type: 'lift-back', next: s.next } : { type: 'put-back', step: s.next ?? s.step, ...changed(s, stood) }];
}

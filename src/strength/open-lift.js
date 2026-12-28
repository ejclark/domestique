/**
 * One open workout at a time, and none lost (ADR 0052, the lifting page's version of ADR 0046). The workout under way is
 * written to this phone as it changes and stays there until it is finished, so a page that closes in the middle (the
 * phone's back button, a call, Android clearing memory) changes nothing: the page opens on it next time.
 */
import { Session, wasBrief } from './session.js';
import { K, tab } from '../saved.js';
import { clock } from './words.js';

export const OPEN_KEY = K.liftOpen;

/**
 * Write the workout down. Nothing is kept before the first set starts.
 * @param {Storage} storage @param {{session: Session, workout: object, dayId: string|null, watch: boolean, paused?: object|null, calm?: boolean}} run paused: something hurt (buddy-hurt.js); calm: something did, so no push; gate: the clock was waiting for "ready"; answer: the coach's last, still up; swapped: the lift each backup stands in for (swap.js); partOf: a second go, and the first one's time (visits.js); pace: when it was to be over (pace.js) @param {number} now
 */
export function keepOpen(storage, { session, workout, dayId, watch, paused = null, calm = false, gate = false, answer = '', pace = null, swapped = null, partOf = null }, now) {
  if (session.phase === 'ready' || session.phase === 'done') return;
  try {
    storage.setItem(OPEN_KEY, JSON.stringify({ savedAt: now, workout, dayId, watch, paused, calm, gate, answer, pace, swapped, ...(partOf && { partOf }), session: session.snapshot() }));
  } catch {
    /* storage full: the workout goes on, and saves as usual if it reaches its end */
  }
}

/** The workout waiting, or null. @param {Storage} storage */
export function loadOpen(storage) {
  try {
    const o = JSON.parse(storage.getItem(OPEN_KEY));
    return o?.session?.steps?.[o.session.i] && Array.isArray(o.session.log) && o.workout?.items ? o : null;
  } catch {
    return null;
  }
}

export const dropOpen = (storage) => storage.removeItem(OPEN_KEY);

/** Its session, ready to go on. @param {ReturnType<typeof loadOpen>} open @param {number} now */
export const reopen = (open, now) => Session.restore(open.session, { now, savedAt: open.savedAt, ...(isCold(open, now) && { restSec: COLD_REST }) });

/** Away this long, the next set isn't lifted straight off: the rest is long enough for a light one first. Both numbers are our own; the light set is the program's warm-up. */
const COLD_MS = 30 * 60000;
const COLD_REST = 120;
export const isCold = (open, now) => now - open.savedAt >= COLD_MS;
/** What stands on the screen, and is said, as they come back. */
export const backLine = (open, now) => (isCold(open, now) ? `Back in ${open.workout.name}. Do a light set first.` : `Back in ${open.workout.name}, where you left it.`);

/** Back within a moment: does the clock wait for "ready"? null: not that quick, so it does. */
export const briefly = (open, now) => (open.session.phase === 'rest' && open.session.restEnd && wasBrief(now, open.savedAt) ? { gate: Boolean(open.gate), answer: open.answer ?? '' } : null);

/**
 * A page that only loaded again, in the tab the lift was on in, moments ago: the lifter is across the room and touched nothing, so
 * it goes on by itself (main.js goOn). Another tab doesn't: two coaches would count one lift. Nor does a page opened much later.
 */
const GOES_ON_MS = 3 * 60000;
export const wasHere = (open, now) => {
  try {
    return tab.getItem(K.liftHere) === '1' && Math.abs(now - open.savedAt) < GOES_ON_MS;
  } catch {
    return false;
  }
};
/** The lift is on in this tab, or no longer. @param {boolean} on */
export function isHere(on) {
  try {
    if (on) tab.setItem(K.liftHere, '1'); else tab.removeItem(K.liftHere);
  } catch {
    /* no room, or not allowed: a page that loads again waits for a tap */
  }
}

const ago = (ms) => (ms < 90000 ? 'a minute ago' : ms < 5400000 ? `${Math.round(ms / 60000)} minutes ago` : ms < 129600000 ? `${Math.round(ms / 3600000)} hours ago` : `${Math.round(ms / 86400000)} days ago`);

/** A workout still on, seen from the first screen. @param {{session: Session, workout: object}} run @param {object} v session.view() */
export function goingLines({ session, workout }, v) {
  const sets = session.log.filter((l) => l.kind === 'work').length;
  const now = v.still ? 'Paused.' : v.phase === 'rest' ? `Rest, ${clock(v.restLeftSec)} left.` : v.phase === 'set' ? 'Your set waits for you.' : 'Every set is in.';
  return {
    sets,
    on: v.phase === 'rest' ? v.next : v.phase === 'set' ? v.step : null,
    title: `${workout.name} is still on`,
    sub: `${sets} of ${v.setsTotal} sets done. ${now}`.trim(),
  };
}

/** What the page says about it. @param {ReturnType<typeof loadOpen>} open @param {number} now @returns {{title: string, sub: string, sets: number, on: object|null}} on: the set they would go on with */
export function openLines(open, now) {
  const { steps, log, i, phase } = open.session;
  const sets = log.filter((l) => l.kind === 'work').length;
  const on = steps[phase === 'rest' ? i + 1 : i] ?? steps[i];
  return {
    sets,
    keeps: `${sets ? 'Done keeps the sets you did. ' : ''}New workout ${sets ? 'deletes them' : 'starts over'}.`,
    on: phase === 'checkin' ? null : on,
    title: `${open.workout.name} is still open`,
    sub: `${sets} of ${steps.filter((s) => s.kind === 'work').length} sets done, left ${ago(now - open.savedAt)}.${phase === 'checkin' ? ' Every set is in.' : ''}`,
  };
}

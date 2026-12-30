/**
 * "Don't count this workout": a look at the app, or a day that says nothing. One tap or one sentence at the end keeps a lift out of the
 * list, the weights, the week and the progress, and keeps its sets and everything said, marked not counted, on this device. Why isn't asked, and
 * nothing may read a reason into it. It is the leaving out we have (leave-out.js) with a mark on the row. Untouched, every workout counts.
 * The words are here and nowhere else.
 */
import { leaveOut, putBack } from './leave-out.js';
import { settleLift } from './settle.js';

export const WORDS = {
  tap: 'Don’t count this workout',
  kept: 'Not counted. Your weights and progress stay as they were. What you said is kept.',
  /** In a list, by the name of the workout. */
  short: 'Don’t count it',
  undo: 'Count it',
  back: 'It counts again.',
  fault: 'Not saved: this device has no room for it.',
  row: 'not counted',
};

const said = (text) => String(text).toLowerCase().replace(/[’']/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const AROUND = ['(?:(?:um|uh|oh|well|okay|ok|hey|no|coach|actually|please|so) )*', '(?: (?:please|coach|thanks|thank you|today|then|again|actually))*'];
const whole = (words) => new RegExp(`^${AROUND[0]}${words}${AROUND[1]}$`);
const THIS = '(?:this|that|it)(?: (?:one|workout|session))?', NAMED = '(?:this|that|the) (?:workout|session)';
const NOT = whole(`(?:(?:dont|do not) (?:count|save|keep) ${THIS}|(?:discard|throw away|throw out) ${NAMED}|throw ${NAMED} (?:away|out)|${NAMED} (?:doesnt|does not|shouldnt) count|${NAMED} was (?:just |only )?a test)`); // "that was a test" may be about one set
const COUNT = whole('count (?:this|that|it)(?: (?:one|workout|session))?(?: as a workout)?');
/** The same, out loud, as the whole of what was said: a longer line is a comment, and kept as one. @returns {boolean|null} true: not counted; false: counted after all; null: neither */
export const notCountedIn = (text) => (NOT.test(said(text)) ? true : COUNT.test(said(text)) ? false : null);

/**
 * A finished lift, one way or the other. What was said in it gets the same mark in the report (buddy-log.js), and a lift that waits for its
 * reps from the watch stops waiting, or waits again.
 * @param {{storage: Storage, rows: ReturnType<typeof import('../saved.js').records>, store: import('./store.js').StrengthStore, log?: import('./buddy-log.js').BuddyLog}} o
 * @param {number} id @param {boolean} on @returns {Promise<boolean>} whether it is on the device
 */
export async function setNotCounted({ storage, rows, store, log }, id, on, now = Date.now()) {
  try {
    const row = await rows.get(id);
    if (!row) return false;
    if (Boolean(row.notCounted) !== on) {
      if (on) {
        const watched = store.data.watched?.at === id ? store.data.watched : undefined;
        await leaveOut(storage, rows, id, now, { notCounted: now, ...(watched && { watched }) });
      } else await putBack(storage, rows, id);
      store.edit((d) => {
        if (on && d.watched?.at === id) d.watched = null;
        if (!on && row.watched) d.watched ??= row.watched;
      }); // and the page's own copy is read again
      if (store.data.sessions.some((s) => s.at === id) === on) return false; // no room for the list: the next open settles it
    }
    log?.markNotCounted(id, row.end ?? id, on);
    return true;
  } catch {
    return false;
  }
}

/** The page closed between a lift's mark and the list: the list follows as the page opens. @returns {Promise<boolean>} whether anything changed */
export async function finishLeaving(storage, rows, store) {
  try {
    const all = (await rows.readable()).rows, late = all.filter((r) => r.discarded && store.data.sessions.some((s) => s.at === r.id));
    for (const r of late) settleLift(storage, r, all);
    if (late.length) store.edit(() => {});
    return late.length > 0;
  } catch {
    return false;
  }
}

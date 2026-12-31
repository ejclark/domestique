/**
 * The workout just finished, kept for this tab alone, so its summary (strength.html#done) is still there after a refresh or on the way
 * back from Your progress. Only what draws the screen: the workout itself is saved before this is written, and is never saved from here.
 */
import { tab } from '../saved.js';
import { K } from '../saved-keys.js';

let done = null;

/** @param {{workout: object, log: object[], kit: object, times: object, demo: boolean, kept: boolean, dayId: string|null, rates: boolean, endedAt: number, row: object|null, ending: object|null, spent?: object, line?: string, steps?: object[]}} d line, steps: what the end says and its row of sets (finish/scene-end.js); ending: what a set put right later is worked out from (watch-save.js) */
export function keepDone(d) {
  done = d;
  try { tab.setItem(K.liftDone, JSON.stringify(d)); } catch { /* no room: a refresh shows the first screen */ }
}

/** @returns {Parameters<typeof keepDone>[0]|null} */
export function loadDone() {
  if (done) return done;
  try {
    const d = JSON.parse(tab.getItem(K.liftDone));
    if (d?.workout?.items && Array.isArray(d.log) && d.kit && d.times) done = d;
  } catch { /* nothing readable: none */ }
  return done;
}

export function dropDone() {
  done = null;
  try { tab.removeItem(K.liftDone); } catch { /* not allowed: nothing was kept either */ }
}

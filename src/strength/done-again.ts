/**
 * The workout just finished, kept for this tab alone, so its summary (strength.html#done) is still there after a refresh or on the way
 * back from Your progress. Only what draws the screen: the workout itself is saved before this is written, and is never saved from here.
 */
import { tab } from '../saved.ts';
import { K } from '../saved-keys.ts';

let done = null;

/** @param d line, steps: what the end says and its row of sets (finish/scene-end.ts); ending: what a set put right later is worked out from (watch-save.ts) */
export function keepDone(d: {workout: Loose, log: Loose[], kit: Loose, times: Loose, demo: boolean, kept: boolean, dayId: string|null, rates: boolean, endedAt: number, row: Loose|null, ending: Loose|null, spent?: Loose, not?: boolean, line?: string, steps?: Loose[]}) {
  done = d;
  try { tab.setItem(K.liftDone, JSON.stringify(d)); } catch { /* no room: a refresh shows the first screen */ }
}

export function loadDone(): Parameters<typeof keepDone>[0]|null {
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

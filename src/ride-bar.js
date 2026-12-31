/**
 * The ride bar, one control at the foot of every ride view (Eric, Dec 21:
 * joined, easy to hit). Riding, it is one wide Pause; paused, it splits into
 * Resume and Finish (Eric, Dec 22), so nothing mid-effort can end the ride.
 * ride-bar.css shows the half that applies. Here is only what the bar says and
 * which press each half takes; how a press behaves is Hold's (src/kit/hold):
 * - Pause and Resume are a tap: nothing is lost by a stray one. A longer
 *   press does the same thing once, so a held Pause never does nothing.
 * - Finish, which ends the ride, is a hold to end. Before a ride the same
 *   button starts one, with a plain tap.
 */
import { holdToEnd } from './kit/hold/end.js';
import { press } from './kit/hold/press.js';

/** A Pause held this long acts without waiting for the finger to lift. */
export const PAUSE_HELD_MS = 500;

/**
 * The line under Finish's own words, which say how long to hold it (F-6: a
 * rider didn't know a press does nothing until held): what comes next, in
 * plain words beside the button itself (F-6, held-out ho-13). Stopping loses nothing: the finish
 * screen asks whether to save or discard (ADR 0046). A practice ride isn't
 * saved, so it says that instead of promising it.
 * @param {boolean} practice a demo or practice ride
 */
export const stopNote = (practice) => (practice ? 'Practice ride: not saved' : 'Then save it or discard it');

/** What Finish says aloud to a rider who can't hold it. */
export const STOP_AGAIN = 'Press Finish again to end the ride.';

/** Under Pause: where the way out is, since Finish shows only once paused. */
export const PAUSE_HINT = 'Pause to finish';
/** In its place while a newer version waits for a pause (update-note.js). */
export const READY_HINT = 'New version: pause to get it';

/**
 * The Pause half: a tap pauses, a tap resumes; held, it acts once.
 * @param {HTMLButtonElement} btn
 * @param {{isRiding: () => boolean, onToggle: () => void}} handlers
 */
export function pauseButton(btn, { isRiding, onToggle }) {
  press(btn, { ms: PAUSE_HELD_MS, live: isRiding, onHeld: onToggle, onTap: () => onToggle(), onPress: () => onToggle() });
}

/**
 * The Start and Finish half: Start is a tap; Finish is held.
 * @param {HTMLButtonElement} btn
 * @param {{isRiding: () => boolean, onStart: () => void, onStop: () => void, onAsk?: (asking: boolean) => void}} handlers
 *   onAsk: Finish is waiting for the second press (true), or gave up waiting (false)
 * @returns {ReturnType<typeof holdToEnd>} its words, for as long as there is a ride
 */
export function startStopButton(btn, { isRiding, onStart, onStop, onAsk }) {
  return holdToEnd(btn, { ends: 'the ride', word: 'finish', live: isRiding, onIdle: onStart, onEnd: onStop, onAsk });
}

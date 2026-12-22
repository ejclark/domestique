/**
 * The Start/Stop button. Start is a tap. Stop is a press-and-hold (0.9 s,
 * with a fill showing progress) so a sweaty brush against the screen
 * can't end the ride.
 */

export const HOLD_MS = 900;

/**
 * The hold, in the words the button uses: "1 second" (HOLD_MS rounded to
 * whole seconds), spelled out because the button is in capitals and "1 S"
 * read as a letter in the deploy shots.
 */
const holdSec = Math.max(1, Math.round(HOLD_MS / 1000));
export const holdWords = `${holdSec} second${holdSec === 1 ? '' : 's'}`;

/**
 * The button's words while riding: how long to hold, said up front (F-6: a
 * rider didn't know a press does nothing until held), with a second line
 * (stopNote) saying what comes next.
 * @param {boolean} practice a demo or practice ride
 */
export const stopLabel = (practice) => `Hold ${holdWords} to stop`;

/**
 * The line under the stop button: what comes next, in plain words beside the
 * button itself (F-6, held-out ho-13). Stopping loses nothing: the finish
 * screen asks whether to save or discard (ADR 0046). A practice ride isn't
 * saved, so it says that instead of promising it.
 * @param {boolean} practice a demo or practice ride
 */
export const stopNote = (practice) => (practice ? 'Practice ride: not saved' : 'Then save it or discard it');

/**
 * @param {HTMLButtonElement} btn
 * @param {{isRiding: () => boolean, onStart: () => void, onStop: () => void}} handlers
 */
export function startStopButton(btn, { isRiding, onStart, onStop }) {
  let holdTimer = null;
  let stoppedAt = 0;
  let stopPress = false; // this press began as a hold on Stop, however long it lasts
  let liftedAt = 0;
  const cancel = () => {
    clearTimeout(holdTimer);
    holdTimer = null;
    btn.dataset.holding = false;
  };
  btn.addEventListener('pointerdown', (e) => {
    stopPress = isRiding();
    if (!stopPress) return;
    // Keep the press on the button through a small finger drift: without
    // capture, sliding a few pixels off fired pointerleave and dropped the hold
    try { btn.setPointerCapture?.(e.pointerId); } catch {}
    btn.dataset.holding = true;
    holdTimer = setTimeout(() => {
      cancel();
      stoppedAt = Date.now();
      onStop();
    }, HOLD_MS);
  });
  btn.addEventListener('pointerup', () => { liftedAt = Date.now(); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancel);
  btn.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press opens no menu
  // A long press on Android starts selecting the button's words, and the
  // browser then cancels the pointer, which undid the hold (Eric, Dec 21).
  // CSS turns selection off (polish.css); this backs it up.
  btn.addEventListener('selectstart', (e) => e.preventDefault());
  btn.addEventListener('click', () => {
    // the click that ends a hold: a finger or mouse kept down past the stop used to start a new ride as it lifted
    const ends = stopPress && Date.now() - liftedAt < 1000;
    stopPress = false;
    if (isRiding() || ends || Date.now() - stoppedAt < 1000) return;
    onStart();
  });
}

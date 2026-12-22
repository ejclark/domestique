/**
 * The Start/Stop button. Start is a tap. Stop is a press-and-hold (0.9 s,
 * with a fill showing progress) so a sweaty brush against the screen
 * can't end the ride.
 */

export const HOLD_MS = 900;
/**
 * Pause is a short hold, long enough that a drip of sweat or a brush can't
 * pause the ride, short enough not to feel like work (Eric, Dec 21: hold for
 * both, not sure about holding to pause, so this is the one number to tune).
 * Resume stays a tap: nothing is lost by resuming.
 */
export const PAUSE_HOLD_MS = 350;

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
 * (stopNote) saying what stopping keeps.
 * @param {boolean} practice a demo or practice ride
 */
export const stopLabel = (practice) => `Hold ${holdWords} to stop`;

/**
 * The line under the stop button: stopping keeps the ride so far (Past
 * rides), in plain words beside the button itself (F-6, held-out ho-13: only
 * the Past rides hint said so). A practice ride isn't saved, so it says that
 * instead of promising it.
 * @param {boolean} practice a demo or practice ride
 */
export const stopNote = (practice) => (practice ? 'Practice ride: not saved' : 'Your ride so far is saved');

/**
 * @param {HTMLButtonElement} btn
 * @param {{isRiding: () => boolean, onStart: () => void, onStop: () => void}} handlers
 */
export function startStopButton(btn, { isRiding, onStart, onStop }) {
  let holdTimer = null;
  let stoppedAt = 0;
  const cancel = () => {
    clearTimeout(holdTimer);
    holdTimer = null;
    btn.dataset.holding = false;
  };
  btn.addEventListener('pointerdown', (e) => {
    if (!isRiding()) return;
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
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancel);
  btn.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press opens no menu
  // A long press on Android starts selecting the button's words, and the
  // browser then cancels the pointer, which undid the hold (Eric, Dec 21).
  // CSS turns selection off (polish.css); this backs it up.
  btn.addEventListener('selectstart', (e) => e.preventDefault());
  btn.addEventListener('click', () => {
    if (isRiding() || Date.now() - stoppedAt < 1000) return; // the click that ends a hold
    onStart();
  });
}

/**
 * Pause as a short hold, beside Stop in one bar. Pointer: hold PAUSE_HOLD_MS
 * to pause, tap to resume. Keyboard (a click with no pointer) toggles at once,
 * since a key press can't be a stray brush.
 * @param {HTMLButtonElement} btn
 * @param {{isPaused: () => boolean, onToggle: () => void, ms?: number}} handlers
 */
export function holdToPause(btn, { isPaused, onToggle, ms = PAUSE_HOLD_MS }) {
  let timer = null;
  let firedAt = 0;
  btn.style?.setProperty?.('--hold-ms', `${ms}ms`);
  const cancel = () => { clearTimeout(timer); timer = null; btn.dataset.holding = false; };
  btn.addEventListener('pointerdown', (e) => {
    if (isPaused()) return; // resuming is a tap
    try { btn.setPointerCapture?.(e.pointerId); } catch {}
    btn.dataset.holding = true;
    timer = setTimeout(() => { cancel(); firedAt = Date.now(); onToggle(); }, ms);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancel);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('selectstart', (e) => e.preventDefault());
  btn.addEventListener('click', (e) => {
    if (Date.now() - firedAt < 600) return; // the click that ends the hold
    if (e.detail === 0 || isPaused()) onToggle(); // keyboard, or a tap to resume
  });
}

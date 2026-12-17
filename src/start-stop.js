/**
 * The Start/Stop button. Start is a tap. Stop is a press-and-hold (0.9 s,
 * with a fill showing progress) so a sweaty brush against the screen
 * can't end the ride.
 */

export const HOLD_MS = 900;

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
  btn.addEventListener('pointerdown', () => {
    if (!isRiding()) return;
    btn.dataset.holding = true;
    holdTimer = setTimeout(() => {
      cancel();
      stoppedAt = Date.now();
      onStop();
    }, HOLD_MS);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancel);
  btn.addEventListener('contextmenu', (e) => e.preventDefault()); // a long press opens no menu
  btn.addEventListener('click', () => {
    if (isRiding() || Date.now() - stoppedAt < 1000) return; // the click that ends a hold
    onStart();
  });
}

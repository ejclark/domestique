/**
 * Press and hold a step button to keep stepping: one step on the press,
 * then after a short pause it repeats, faster the longer it is held, so
 * 60% to 100% is one hold instead of forty taps. Lifting the finger, or
 * sliding it off the button, stops it. A keyboard press (Enter or Space,
 * which fires click with detail 0) still steps once.
 *
 * repeatDelay is the pure timing, tested in node; holdRepeat wires a button.
 */

/** Timing: pause before repeating, first repeat gap, fastest gap, speed-up per step. */
export const HOLD = { delay: 380, start: 170, fastest: 45, accel: 0.86 };

/**
 * Milliseconds to wait before the nth step of a hold (n = 0 is the pause
 * after the first step).
 * @param {number} n
 * @param {typeof HOLD} [t]
 * @returns {number}
 */
export function repeatDelay(n, t = HOLD) {
  if (n <= 0) return t.delay;
  return Math.max(t.fastest, Math.round(t.start * t.accel ** (n - 1)));
}

/**
 * Make a button step on press and keep stepping while held.
 * @param {HTMLElement} btn
 * @param {() => void} step one notch
 * @param {typeof HOLD} [t]
 * @returns {() => void} unwire
 */
export function holdRepeat(btn, step, t = HOLD) {
  let timer = null;
  let n = 0;
  const stop = () => {
    clearTimeout(timer);
    timer = null;
    btn.removeAttribute('data-held');
  };
  const tick = () => {
    step();
    btn.dataset.held = 'true';
    timer = setTimeout(tick, repeatDelay(++n, t));
  };
  const down = (e) => {
    if (e.button > 0) return;
    e.preventDefault(); // no text selection or long-press menu
    btn.setPointerCapture?.(e.pointerId);
    stop();
    n = 0;
    step();
    timer = setTimeout(tick, repeatDelay(0, t));
  };
  const leave = (e) => {
    const r = btn.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) stop();
  };
  const key = (e) => {
    if (!e?.detail) step(); // keyboard or script: pointer presses already stepped
  };
  const menu = (e) => e.preventDefault();
  const on = [
    ['pointerdown', down],
    ['pointerup', stop],
    ['pointercancel', stop],
    ['lostpointercapture', stop],
    ['pointermove', leave],
    ['click', key],
    ['contextmenu', menu],
  ];
  for (const [type, fn] of on) btn.addEventListener(type, fn);
  return () => {
    stop();
    for (const [type, fn] of on) btn.removeEventListener(type, fn);
  };
}

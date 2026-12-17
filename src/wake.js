/**
 * Screen wake lock: keep the phone awake while riding. Chrome drops the
 * lock whenever the page is hidden, so call hold() again when it returns.
 */

let lock = null;

/**
 * @param {() => boolean} wanted whether a ride is on
 * @param {(type: string, detail?: object) => void} note event log
 */
export async function holdWakeLock(wanted, note) {
  if (!('wakeLock' in navigator) || !wanted()) return;
  try {
    lock = await navigator.wakeLock.request('screen');
    note('wake-lock-on');
    lock.addEventListener('release', () => note('wake-lock-released'));
  } catch (err) {
    note('wake-lock-error', { text: err.message });
  }
}

/** Let the screen sleep again. */
export function releaseWakeLock() {
  lock?.release();
  lock = null;
}

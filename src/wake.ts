/**
 * Screen wake lock: keep the phone awake while riding. Chrome drops the
 * lock whenever the page is hidden, so call hold() again when it returns.
 * Whether it holds goes to onHealth (heuristic review H6), so the screen
 * can say so when it doesn't: 'ok', 'failed' (refused, or dropped while the
 * rider is looking, as battery saver does) or 'unsupported' (no API, as on
 * older iPhones, where a locked screen suspends the page).
 */

let lock = null;

/**
 * @param wanted whether a ride is on
 * @param note event log
 */
export async function holdWakeLock(wanted: () => boolean, note: (type: string, detail?: Loose) => void, { nav = globalThis.navigator, doc = globalThis.document, onHealth = () => {} }: {nav?: Loose, doc?: Loose, onHealth?: (h: 'ok'|'failed'|'unsupported') => void} = {}) {
  if (!wanted()) return;
  if (!nav || !('wakeLock' in nav)) {
    note('wake-lock-unsupported');
    onHealth('unsupported');
    return;
  }
  try {
    const got = await nav.wakeLock.request('screen');
    lock = got;
    note('wake-lock-on');
    onHealth('ok');
    got.addEventListener('release', () => {
      note('wake-lock-released');
      // hidden pages lose the lock and get it back on return (app.ts); a drop in view is a real failure
      if (lock === got && wanted() && doc?.visibilityState === 'visible') onHealth('failed');
    });
  } catch (err) {
    note('wake-lock-error', { text: err.message });
    onHealth('failed');
  }
}

/** Let the screen sleep again. */
export function releaseWakeLock() {
  const held = lock;
  lock = null; // first, so its release event reads as ours, not a failure
  held?.release();
}

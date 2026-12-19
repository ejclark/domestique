/**
 * The platform note (heuristic review H6): when the voice or the screen's
 * wake lock fails, say so on screen, plainly and until it's fixed, with what
 * to do. Both channels used to fail into the log only, so a rider could ride
 * on with no voice and a screen about to sleep and never know.
 *
 * platformNotes is pure and tested; paintPlatformNotes draws the strip.
 */

/**
 * What to show, most important first.
 * @param {{voice: string|null, wake: string|null, riding: boolean}} s
 *   voice and wake are 'ok', 'failed', 'unsupported' or null (not tried yet)
 * @returns {{key: string, text: string, action: 'voice'|'wake'|null}[]}
 */
export function platformNotes({ voice, wake, riding }) {
  const notes = [];
  if (voice === 'failed') notes.push({ key: 'voice', text: 'Voice is off: tap to retry', action: 'voice' });
  if (voice === 'unsupported') notes.push({ key: 'voice', text: 'No voice in this browser: watch the screen', action: null });
  if (riding && wake === 'failed') notes.push({ key: 'wake', text: 'Screen may sleep: tap to retry', action: 'wake' });
  if (riding && wake === 'unsupported') notes.push({ key: 'wake', text: 'Screen may sleep: turn off auto-lock in phone Settings', action: null });
  return notes;
}

/**
 * Draw the notes as a strip at the top of the page (before #warn), shown
 * during a ride too. Each note with an action is a button.
 * @param {ReturnType<typeof platformNotes>} notes
 * @param {(action: 'voice'|'wake') => void} onTap
 */
export function paintPlatformNotes(notes, onTap) {
  let box = document.getElementById('platform-note');
  if (!notes.length) {
    if (box) box.hidden = true;
    return;
  }
  if (!box) {
    box = document.createElement('div');
    box.id = 'platform-note';
    box.setAttribute('role', 'alert');
    const anchor = document.getElementById('warn');
    if (anchor) anchor.before(box);
    else document.body.prepend(box);
  }
  box.hidden = false;
  box.replaceChildren(
    ...notes.map((n) => {
      const el = document.createElement(n.action ? 'button' : 'p');
      el.className = 'warn';
      el.dataset.note = n.key;
      el.textContent = n.text;
      if (n.action) el.addEventListener('click', () => onTap(n.action));
      return el;
    }),
  );
}

/**
 * Keeps the voice and wake health and repaints the note on every change.
 * @param {{isRiding: () => boolean, onTap: (action: 'voice'|'wake') => void}} o
 */
export function platformHealth({ isRiding, onTap }) {
  const state = { voice: null, wake: null };
  return {
    /** @param {'voice'|'wake'} key @param {string|null} h */
    set(key, h) {
      state[key] = h;
      paintPlatformNotes(platformNotes({ ...state, riding: isRiding() }), onTap);
    },
  };
}

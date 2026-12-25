/**
 * The platform note (heuristic review H6): when the voice or the screen's
 * wake lock fails, or a resumed ride's sensor needs a tap, say so on screen, plainly and until it's fixed, with what
 * to do. Both channels used to fail into the log only, so a rider could ride
 * on with no voice and a screen about to sleep and never know.
 *
 * platformNotes is pure and tested; paintPlatformNotes draws the strip.
 */

/**
 * What to show, most important first.
 * @param {{voice: string|null, wake: string|null, room?: 'full'|null, sensors?: ('power'|'hr')[]|null, riding: boolean}} s
 *   room: 'full' while the ride can't be written down (ride-log.js save); voice and wake are 'ok', 'failed', 'unsupported' or null (not tried yet); sensors: the ones a resumed ride
 *   had before the page closed and has not heard from since (ride-place.js missingSensors)
 * @returns {{key: string, text: string, action: 'voice'|'wake'|'power'|'hr'|null}[]}
 */
export function platformNotes({ voice, wake, room = null, sensors = null, riding }) {
  const notes = [];
  if (riding && room === 'full') notes.push({ key: 'room', text: 'Phone is out of room: keep this page open until you save', action: null });
  for (const kind of riding ? sensors ?? [] : []) notes.push({ key: kind, text: `${kind === 'hr' ? 'Heart rate strap' : 'Power pedals'}: tap to connect`, action: kind });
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
 * @param {(action: 'voice'|'wake'|'power'|'hr') => void} onTap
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
 * @param {{isRiding: () => boolean, onTap: (action: 'voice'|'wake'|'power'|'hr') => void}} o
 */
export function platformHealth({ isRiding, onTap }) {
  const state = { voice: null, wake: null, room: null, sensors: null };
  return {
    /** @param {'voice'|'wake'|'room'|'sensors'} key @param {string|string[]|null} h */
    set(key, h) {
      state[key] = h;
      paintPlatformNotes(platformNotes({ ...state, riding: isRiding() }), onTap);
    },
  };
}

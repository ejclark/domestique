/**
 * The platform note (heuristic review H6): when the voice or the screen's
 * wake lock fails, or a resumed ride's sensor needs a tap, say so on screen, plainly and until it's fixed, with what
 * to do. Both channels used to fail into the log only, so a rider could ride
 * on with no voice and a screen about to sleep and never know.
 *
 * platformNotes is pure and tested; paintPlatformNotes draws them, and src/kit/say/notes.js shows one at a time.
 */
import { actionNode } from './kit/press/button.js';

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

/** Which note of the page's each belongs to (ORDER in src/kit/say/notes.js): the sensors are one, with a button for each. */
const GROUP = { hr: 'sensors', power: 'sensors' };
const GROUPS = ['room', 'sensors', 'voice', 'wake'];

/**
 * Draws them, and hands each to what decides which shows. Each with an action is a button.
 * @param {ReturnType<typeof platformNotes>} list @param {(action: 'voice'|'wake'|'power'|'hr') => void} onTap @param {{set: (key: string, node: HTMLElement|null) => void}} notes @param {HTMLElement} box holds them
 */
export function paintPlatformNotes(list, onTap, notes, box) {
  for (const group of GROUPS) {
    const mine = list.filter((n) => (GROUP[n.key] ?? n.key) === group);
    let node = [...box.children].find((c) => c.dataset.group === group);
    if (!mine.length) { notes.set(group, null); continue; }
    if (!node) {
      node = document.createElement('div');
      node.dataset.group = group;
      box.append(node);
    }
    node.replaceChildren(...mine.map((n) => {
      const el = n.action ? actionNode(n.text, { does: 'run', type: 'button', class: 'warn', 'data-note': n.key }, () => onTap(n.action)) : document.createElement('p');
      if (!n.action) Object.assign(el, { className: 'warn', textContent: n.text }).dataset.note = n.key;
      return el;
    }));
    notes.set(group, node);
  }
}

/**
 * Keeps the voice and wake health and repaints the notes on every change.
 * @param {{isRiding: () => boolean, onTap: (action: 'voice'|'wake'|'power'|'hr') => void, notes: Parameters<typeof paintPlatformNotes>[2], box: HTMLElement}} o
 */
export function platformHealth({ isRiding, onTap, notes, box }) {
  const state = { voice: null, wake: null, room: null, sensors: null };
  return {
    /** @param {'voice'|'wake'|'room'|'sensors'} key @param {string|string[]|null} h */
    set(key, h) {
      state[key] = h;
      paintPlatformNotes(platformNotes({ ...state, riding: isRiding() }), onTap, notes, box);
    },
  };
}

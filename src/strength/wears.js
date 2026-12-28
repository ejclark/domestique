/** What the lifter wears on top, everywhere the app draws him: in a set, in a lesson, on the pictures. One word, chosen in the lifting settings and kept on this phone; a tank until somebody chooses. */
import { K } from '../saved.js';

let top = 'tank';
/** 'tank' or 'bare' (lifter3d/outfits.js TOPS). */
export const wears = () => top;
/** @param {string} [want] anything but 'bare' is the tank */
export const setWears = (want) => (top = want === 'bare' ? 'bare' : 'tank');
/** For a page that shows him and doesn't open the lifting store (the front page): what was chosen there. @param {{getItem: Function}} storage */
export function wearsSaved(storage) { let kept = null; try { kept = JSON.parse(storage.getItem(K.strength) ?? 'null'); } catch { /* nothing readable: the tank */ } return setWears(kept?.top); }

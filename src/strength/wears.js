/** What the lifter wears on top, everywhere the app draws him: in a set, in a lesson, on the pictures. One word, chosen in the lifting settings and kept on this phone; a tank until somebody chooses. */

let top = 'tank';
/** 'tank' or 'bare' (lifter3d/outfits.js TOPS). */
export const wears = () => top;
/** @param {string} [want] anything but 'bare' is the tank */
export const setWears = (want) => (top = want === 'bare' ? 'bare' : 'tank');

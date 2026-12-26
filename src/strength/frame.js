/**
 * The words and sizes of the one frame a workout has on a laptop or a TV (lift-frame.css): the same thing in the same place from get set
 * to the end. Pure; live-ui.js and main.js draw it. The places themselves are the sheet's.
 */
import { shortName } from './buddy-words.js';
import { targetParts } from './words.js';

/** The windows that have it: the sheet's own rule, word for word (a test holds the two together). */
export const FRAME = '(orientation: landscape) and (min-height: 421px), (orientation: landscape) and (pointer: fine)';
let asked = null;
export const framed = () => Boolean((asked ??= globalThis.matchMedia?.(FRAME))?.matches);

/** As many letters as leave the lifter's head free beside the name, our own number: "Squat", "Curl", "Row". */
export const SHORT = 6;
/** May he stand beside the name, with all the height there is? Else he begins under it. The rest before a set and the set ask the same lift, so he never moves between them. @param {{ex: string, name: string}|null} step */
export const standsTall = (step) => Boolean(step) && shortName(step).length <= SHORT;
/** The name's length, for the sheet to size it by: one line, never cut off. */
export const lettersIn = (name) => String(name.replace(/ \(.*\)$/, '').length);

/**
 * What stands under the lift's name: what is in the hands, then how many. The number for the whole set is here and on the bar, so the big one counts and nothing else.
 * @param {object} step @returns {string[]} "8 lb each hand", "13 reps"
 */
export function underName(step) {
  const { reps, load } = targetParts(step);
  const held = load.word === 'bodyweight' ? 'no weight' : load.word ?? `${load.n}${load.u}${load.sub}`;
  return [held, `${reps.n}${reps.u}${reps.sub}`];
}

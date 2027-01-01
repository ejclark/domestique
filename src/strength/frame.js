/**
 * The words and sizes of the one frame a workout has on a laptop or a TV (lift-frame.css): the same thing in the same place from get set
 * to the end. Pure; live-ui.ts and main.ts draw it. The places themselves are the sheet's.
 */
import { targetParts } from './words.js';

/** The windows that have it: the sheet's own rule, word for word (a test holds the two together). */
export const FRAME = '(orientation: landscape) and (min-height: 421px), (orientation: landscape) and (pointer: fine)';
let asked = null;
export const framed = () => Boolean((asked ??= globalThis.matchMedia?.(FRAME))?.matches);

/**
 * The lifts he stands straight up in beside their own name: it is short enough to leave his head free, so all the height there is can be his.
 * Bent over a bench or lying on it he fills the width long before the height, and beside a longer name his head would be behind it.
 */
const BESIDE = new Set(['curl', 'bodyweight-squat']);
/** Has he all the height? It goes by the lift alone, so the rest before a set and the set give him the same box. */
export const upright = () => Boolean(globalThis.matchMedia?.('(orientation: portrait) and (max-width: 599.98px)').matches);
export const standsTall = (step                    ) => BESIDE.has(step?.ex);
/** The lifts that only his arms do, standing: nothing under this height in the room, metres, has to be seen, so he can stand near, as on the film Eric picked (Dec 26). */
const ARMS = new Set(['curl', 'hammer-curl', 'ez-curl', 'ez-reverse-curl']);
export const cutAt = (ex) => (ARMS.has(ex) ? 0.55 : 0);
/** The name's length, for the sheet to size it by: one line, never cut off. */
export const lettersIn = (name) => String(name.replace(/ \(.*\)$/, '').length);

/**
 * What stands under the lift's name: what is in the hands, then how many. The number for the whole set is here and on the bar, so the big one counts and nothing else.
 * @returns "8 lb each hand", "13 reps"
 */
export function underName(step       )           {
  const { reps, load } = targetParts(step);
  const held = load.word === 'bodyweight' ? 'no weight' : load.word ?? `${load.n}${load.u}${load.sub}`;
  return [held, `${reps.n}${reps.u}${reps.sub}`];
}

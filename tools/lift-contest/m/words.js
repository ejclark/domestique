/** Small words and facts the screen and the coach share, so both say the same. */
export const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
/** "squats", "bench presses" */
export const many = (name) => `${name.toLowerCase()}${/s$/.test(name) ? 'es' : 's'}`;
export const pounds = (s) => (s.weight ? `${s.weight} lb` : 'no weight');
/** What the next set is, against the one before: 'again' | 'weight' | 'lift'. */
export const kindOf = (v) => (!v.sameLift ? 'lift' : v.needsReady ? 'weight' : 'again');
/** Is the set ahead the last of several at this lift? */
export const lastOf = (v) => v.ahead.of > 1 && v.ahead.set === v.ahead.of;
export const setOf = (s) => (s.of > 1 ? `Set ${s.set} of ${s.of}` : s.kind === 'warmup' ? 'Warm-up' : 'One set');

const at = (v, ms) => new Date(v.clock - v.elapsed * 1000 + ms);
/** A moment of the workout as a time of day: "6:12", or "6:12 PM". */
export const timeOf = (v, ms) => { const d = at(v, ms); return `${((d.getUTCHours() + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };
export const timePm = (v, ms) => `${timeOf(v, ms)} ${at(v, ms).getUTCHours() < 12 ? 'AM' : 'PM'}`;
/** When it would end with shorter rests: asked of the workout itself, then put back. */
const ifShorter = (w) => { const was = w.quick; w.quick = true; const ms = w.finishMs(); w.quick = was; return ms; };

const GRACE = 30000; // ms an offered time allows for choosing and getting to the bench, so the promise still holds then
/**
 * The late choice: minutes behind, and when it ends with shorter rests or without. Worked out once, when the choice comes up,
 * and read by the voice, the buttons and the time promised after; worked out again only once waiting has made it untrue.
 */
export function offer(w) {
  if (!w.offer || w.finishMs() > w.offer.keep) w.offer = { min: Math.round(w.behindSec() / 60), shorter: ifShorter(w) + GRACE, keep: w.finishMs() + GRACE };
  return w.offer;
}
/** "Done by": the time the lifter was promised when they chose, until it can no longer be kept. */
export const doneBy = (w) => Math.max(w.finishMs(), w.offer?.[w.settled] ?? 0);

/** Did the set before stop at each still, with the same one coming up again? Then the next goes quicker, and that is worth saying. */
export const quicker = (v, w) => kindOf(v) === 'again' && w.slow(v.step);
export const QUICKER = 'Same again, a little quicker.';

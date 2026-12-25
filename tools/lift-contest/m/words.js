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
export const ifShorter = (w) => { const was = w.quick; w.quick = true; const ms = w.finishMs(); w.quick = was; return ms; };

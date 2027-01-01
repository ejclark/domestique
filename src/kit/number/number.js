/**
 * Set a number: the browser's own number box, which steps by the arrow keys, and never keeps a number that can't be (ADR 0149).
 * Use it for a number somebody knows and types now and then, in settings. A number that is turned up and down while he looks at it gets a minus and a plus that run while held: src/kit/hold/repeat.js.
 * A number that is one of a few, as the weights somebody owns, is a list of just those: src/kit/pick.
 * Outside its limits nothing changes: the number that stood in the box comes back and the line beside it says from where to where. Between two steps it goes to the nearest. Left empty only where that means something (empty: 'ok').
 * The page calls keepNumbers() once, before its own code listens: what hears a change then only ever reads a number that can be.
 * On the page: data-part="atom.number".
 */
import { boxed, marks, node, text } from '../write.js';
import { sayWrong } from '../type/field.js';

const PART = 'atom.number';

/** @param {any[]|null} words @param {object} is */
function drawn(words, { min, max, step = 1, empty, says, named, by, row, value, ...is }) {
  if (![min, max].every(Number.isFinite) || !(max > min)) throw new Error(`${PART}: say its limits, min and max; this has ${min} and ${max}`);
  return boxed(PART, words, ['input', [['type', 'number'], ...marks(PART, is), ['min', min], ['max', max], ...(step === 1 ? [] : [['step', step]]), ...(empty === 'ok' ? [] : [['required', true]]),
    ...(says ? [['aria-describedby', says]] : []), ...(value != null ? [['value', value]] : [])]], { named, by, row });
}

/**
 * @param {any[]|null} words what stands before the box and after it (its unit, so that it is said), in its label. null: the box alone, and then named
 * @param {{min: number, max: number, step?: number|'any', empty?: 'ok', says?: string, named?: string, by?: string, row?: object, value?: string|number} & Record<string, any>} is
 * @returns {string}
 */
export const number = (words, is) => text(drawn(words, is));

/** The same as an element. @param {Parameters<typeof number>[0]} words @param {Parameters<typeof number>[1]} is @param {Document} [doc] @returns {any} */
export const numberNode = (words, is, doc = document) => node(drawn(words, is), doc);

/**
 * The number that can be for what was typed, or why there is none.
 * @param {string} typed @param {{min: number, max: number, step?: number|'any', empty?: boolean, had?: string}} o @returns {{value?: string, no?: string}}
 */
export function possible(typed, { min, max, step = 1, empty = false, had = '' }) {
  const raw = String(typed).trim(), n = Number(raw), still = had === '' ? '' : ` Back to ${had}.`;
  if (!raw && empty) return { value: '' };
  if (!raw || !Number.isFinite(n) || n < min || n > max) return { no: `From ${min} to ${max}.${still}` };
  if (step === 'any') return { value: raw };
  const at = Math.round((n - min) / step + 1e-9), near = Number((min + at * step).toFixed(4));
  return { value: near === n ? raw : String(near > max ? Number((near - step).toFixed(4)) : near) };
}

/** Hold every number box on the page to what can be, also those that are drawn later. @param {Document} [doc] */
export function keepNumbers(doc = document) {
  const had = new WeakMap(), ours = (e) => (e.target?.dataset?.part === PART ? e.target : null);
  doc.addEventListener('focusin', (e) => { const box = ours(e); if (box) had.set(box, box.value); });
  doc.addEventListener('change', (e) => {
    const box = ours(e);
    if (!box) return;
    const was = had.get(box) ?? box.defaultValue, bad = Boolean(box.validity?.badInput); // letters: the browser gives an empty box for them
    const r = possible(bad ? 'x' : box.value, { min: Number(box.min), max: Number(box.max), step: box.step === 'any' ? 'any' : Number(box.step || 1), empty: !box.required, had: was });
    sayWrong(box, r.no ?? null);
    if (r.no) { box.value = was; e.stopImmediatePropagation(); return; } // nothing changed, so nobody hears of a change
    if (box.value !== r.value) box.value = r.value;
    setTimeout(() => had.set(box, box.value), 0); // the page may draw it anew
  }, true);
}

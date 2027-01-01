/**
 * Type: words of their own. The browser's own box, with a name that stays and a place for what is wrong with it (ADR 0149).
 * Use it for a name, a key, a longer answer, a day or a time. Not for a number (src/kit/number), on or off (src/kit/switch), or one of a few (src/kit/pick): a list is quicker and can't be mistyped.
 * Nothing asks for typing mid-workout: a screen of a ride or a set that is going on takes a press or a word said.
 * Ways in: the phone's own keyboard, paste, its own voice typing, its own wheels for a day and a time.
 * On the page: data-part="atom.field"; a box that only holds words to copy is atom.copybox.
 */
import { boxed, marks, node, text } from '../write.js';

const KINDS = ['text', 'password', 'date', 'time'];
const PART = 'atom.field';

/** @param {any[]|null} words @param {object} is */
function drawn(words, { kind = 'text', says, named, by, row, value, ...is }) {
  if (kind !== 'long' && !KINDS.includes(kind)) throw new Error(`${PART}: a field is long or one of ${KINDS.join(', ')}; "${kind}" is another part`);
  const has = [...marks(PART, is), ...(says ? [['aria-describedby', says]] : [])];
  const box = kind === 'long' ? ['textarea', has, value ?? ''] : ['input', [['type', kind], ...has, ...(value != null ? [['value', value]] : [])]];
  return boxed(PART, words, box, { named, by, row });
}

/**
 * @param {any[]|null} words what stands before the box and after it, in its label. null: the box alone, and then named or by
 * @param {{kind?: 'text'|'password'|'date'|'time'|'long', says?: string, named?: string, by?: string, row?: object, value?: string} & Record<string, any>} [is]
 *   says: the id of the line that tells what is wrong; named, by: its name, where no words stand in its label; row: the label's own attributes; the rest are the box's
 * @returns {string}
 */
export const field = (words, is = {}) => text(drawn(words, is));
/** The same as an element. @param {any[]|null} words @param {Parameters<typeof field>[1]} [is] @param {Document} [doc] @returns {any} */
export const fieldNode = (words, is = {}, doc = document) => node(drawn(words, is), doc);

const copied = ({ named, value, ...is }) => boxed('atom.copybox', null, ['textarea', [['readonly', true], ...marks('atom.copybox', is)], value ?? ''], { named });
/** Words to take out by hand, where the phone won't copy them by itself. Nobody types in it. @param {{named: string, value?: string} & Record<string, any>} is @returns {string} */
export const copyBox = (is) => text(copied(is));
/** @param {Parameters<typeof copyBox>[0]} is @param {Document} [doc] @returns {any} */
export const copyBoxNode = (is, doc = document) => node(copied(is), doc);

let lines = 0;
/**
 * Say beside a box what is wrong with it, in words; null takes it back. The box says it too, for who can't see it.
 * A box with a line of its own (says) has the words written there, and the page clears them; any other gets one under its label for as long as it lasts.
 * @param {any} box @param {string|null} words
 */
export function sayWrong(box, words) {
  const doc = box.ownerDocument, id = box.getAttribute('aria-describedby'), own = id && !id.startsWith('wrong-') ? doc.getElementById(id) : null;
  if (!words) {
    box.removeAttribute('aria-invalid');
    if (id?.startsWith('wrong-')) { doc.getElementById(id)?.remove(); box.removeAttribute('aria-describedby'); }
    return;
  }
  box.setAttribute('aria-invalid', 'true');
  if (own) { own.textContent = words; return; }
  const at = id?.startsWith('wrong-') ? id : `wrong-${box.id || (lines += 1)}`; // a box with no id of its own gets a line of its own too
  let line = doc.getElementById(at);
  if (!line) {
    line = doc.createElement('small');
    line.id = at;
    line.className = 'kit-wrong';
    line.setAttribute('role', 'alert');
    (box.closest('label') ?? box).after(line);
    box.setAttribute('aria-describedby', at);
  }
  line.textContent = words;
}

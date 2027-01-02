/**
 * Type: words of their own. The browser's own box, with a name that stays and a place for what is wrong with it (ADR 0149).
 * Use it for a name, a key, a longer answer, a day or a time. Not for a number (src/kit/number), on or off (src/kit/switch), or one of a few (src/kit/pick): a list is quicker and can't be mistyped.
 * Nothing asks for typing mid-workout: a screen of a ride or a set that is going on takes a press or a word said.
 * Ways in: the phone's own keyboard, paste, its own voice typing, its own wheels for a day and a time.
 * On the page: data-part="atom.field"; a box that only holds words to copy is atom.copybox.
 */
import { say, saidNode } from '../say/said.ts';
import { boxed, marks, node, text } from '../write.ts';

const KINDS = ['text', 'password', 'date', 'time'];
const PART = 'atom.field';

function drawn(words: any[]|null, { kind = 'text', says, named, by, row, value, ...is }: Loose) {
  if (kind !== 'long' && !KINDS.includes(kind)) throw new Error(`${PART}: a field is long or one of ${KINDS.join(', ')}; "${kind}" is another part`);
  const has = [...marks(PART, is), ...(says ? [['aria-describedby', says]] : [])];
  const box = kind === 'long' ? ['textarea', has, value ?? ''] : ['input', [['type', kind], ...has, ...(value != null ? [['value', value]] : [])]];
  return boxed(PART, words, box, { named, by, row });
}

/**
 * @param words what stands before the box and after it, in its label. null: the box alone, and then named or by
 * @param is
 *   says: the id of the line that tells what is wrong; named, by: its name, where no words stand in its label; row: the label's own attributes; the rest are the box's
 * */
export const field = (words: any[]|null, is: {kind?: 'text'|'password'|'date'|'time'|'long', says?: string, named?: string, by?: string, row?: Loose, value?: string} & Record<string, any> = {}): string => text(drawn(words, is));
/** The same as an element. */
export const fieldNode = (words: any[]|null, is: Parameters<typeof field>[1] = {}, doc: Document = document): any => node(drawn(words, is), doc);

const copied = ({ named, value, ...is }: {named: string, value?: string} & Record<string, any>) => boxed('atom.copybox', null, ['textarea', [['readonly', true], ...marks('atom.copybox', is)], value ?? ''], { named });
/** Words to take out by hand, where the phone won't copy them by itself. Nobody types in it. */
export const copyBox = (is: {named: string, value?: string} & Record<string, any>): string => text(copied(is));
export const copyBoxNode = (is: Parameters<typeof copyBox>[0], doc: Document = document): any => node(copied(is), doc);

let lines = 0;
/**
 * Say beside a box what is wrong with it, in words; null takes it back. The box says it too, for who can't see it.
 * A box with a line of its own (says) has the words written there, and the page clears them; any other gets one under its label for as long as it lasts.
 * */
export function sayWrong(box: any, words: string|null) {
  const doc = box.ownerDocument, id = box.getAttribute('aria-describedby'), own = id && !id.startsWith('wrong-') ? doc.getElementById(id) : null;
  if (!words) {
    box.removeAttribute('aria-invalid');
    if (id?.startsWith('wrong-')) { doc.getElementById(id)?.remove(); box.removeAttribute('aria-describedby'); }
    return;
  }
  box.setAttribute('aria-invalid', 'true');
  if (own) return say(own, words, { again: true });
  const at = id?.startsWith('wrong-') ? id : `wrong-${box.id || (lines += 1)}`; // a box with no id of its own gets a line of its own too
  let line = doc.getElementById(at);
  if (!line) {
    line = saidNode('', { tag: 'small', id: at, class: 'kit-wrong' }, doc);
    (box.closest('label') ?? box).after(line);
    box.setAttribute('aria-describedby', at);
  }
  say(line, words, { again: true });
}

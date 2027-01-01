/**
 * Pick: one of a few, or some of them (ADR 0149). The browser's own radio or checkbox, laid unseen over what is drawn, so the whole face is the thing that is pressed (theme.css, .opt).
 * options(): a few that stand side by side, drawn as the screen likes; a word, a number, a card with a picture. chooseNode(): a list that opens, for more than five or where there is no room.
 * Not for a press that does something else than pick (src/kit/press), on or off by itself (src/kit/switch), or where somebody is: a page or a step that is showing carries aria-current.
 * What is picked is one thing, the browser's own `checked`: a style asks for :has(:checked), a script for .checked. Nothing else may say it.
 * Ways in: a press; arrows move and pick, Tab goes past the group; Space; with enterPicks(), Enter too. Each pick is a click on the input, also by arrow.
 * On the page: data-part="atom.pick" on each input; its group has a name (group()).
 */
import { boxed, marks, node, text } from '../write.js';

const PART = 'atom.pick';
const no = (why) => { throw new Error(`${PART}: ${why}`); };

/** @param {{name: string, many?: boolean, now?: any, kind?: string}} o @param {object[]} all @returns {any[][]} */
function drawn({ name, many = false, now = null, look = '' }, all) {
  if (!name) no('say which group this is (name): with one name, one is picked');
  if (many !== Array.isArray(now ?? (many ? [] : null))) no(many ? 'some of a few: now is a list' : 'one of a few: now is one value');
  if (!many && all.filter((o) => String(o.value) === String(now)).length > 1) no(`two of them are ${now}`);
  return all.map(({ value, words, class: face, named, ...is }) => {
    const on = many ? now.map(String).includes(String(value)) : now !== null && String(now) === String(value);
    const box = ['input', [['type', many ? 'checkbox' : 'radio'], ['name', name], ['value', value], ...marks(PART, is), ...(on ? [['checked', true]] : [])]];
    return boxed(PART, ['', ...[words].flat()], box, { named, row: { class: ['opt', look, face].filter(Boolean).join(' ') } });
  });
}

/**
 * @param {{name: string, many?: boolean, now?: string|number|boolean|null|any[], look?: string}} group name: one for each group on the page; now: what is picked, a list with many; look: a class for each
 * @param {({value: string|number|boolean, words: any, class?: string, named?: string} & Record<string, any>)[]} all words: what it shows; named: its name, where that is more than its words; the rest are the input's attributes
 * @returns {string}
 */
export const options = (group, all) => drawn(group, all).map(text).join('');
/** The same as elements. @param {Parameters<typeof options>[0]} group @param {Parameters<typeof options>[1]} all @param {Document} [doc] @returns {any[]} */
export const optionNodes = (group, all, doc = document) => drawn(group, all).map((d) => node(d, doc));

/** What the box round them carries: what is asked, for who doesn't see it. @param {{named?: string, by?: string, many?: boolean}} o @returns {string} */
export const group = ({ named, by, many = false }) => (named || by ? `role="${many ? 'group' : 'radiogroup'}" ${by ? `aria-labelledby="${by}"` : `aria-label="${String(named).replaceAll('"', '&quot;')}"`}` : no('a group says what is asked: named, or by'));

/** @param {any[]|null} words @param {{value: any, words: string}[]} all @param {object} is */
function list(words, all, { now = null, named, by, row, ...is }) {
  if (now !== null && !all.some((o) => String(o.value) === String(now))) no(`${now} isn't on its list`);
  return boxed(PART, words, ['select', marks(PART, is), ...all.map((o) => ['option', [['value', o.value], ...(now !== null && String(o.value) === String(now) ? [['selected', true]] : [])], o.words])], { named, by, row });
}
/**
 * A list that opens, the browser's own, as an element.
 * @param {any[]|null} words before and after it, in its label; null: the list alone, and then named @param {{value: any, words: string}[]} all @param {{now?: any, named?: string, by?: string, row?: object} & Record<string, any>} [is] @param {Document} [doc]
 * @returns {any}
 */
export const chooseNode = (words, all, is = {}, doc = document) => node(list(words, all, is), doc);

/** Enter picks too, as on the buttons these were; without it a form would be sent. @param {EventTarget} root */
export const enterPicks = (root) => root.addEventListener('keydown', (/** @type {any} */ e) => {
  if (e.key !== 'Enter' || !e.target?.matches?.(`input[data-part="${PART}"]`)) return;
  e.preventDefault();
  if (!e.repeat) e.target.click();
});

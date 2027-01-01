/**
 * Switch: on or off, and it works at once. And its plain sister, the tick: a list that is gone through or saved later (ADR 0149).
 * Use onOff() for a setting; tick() where nothing happens until a button is pressed, or a thing on a list is done. Several of a few that look like buttons: src/kit/pick (many).
 * Its words name the thing and never change with its state: "Buzz on a step change", not "Buzz is on". The state is the switch's own.
 * Ways in: a press anywhere on its row, Space, a screen reader. The browser's own checkbox brings them.
 * On the page: data-part="atom.switch" or "atom.tick".
 */
import { boxed, marks, node, text } from '../write.js';

/** @param {string} part @param {any[]} words @param {object} is */
function drawn(part, words, { on = false, row, named, by, ...is }) {
  if (typeof on !== 'boolean') throw new Error(`${part}: on is true or false; this said ${on}`);
  return boxed(part, words, ['input', [['type', 'checkbox'], ...(part === 'atom.switch' ? [['role', 'switch']] : []), ...marks(part, is), ...(on ? [['checked', true]] : [])]], { row, named, by });
}
/** @param {any[]} words what stands before it and after it, in its label @param {{on?: boolean, row?: object} & Record<string, any>} [is] on: how it stands; row: the label's own attributes @returns {string} */
export const onOff = (words, is = {}) => text(drawn('atom.switch', words, is));
/** @param {Parameters<typeof onOff>[0]} words @param {Parameters<typeof onOff>[1]} [is] @returns {string} */
export const tick = (words, is = {}) => text(drawn('atom.tick', words, is));
/** @param {Parameters<typeof onOff>[0]} words @param {Parameters<typeof onOff>[1]} [is] @param {Document} [doc] @returns {any} */
export const tickNode = (words, is = {}, doc = document) => node(drawn('atom.tick', words, is), doc);

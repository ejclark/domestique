/**
 * The library's plain button: words, and one thing that happens when they are pressed. Written as text, for every screen that writes itself as text.
 * It wears whatever class its screen gives it and adds no look of its own; what it adds is its name, data-part, so a look at the running page knows it (ADR 0135).
 * Not for a button that stays pressed, picks one of several, or holds a picture, a row or a card: those are other parts.
 */

/**
 * @param {string} words what it says, as HTML: whoever calls it has made it safe already (esc), as beside any other text
 * @param {Record<string, string|number|boolean|null|undefined>} [at] its attributes, in the order they are written, values as HTML too. true writes the name alone (disabled), false and nothing leave it out;
 *   for aria-… and data-… true and false are words, and are written. No type is assumed: without one it sends the form it stands in, as in HTML.
 * @returns {string}
 */
export function action(words, at = {}) {
  const one = ([k, v]) => (v == null ? '' : /^(aria|data)-/.test(k) || typeof v !== 'boolean' ? ` ${k}="${v}"` : v ? ` ${k}` : '');
  return `<button${Object.entries(at).map(one).join('')} data-part="atom.action">${words}</button>`;
}

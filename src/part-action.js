/**
 * The library's plain button: words, and one thing that happens when they are pressed. Written as text, for every screen that writes itself as text.
 * It is handed values, and writes what follows from them: what the press does (`does`), whether what it opens stands open (`open`), and what its name says beyond its words (`about`).
 * None of that is written by hand beside it, so a button can't say one thing and be another. It wears whatever class its screen gives it and adds no look of its own.
 * All it needs is one flat set of values, so an element of its own could hold the same ones. Named on the page by data-part (ADR 0135).
 * Not for a button that stays pressed, picks one of several, or holds a picture, a row or a card: those are other parts.
 */

/** What a press can do. The first that fits; there is no default, so that nobody forgets the one that can't be taken back. */
export const DOES = {
  delete: 'something they made or saved is gone for good',
  discard: 'something of theirs is put away; a button brings it back',
  undo: 'takes back the last step, or brings back what was put away',
  send: 'takes something out of the app: copy, share, a file',
  save: 'keeps or uses what they gave',
  open: 'shows or hides something, or goes to another step or screen, or shuts this one',
  run: 'anything else it sets going',
};

/** Follows from the values, or belongs to another part: refused when written by hand. */
const OURS = /^(aria-(label|labelledby|pressed|expanded|checked|selected|current|haspopup)|role|data-(does|part))$/;
const LOOKS_ON = /(^|\s)(is-)?(on|pressed|active|selected)(\s|$)/;
const no = (why) => { throw new Error(`atom.action: ${why}`); };
/** A quote in a value would end it, and what comes after would count as an attribute. */
const put = (k, v) => ` ${k}="${String(v).replaceAll('"', '&quot;')}"`;

/**
 * @param {string} words what it says, as HTML: whoever calls it has made it safe already (esc), as beside any other text. Words only: a picture needs another part
 * @param {{does: keyof DOES, open?: boolean, about?: string} & Record<string, string|number|boolean|null|undefined>} is
 *   does: what the press does, one of DOES; open: for one that shows and hides something on this page, whether it is showing; about: goes behind its words in the name a screen reader says ("Remove" and " the red one");
 *   the rest are its attributes, in the order they are written, values as HTML too. true writes the name alone (disabled), false and nothing leave it out; for data-… true and false are words, and are written.
 *   No type is assumed: without one it sends the form it stands in, as in HTML.
 * @returns {string}
 */
export function action(words, { does, ...is }) {
  if (!Object.hasOwn(DOES, does ?? '')) no(`say what the press does (does), one of ${Object.keys(DOES).join(', ')}; this said ${does}`);
  if (!String(words).trim() || String(words).includes('<')) no(`words, and nothing but words; this holds "${String(words).slice(0, 40)}"`);
  const one = ([k, v]) => {
    if (k === 'open') return typeof v === 'boolean' ? put('aria-expanded', v) : no('open is true or false');
    if (k === 'about') return put('aria-label', words + v);
    if (!/^[a-z][a-z-]*$/.test(k) || OURS.test(k)) no(`${k} isn't written by hand: it comes from does, open and about, or this is another part`);
    if (k === 'class' && LOOKS_ON.test(v)) no(`"${v}" looks pressed, and this button doesn't stay pressed`);
    return v == null ? '' : k.startsWith('data-') || k.startsWith('aria-') || typeof v !== 'boolean' ? put(k, v) : v ? ` ${k}` : '';
  };
  return `<button${Object.entries(is).map(one).join('')} data-part="atom.action" data-does="${does}">${words}</button>`;
}

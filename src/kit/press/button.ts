/**
 * Press: one press, one thing (ADR 0145). The plain button: words, and what happens when they are pressed.
 * Use it for every button that holds only words and doesn't stay pressed. Not for one that is held (src/kit/hold), stays on, picks one of several, or holds a picture, a row or a card.
 * Ways in: a finger, a mouse, Enter, Space, a screen reader. The browser's own button brings them all, and sliding off takes the press back.
 * It is handed values and writes what follows from them: what the press does (`does`), whether what it opens stands open (`open`), and what its name says beyond its words (`about`, `named`).
 * None of that is written by hand beside it, so a button can't say one thing and be another. It wears the class that its screen gives it and adds no look of its own.
 * Two ways to write it, from the same values: `action()` as text, `actionNode()` as an element. A page's own HTML holds the text that `action()` writes, and test/lessons/kit/press.ts holds it to that.
 * On the page: data-part="atom.action", data-does. tools/e2e/presses.mts presses them and compares.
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
export type Does = keyof typeof DOES;

/** Follows from the values, or belongs to another part: refused when written by hand. */
const OURS = /^(aria-(label|labelledby|pressed|expanded|checked|selected|current|haspopup)|role|data-(does|part))$/;
const LOOKS_ON = /(^|\s)(is-)?(on|pressed|active|selected)(\s|$)/;
const no = (why) => { throw new Error(`atom.action: ${why}`); };
/** A quote in a value would end it, and what comes after would count as an attribute. */
const put = (k, v) => ` ${k}="${String(v).replaceAll('"', '&quot;')}"`;

/** A name holds the words on its button, whatever stands round them: who says what he reads has to be heard (WCAG 2.5.3). */
const said = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Its attributes in order, from the values. true is a name alone. */
function marks(words, { does, ...is }) {
  if (!Object.hasOwn(DOES, does ?? '')) no(`say what the press does (does), one of ${Object.keys(DOES).join(', ')}; this said ${does}`);
  if (!String(words).trim() || String(words).includes('<')) no(`words, and nothing but words; this holds "${String(words).slice(0, 40)}"`);
  const out = [];
  for (const [k, v] of Object.entries(is)) {
    if (k === 'open') typeof v === 'boolean' ? out.push(['aria-expanded', v]) : no('open is true or false');
    else if ((k === 'about' || k === 'named') && v == null) continue;
    else if (k === 'about') out.push(['aria-label', words + v]);
    else if (k === 'named') ` ${said(v)} `.includes(` ${said(words)} `.replace(/^ +$/, ' ')) ? out.push(['aria-label', v]) : no(`the name "${v}" leaves out its words, "${words}"`);
    else {
      if (!/^[a-z][a-z-]*$/.test(k) || OURS.test(k)) no(`${k} isn't written by hand: it comes from does, open, about and named, or this is another part`);
      if (k === 'class' && LOOKS_ON.test(v)) no(`"${v}" looks pressed, and this button doesn't stay pressed`);
      if (v != null && (k.startsWith('data-') || k.startsWith('aria-') || v !== false)) out.push([k, v === true && !/^(data|aria)-/.test(k) ? true : v]);
    }
  }
  return [...out, ['data-part', 'atom.action'], ['data-does', does]];
}

/** What the button writes from its values. Written by hand beside them, each could say something else. */
type Ours = 'role' | 'data-does' | 'data-part' | `aria-${'label' | 'labelledby' | 'pressed' | 'expanded' | 'checked' | 'selected' | 'current' | 'haspopup'}`;
export type Press = { does: Does, open?: boolean, about?: string, named?: string } & { [K in Ours]?: never } & { [attribute: string]: string | number | boolean | null | undefined };

/**
 * @param words what it says, as HTML: whoever calls it has made it safe already (esc), as beside any other text. Words only: a picture needs another part
 * @param is
 *   does: what the press does, one of DOES; open: for one that shows and hides something on this page, whether it is showing; about: goes behind its words in the name a screen reader says ("Remove" and " the red one");
 *   named: the whole name instead, where the words stand in the middle of it; the rest are its attributes, in the order they are written, values as HTML too. true writes the name alone (disabled), false and nothing leave it out;
 *   for data-… true and false are words, and are written. No type is assumed: without one it sends the form it stands in, as in HTML.
 * */
export const action = (words: string, is: Press): string => `<button${marks(words, is).map(([k, v]) => (v === true && !/^(data|aria)-/.test(k) ? ` ${k}` : put(k, v))).join('')}>${words}</button>`;

/**
 * The same button as an element, for a screen that builds with elements. Words and values are plain text here, not HTML.
 * */
export function actionNode(words: string, is: Press, onPress: ((e: Event) => void)|null = null, doc: Document = document): HTMLButtonElement {
  const b = doc.createElement('button');
  for (const [k, v] of marks(words, is)) b.setAttribute(k, v === true && !/^(data|aria)-/.test(k) ? '' : String(v));
  b.textContent = words;
  if (onPress) b.addEventListener('click', onPress);
  return b;
}

/**
 * Say something, in its place (ADR 0152): the line that answers what somebody just did. "Copied." "Saved." "Couldn't copy here."
 * Use it for words that come or change beside a button, a box or a list, and stay there. Not for a note that comes by itself, over a screen (src/kit/say/notes.ts); not for a reading that moves (power, a clock, how far along);
 * and not for what the coach says, which has its strip.
 * It is seen and heard from one value. The line on the page is plain words; one unseen line of ours, the same for the whole page, hands them to a screen reader, once. So it makes no difference whether the line was hidden,
 * empty or drawn anew with its screen, each of which a live region of its own (role=status, aria-live) passes over in silence.
 * Three moments: `say()` changes the words of a line that stands; `saidLine()` or `saidNode()` writes one with its screen, and `drawn()` then hands over what is new on it.
 * On the page: data-said; the unseen one is data-hear. tools/e2e/says.mts makes each of them come up, and compares.
 */

/** Long enough for a screen reader to have met the unseen line before its first words, and for the words to be gone when somebody reads the page by hand, ms (as React Aria's announcer, patterns only). */
export const MEETS_MS = 100, GONE_MS = 7000;
const UNSEEN = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
const no = (why) => { throw new Error(`atom.said: ${why}`); };
/** Follows from the part, or is another one. */
const OURS = /^(role|aria-.*|data-said|hidden)$/;

function marks({ tag = 'p', ...is }: Parameters<typeof saidLine>[1]): [string, [string, string][]] {
  if (!/^(p|span|small|div|b)$/.test(tag)) no(`a line is a p, span, small, div or b, not ${tag}`);
  const out: [string, string][] = [];
  for (const [k, v] of Object.entries(is)) {
    if (!/^[a-z][a-z-]*$/.test(k) || OURS.test(k)) no(`${k} isn't written by hand: it is heard by itself, and with no words it isn't there`);
    if (v != null && v !== false) out.push([k, String(v)]);
  }
  return [tag, [...out, ['data-said', '']]];
}

/**
 * A line as text. Words as HTML: whoever calls it has made them safe. None yet: an empty one, which shows nothing.
 * @param is its attributes, in the order they are written */
export function saidLine(words: string, is: {tag?: 'p'|'span'|'small'|'div'|'b'} & Record<string, string|number|boolean|null|undefined> = {}): string {
  const [tag, all] = marks(is);
  return `<${tag}${all.map(([k, v]) => (k === 'data-said' ? ' data-said' : ` ${k}="${String(v).replaceAll('"', '&quot;')}"`)).join('')}>${words ?? ''}</${tag}>`;
}

/** The same line as an element; its words are plain text. */
export function saidNode(words: string, is: Parameters<typeof saidLine>[1] = {}, doc: Document = document): HTMLElement {
  const [tag, all] = marks(is), n = doc.createElement(tag);
  for (const [k, v] of all) n.setAttribute(k, String(v));
  n.textContent = words ?? '';
  return n;
}

const shows = (n) => Boolean(n?.checkVisibility?.({ visibilityProperty: true }));

/**
 * New words on a line that stands, or none. Heard once, when the line is to be seen. The same words again change nothing, unless somebody asked again.
 * @param words plain text @param o urgent: it can't wait for the end of a sentence (something of theirs is about to be lost); again: they pressed for it once more
 */
export function say(node: HTMLElement|null, words: string, { urgent = false, again = false }: {urgent?: boolean, again?: boolean} = {}) {
  if (!node) return;
  const same = node.textContent === words;
  if (!same) node.textContent = words;
  if (words && (!same || again) && shows(node)) hear(words, { urgent, doc: node.ownerDocument });
}

const before = new WeakMap(); // by screen: what its lines said when it was last drawn
/** After a screen is drawn anew: hands over what its lines say that they didn't before. */
export function drawn(root: HTMLElement) {
  const was = before.get(root), now = new Map();
  for (const n of root.querySelectorAll?.('[data-said]') ?? []) {
    const key = n.id || n.className, words = n.textContent.trim();
    if (!words || !shows(n)) continue;
    now.set(key, words);
    if (was?.get(key) !== words) hear(words, { urgent: n.dataset.urgent === 'true', doc: n.ownerDocument });
  }
  before.set(root, now);
}

/** Hands words to a screen reader, once, whatever is drawn. The one live region of a page; over a box that holds the page back, one in the box, for the rest can't be heard from there. */
export function hear(words, { urgent = false, doc = document, later = setTimeout }: { urgent?: boolean; doc?: any; later?: any } = {}) {
  const on = [...doc.querySelectorAll('dialog[open]')].at(-1) ?? doc.body, kind = urgent ? 'assertive' : 'polite';
  let line = [...on.children].find((n) => n.dataset?.hear !== undefined && n.ariaLive === kind);
  const met = Boolean(line);
  if (!met) {
    line = doc.createElement('div');
    for (const [k, v] of [['data-hear', ''], ['role', 'log'], ['aria-live', kind], ['aria-relevant', 'additions'], ['style', UNSEEN]]) line.setAttribute(k, v);
    on.append(line);
  }
  later(() => {
    const p = doc.createElement('p');
    p.textContent = words;
    line.append(p);
    later(() => p.remove(), GONE_MS);
  }, met ? 0 : MEETS_MS);
}

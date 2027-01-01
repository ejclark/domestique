/**
 * Open and close: a press shows something, another puts it away (ADR 0146). Take the first that fits:
 * 1. A fold in the page's own flow: the browser's `<details><summary>`. It has every way in and says whether it is open, so there is no code here for it.
 * 2. Over the page, and nothing behind it may be pressed meanwhile: `box()` on a `<dialog>`. The browser brings the place in and back, Escape and the phone's Back; the way out beside it, the reason it went and a lost opener are ours.
 * 3. A button shows something that stands among the rest, where the rest stays in use: `panel()`.
 * `redraw()` is for a screen that is drawn anew by itself: each fold stays as it was left, and the place stays on the same control.
 * Not for going to another screen (an address of its own, src/start-pages.js), nor for something that comes up by itself (say something).
 * Ways in: a finger, a mouse, Enter, Space, a screen reader; out: the same, Escape, and for a box the phone's Back. No voice: outside Lifting no order opens one of these today.
 * How it looks is its page's: a sheet of its own, from the `open` of a box or what `show` does for a panel.
 */

/** Is the place on something that can still be seen? */
const lost = (doc) => { const at = doc.activeElement; return !at || at === doc.body || at.checkVisibility?.() === false; };

/**
 * A box over the page.
 * @param {HTMLDialogElement} dialog
 * @param {{track?: {open: () => void, close: (reason: string) => void}, beside?: boolean, back?: () => HTMLElement|null, onShut?: () => void}} [o]
 *   track: hears that it opened, and why it went (close-reasons.js); beside: a tap beside it shuts it, for one that loses nothing by it;
 *   back: where the place goes when what opened it is gone by then; onShut: whatever shut it, what has to stop with it
 */
export function box(dialog, { track, beside = false, back, onShut } = {}) {
  let why = null, down = false;
  const off = (e) => { const r = dialog.getBoundingClientRect(); return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
  const close = (reason) => { if (!dialog.open) return; why = reason; dialog.close(); };
  dialog.addEventListener('cancel', (e) => { if (e.target === dialog) why = 'escape'; }); // Escape and the phone's Back are one to the browser
  dialog.addEventListener('close', () => {
    track?.close(why ?? 'programmatic');
    onShut?.();
    const doc = dialog.ownerDocument;
    if (lost(doc) || dialog.contains(doc.activeElement)) back?.()?.focus({ preventScroll: true }); // while it slides out its own button still has it
  });
  if (beside) { // begun and ended beside it: a drag that started inside and slipped off shuts nothing
    dialog.addEventListener('pointerdown', (e) => { down = off(e); });
    dialog.addEventListener('click', (e) => { if (down && off(e)) close('backdrop'); });
  }
  return {
    open() { if (dialog.open) return; why = null; dialog.showModal(); track?.open(); },
    /** @param {string} reason a word of close-reasons.js */
    close,
    /** For a form that shuts its own dialog: says why, just before. @param {string} reason */
    because(reason) { why = reason; },
    get isOpen() { return dialog.open; },
  };
}

/** The panels that are open, the newest last: Escape takes that one. */
const up = [];

/**
 * Something that a button shows and hides. The button says which, from the same value that shows it.
 * @param {HTMLElement} opener the button
 * @param {HTMLElement} what it shows
 * @param {{show: (open: boolean) => void, words?: {open: [string, string], shut: [string, string]}, press?: boolean, doc?: Document}} o
 *   show: does it, in the page's own way; words: when the button's words change with it, [what it says, what its name adds];
 *   press: false when the button has more to do than this, and calls open() and close() itself
 */
export function panel(opener, what, { show, words, press = true, doc = globalThis.document }) {
  let open = false;
  const say = () => {
    opener.setAttribute('aria-expanded', String(open));
    if (!words) return;
    const [says, more] = words[open ? 'open' : 'shut'];
    opener.textContent = says;
    opener.setAttribute('aria-label', says + more);
  };
  const key = (e) => { if (e.key !== 'Escape' || e.defaultPrevented || up.at(-1) !== me || doc.querySelector('dialog[open]')) return; e.preventDefault(); set(false); };
  const set = (to) => {
    if (open === to) return;
    const held = !to && what.contains?.(doc?.activeElement);
    open = to;
    say();
    show(to);
    if (to) { up.push(me); doc?.addEventListener?.('keydown', key); } else { up.splice(up.indexOf(me), 1); doc?.removeEventListener?.('keydown', key); }
    if (held && lost(doc)) opener.focus({ preventScroll: true }); // it was in there, and there is gone
  };
  const me = { open: () => set(true), close: () => set(false), toggle: () => set(!open), get isOpen() { return open; } };
  if (what.id) opener.setAttribute('aria-controls', what.id);
  say();
  if (press) opener.addEventListener('click', me.toggle);
  return me;
}

/** The same thing in the old drawing and the new: by its id, or by what it is marked with and, for a fold, its words. */
const mark = (e) => e.id || e.localName + JSON.stringify({ ...e.dataset }) + ((e.localName === 'summary' ? e : e.querySelector(':scope > summary'))?.textContent ?? '');

/**
 * Draws a screen anew: a fold that stood open stays open, and the place stays on the same control.
 * @param {HTMLElement} root @param {string} html @param {{place?: boolean}} [o] place: false when it goes to another screen, which puts the place at its title
 */
export function redraw(root, html, { place = true } = {}) {
  if (!root.querySelectorAll) return void (root.innerHTML = html); // a picture of a screen drawn without a page (tools/ux-eval): nobody is on it
  const at = root.ownerDocument.activeElement, held = place && at !== root && root.contains(at) ? [at.localName, mark(at)] : null, open = [...root.querySelectorAll('details[open]')].map(mark);
  root.innerHTML = html;
  for (const d of open.length ? root.querySelectorAll('details') : []) if (open.includes(mark(d))) d.open = true;
  if (held) [...root.querySelectorAll(held[0])].find((e) => mark(e) === held[1])?.focus({ preventScroll: true });
}

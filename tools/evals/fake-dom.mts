/**
 * A small fake DOM for driving the page's open and close paths in node
 * (close reasons, tools/evals/closes.mts and test/close-reasons.test.ts).
 * Only what those paths touch: ids, hidden, dataset, listeners, clicks,
 * focus, and a modal <dialog> whose Escape sends 'cancel' then 'close' and
 * whose close() sends 'close' only when it was open, as browsers do.
 * Focus is the document's activeElement; nothing moves it on its own (a
 * real browser returns focus from a closed modal dialog; this fake doesn't,
 * so focus checks here are about our code only).
 */

/** A tap beside a box: it goes down and up on the dialog itself, outside its edges. */
export const tapBeside = (dialog) => { for (const type of ['pointerdown', 'click']) dialog.dispatchEvent({ type, clientX: 200, clientY: 40 }); };

/** What is sent to a fake element: a kind, and whatever that kind carries. */
type FakeEvent = Loose & { type: string };
export interface FakeEl {
  id: string; ownerDocument: FakeDoc; tagName: string; hidden: boolean; open: boolean; value: string; textContent: string; innerHTML: string; className: string;
  dataset: Record<string, string>; children: FakeEl[]; on: Record<string, ((e: FakeEvent) => void)[]>; elements: { open: { value: string }, trains: { checked: boolean } };
  addEventListener(type: string, fn: (e: FakeEvent) => void): void; removeEventListener(type: string, fn: (e: FakeEvent) => void): void; dispatchEvent(ev: string | FakeEvent): boolean;
  click(): void; focus(): void; setAttribute(k: string, v: string): void; removeAttribute(k: string): void; contains(x: FakeEl): boolean; getBoundingClientRect(): { left: number, right: number, top: number, bottom: number };
  querySelector(sel: string): FakeEl; querySelectorAll(sel: string): FakeEl[]; appendChild(c: FakeEl): void; prepend(c: FakeEl): void; reset(): void; select(): void;
  /** Only a dialog has these. */
  showModal?(): void; close?(): void; pressEscape?(): void;
}
/** What has the place, and what an id stands for, is whatever a test needs there. */
export interface FakeDoc {
  activeElement; readyState: string; documentElement: { dataset: Record<string, string> }; body?: FakeEl;
  addEventListener(): void; querySelector(sel: string): null; createElement(tag: string): FakeEl; getElementById(id: string); pressEscape(): void;
}

/** A fake element. */
export function fakeEl(doc: FakeDoc, id: string = '', tag: string = 'div'): FakeEl {
  const on: FakeEl['on'] = {};
  const kids: Record<string, FakeEl> = {};
  const el: FakeEl = {
    id,
    ownerDocument: doc,
    tagName: tag.toUpperCase(),
    hidden: false,
    open: false,
    value: '',
    textContent: '',
    innerHTML: '',
    className: '',
    dataset: {},
    children: [],
    on,
    addEventListener: (type, fn) => (on[type] ??= []).push(fn),
    removeEventListener: (type, fn) => (on[type] = (on[type] ?? []).filter((f) => f !== fn)),
    dispatchEvent(ev) {
      const e: FakeEvent = typeof ev === 'string' ? { type: ev } : ev;
      e.target ??= el;
      e.preventDefault ??= () => (e.defaultPrevented = true);
      for (const fn of on[e.type] ?? []) fn(e);
      return !e.defaultPrevented;
    },
    click() {
      el.dispatchEvent({ type: 'click' });
    },
    focus() {
      doc.activeElement = el;
    },
    setAttribute(k, v) {
      if (k === 'open') el.open = true;
      el[`attr:${k}`] = v;
    },
    removeAttribute(k) {
      if (k === 'open') el.open = false;
      delete el[`attr:${k}`];
    },
    contains: (x) => x === el || el.children.some((c) => c.contains?.(x)),
    getBoundingClientRect: () => ({ left: 0, right: 400, top: 300, bottom: 800 }),
    querySelector: (sel) => (kids[sel] ??= fakeEl(doc, sel)),
    querySelectorAll: () => [],
    appendChild: (c) => el.children.push(c),
    prepend: (c) => el.children.unshift(c),
    reset() {},
    select() {},
    elements: { open: { value: '' }, trains: { checked: false } },
  };
  if (tag === 'dialog') {
    el.showModal = () => {
      el.open = true;
    };
    el.close = () => {
      if (!el.open) return;
      el.open = false;
      el.dispatchEvent({ type: 'close' });
    };
    /** The rider presses Escape (or the back gesture): cancel, then close. */
    el.pressEscape = () => {
      if (!el.open) return;
      if (el.dispatchEvent({ type: 'cancel', cancelable: true })) el.close();
    };
  }
  return el;
}

/**
 * A fake document: any id asked for exists (made on first ask), so a module
 * that wires many controls can be set up; dialogs are listed by id.
 */
export function fakeDoc({ dialogs = [] }: {dialogs?: string[]} = {}) {
  const els = new Map();
  const doc: FakeDoc = {
    activeElement: null,
    readyState: 'complete',
    documentElement: { dataset: {} },
    addEventListener() {},
    querySelector: () => null,
    createElement: (tag) => fakeEl(doc, '', tag),
    getElementById(id) {
      if (!els.has(id)) els.set(id, fakeEl(doc, id, dialogs.includes(id) ? 'dialog' : 'div'));
      return els.get(id);
    },
    /** The rider presses Escape with focus anywhere on the page (no sheet listens for it yet). */
    pressEscape() {
      (doc.activeElement ?? doc.body).dispatchEvent({ type: 'keydown', key: 'Escape' });
    },
  };
  doc.body = fakeEl(doc, 'body', 'body');
  return doc;
}

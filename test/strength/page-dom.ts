/**
 * A tiny stand-in document built from strength.html's ids, so the page's wiring runs in Node with no browser.
 * Importing it puts document and localStorage in place; import the page after it.
 */
import { readFileSync } from 'node:fs';
import { madeUp } from '../../tools/types/made-up.mts';

export const html = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8');

export class El { declare disabled: boolean;
  declare tagName: any; declare children: any[]; declare _text: string; declare listeners: any; declare dataset: any;
  declare attrs: any; declare className: string; declare hidden: boolean; declare type: any; declare checked: boolean;
  declare value: string; declare id: any; declare classList: any;
  constructor(tag, attrs: Record<string, string> = {}) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._text = '';
    this.listeners = {};
    this.dataset = {};
    this.attrs = {};
    this.className = '';
    this.hidden = 'hidden' in attrs;
    this.type = attrs.type ?? '';
    this.checked = false;
    this.value = '';
    this.id = attrs.id ?? '';
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v;
    const cls = new Set();
    this.classList = { toggle: (c, on) => (on ?? !cls.has(c) ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c), add: (c) => cls.add(c) };
  }
  set textContent(t) { this._text = String(t); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  append(...k) { this.children.push(...k); }
  get control() { return this.children.find((c) => ['INPUT', 'SELECT', 'TEXTAREA'].includes(c?.tagName)) ?? null; } // a label's own box, as in the browser
  replaceChildren(...k) { this.children = k; this._text = ''; }
  get childElementCount() { return this.children.filter((c) => typeof c !== 'string').length; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(t, fn) { (this.listeners[t] ??= []).push(fn); }
  click() { if (this.tagName === 'LABEL' && this.control) return this.control.click(); for (const fn of this.listeners.click ?? []) fn({ target: this }); }
  change() { for (const fn of this.listeners.change ?? []) fn({ target: this }); }
  all() { return [this, ...this.children.filter((c) => typeof c !== 'string').flatMap((c) => c.all())]; }
}

export const byId: Loose = {};
export const extra: El[] = [];
for (const m of html.matchAll(/<(\w+)([^>]*)>/g)) {
  const attrs = Object.fromEntries([...m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? '']));
  if (!attrs.id && !attrs['data-kit'] && !attrs['data-adj']) continue;
  const e = new El(m[1], attrs);
  if (attrs.id) byId[attrs.id] = e;
  else extra.push(e);
}
/** A device whose lifter has the warm-up switched off, also when it is emptied: it has tests of its own. */
export const storage = new Map();
storage.clear = () => { Map.prototype.clear.call(storage); storage.set('domestique:strength:warm-up', 'off'); };
storage.clear();
globalThis.localStorage = madeUp({ getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) });
globalThis.document = madeUp({
  getElementById: (id) => byId[id] ?? null,
  createElement: (t) => new El(t),
  querySelectorAll: (sel) => extra.filter((e) => (sel === '[data-kit]' ? e.dataset.kit : e.dataset.adj)),
  addEventListener: () => {},
  documentElement: { dataset: {} },
  body: { dataset: {} },
  visibilityState: 'visible',
});

/** "No" to "Anything hurting?", once it has settled on the screen. */
export function nothingHurts(mock: {timers: {tick: (ms: number) => void}}) {
  mock.timers.tick(700);
  byId['ask-box'].all().find((e) => e.tagName === 'BUTTON' && e.textContent === 'No')?.click();
}
/** Start, on an ordinary day. */
export function startWell(mock) {
  byId.start.click();
  nothingHurts(mock);
  readyWhenTaught(mock);
}
/** A first lift that is new has its lesson and then waits for a tap (lesson/). By voice they say it: nothing is tapped. */
export function readyWhenTaught(mock) {
  if (!byId['buddy-bar'].hidden || byId.live.dataset.screen !== 'ready') return;
  mock.timers.tick(750); // a tap this soon after the last is taken for the same one
  if (byId.live.dataset.screen === 'ready' && !byId.done.hidden) byId.done.click();
}

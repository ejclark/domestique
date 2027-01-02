/**
 * A stand-in for the lifting page's document, built from strength.html with its nesting, so "is it on screen" has an
 * answer: an element inside a hidden one isn't. One a page load, so a reload starts clean. No layout and no style: what
 * covers what is for the picture checks, not for this.
 */
import { readFileSync } from 'node:fs';
import { APP } from './page.mts';

const VOID = new Set(['meta', 'link', 'input', 'br', 'img', 'hr']);
const html = readFileSync(new URL('strength.html', APP), 'utf8').replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/g, '');
/** The page as a flat list of { tag, attrs, parent }, read once. */
const PLAN = (() => {
  const out = [];
  const open = [];
  let from = 0;
  for (const m of html.matchAll(/<(\/?)(\w+)([^>]*)>/g)) {
    const text = html.slice(from, m.index).replace(/\s+/g, ' ');
    if (text.trim() && open.length) out.push({ text, parent: open.at(-1) });
    from = m.index + m[0].length;
    const [, end, tag, raw] = m;
    if (end) {
      const k = open.findLastIndex((i) => out[i].tag === tag);
      if (k >= 0) open.length = k;
      continue;
    }
    const attrs = Object.fromEntries([...raw.matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? '']));
    out.push({ tag, attrs, parent: open.at(-1) ?? null });
    if (!VOID.has(tag)) open.push(out.length - 1);
  }
  return out;
})();

const camel = (k) => k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase());

/** One element: what the app touches, and nothing else. */
export class El {
  declare tagName: any; declare children: any[]; declare own: string; declare parent: any; declare listeners: any;
  declare dataset: any; declare attrs: any; declare style: any; declare hidden: boolean; declare type: any;
  declare id: any; declare checked: boolean; declare disabled: boolean; declare value: any; declare cls: Set<any>;
  declare classList: any;
  constructor(tag, attrs: Record<string, string> = {}) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this.own = '';
    this.parent = null;
    this.listeners = {};
    this.dataset = {};
    this.attrs = {};
    this.style = {};
    this.hidden = 'hidden' in attrs;
    this.type = attrs.type ?? '';
    this.id = attrs.id ?? '';
    this.checked = false;
    this.disabled = false;
    this.value = attrs.value ?? '';
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) this.dataset[camel(k)] = v;
    const cls = new Set((attrs.class ?? '').split(' ').filter(Boolean));
    this.cls = cls;
    this.classList = { toggle: (c, on) => (on ?? !cls.has(c) ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c), add: (c) => cls.add(c), remove: (c) => cls.delete(c) };
  }

  get className() { return [...this.cls].join(' '); }
  set className(v) { this.cls.clear(); for (const c of String(v).split(' ')) if (c) this.cls.add(c); }
  set textContent(t) { this.own = String(t); this.children = []; }
  get textContent() { return this.children.length ? this.own + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join('') : this.own; }
  append(...k) { for (const c of k) { this.children.push(c); if (typeof c !== 'string' && c) c.parent = this; } }
  get control() { return this.children.find((c) => ['INPUT', 'SELECT', 'TEXTAREA'].includes(c?.tagName)) ?? null; } // a label's own box, as in the browser
  replaceChildren(...k) { this.children = []; this.own = ''; this.append(...k); }
  get childElementCount() { return this.children.filter((c) => typeof c !== 'string').length; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  removeAttribute(k) { delete this.attrs[k]; }
  addEventListener(t, fn) { (this.listeners[t] ??= []).push(fn); }
  removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] ?? []).filter((f) => f !== fn); }
  fire(type) { for (const fn of [...(this.listeners[type] ?? [])]) fn({ type, target: this, preventDefault() {}, stopPropagation() {} }); }
  click() { if (!this.disabled) this.fire('click'); }
  focus() {} blur() {} scrollIntoView() {} remove() {}
  querySelector() { return null; }
  querySelectorAll() { return []; }
  getClientRects() { return this.shown ? [{}] : []; }
  /** Is it on the screen: neither it nor anything around it is hidden. */
  get shown() { for (let e = this; e; e = e.parent) if (e.hidden) return false; return true; }
  /** Its text as it can be seen: hidden pieces left out. */
  get seen() { return this.hidden ? '' : this.own + this.children.map((c) => (typeof c === 'string' ? c : c?.seen ?? '')).join(' '); }
}

/** @param o mark: the laptop's own server wrote one into the page (ADR 0075) */
export function createDocument({ mark = null }: {mark?: string|null} = {}): {document: Loose, byId: Record<string, El>, fire: (type: string) => void} {
  const byId: Loose = {};
  const all = PLAN.map((p) => (p.text ? null : new El(p.tag, p.attrs)));
  PLAN.forEach((p, i) => {
    if (p.text) return void all[p.parent].append(p.text);
    if (p.attrs.id) byId[p.attrs.id] = all[i];
    if (p.parent !== null) all[p.parent].append(all[i]);
  });
  const body = all.find((e) => e?.tagName === 'BODY') ?? new El('body');
  const listeners: Loose = {};
  const document = {
    body, documentElement: new El('html'), head: new El('head'), activeElement: null, visibilityState: 'visible',
    getElementById: (id) => byId[id] ?? null,
    createElement: (t) => new El(t),
    createElementNS: (_, t) => new El(t),
    createTextNode: (t) => String(t),
    querySelector: (sel) => (mark && sel === 'meta[name="coach-laptop"]' ? { content: mark } : null),
    querySelectorAll: (sel) => { const m = /^\[data-([\w-]+)\]$/.exec(sel); return m ? all.filter((e) => e && camel(`data-${m[1]}`) in e.dataset) : []; },
    addEventListener: (t, fn) => (listeners[t] ??= []).push(fn),
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] ?? []).filter((f) => f !== fn); },
  };
  return { document, byId, fire: (type) => { for (const fn of listeners[type] ?? []) fn({ type }); } };
}

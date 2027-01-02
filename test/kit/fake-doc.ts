/** Just enough of a page for the kit's boxes: elements with attributes, children, and where each stands. */
class Node {
  declare tag: any; declare ownerDocument: any; declare marks: any; declare kids: any; declare parent: any; declare value: any;
  declare checked: any; declare selected: any; declare validity?: { badInput: boolean };
  constructor(tag, doc) { Object.assign(this, { tag, ownerDocument: doc, marks: {}, kids: [], parent: null, value: '', checked: false, selected: false }); }
  get dataset() { const m = this.marks, at = (k) => `data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`; return new Proxy({}, { get: (_, k) => m[at(k)], set: (_, k, v) => { m[at(k)] = String(v); return true; } }); }
  get children() { return this.kids.filter((k) => k instanceof Node); }
  get textContent() { return this.kids.map((k) => k.textContent ?? k).join(''); }
  set textContent(t) { this.kids = [t]; }
  get id() { return this.marks.id ?? ''; }
  set id(v) { this.marks.id = v; }
  setAttribute(k, v) { this.marks[k] = String(v); }
  getAttribute(k) { return this.marks[k] ?? null; }
  removeAttribute(k) { delete this.marks[k]; }
  append(...all) { for (const n of all) { if (n instanceof Node) n.parent = this; this.kids.push(n); } }
  after(n) { n.parent = this.parent; this.parent.kids.splice(this.parent.kids.indexOf(this) + 1, 0, n); }
  remove() { this.parent.kids = this.parent.kids.filter((k) => k !== this); }
  closest(tag) { return this.tag === tag ? this : this.parent?.closest(tag) ?? null; }
  find(id) { return this.id === id ? this : this.children.map((k) => k.find(id)).find(Boolean); }
}
export class FakeDoc {
  declare body: any; declare on: any;
  constructor() { this.body = new Node('body', this); this.on = {}; }
  createElement(tag) { return new Node(tag, this); }
  getElementById(id) { return this.body.find(id) ?? null; }
  addEventListener(what, go) { (this.on[what] ??= []).push(go); }
}

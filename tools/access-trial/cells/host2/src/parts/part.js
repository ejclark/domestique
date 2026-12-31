// What every part shares. It draws from what it was given (attributes and value), whenever that comes, so a page or a framework may set them in any order and change them later.
let made = 0;
export const uid = (name) => `${name}-${++made}`;
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) { if (value == null || value === false) continue; if (typeof value === 'function') el.addEventListener(name.slice(2), value); else el.setAttribute(name, value === true ? '' : value); }
  el.append(...kids.filter((kid) => kid != null));
  return el;
}
export class Part extends HTMLElement {
  #had; #built = false;
  connectedCallback() { if (!this.#built) this.draw(); }
  attributeChangedCallback() { if (this.#built) this.draw(); }
  draw() { const at = [...this.querySelectorAll('input, button')].indexOf(document.activeElement); this.#built = true; this.replaceChildren(); this.build(); if (this.#had !== undefined) this.show(this.#had); if (at >= 0) this.querySelectorAll('input, button')[at]?.focus(); }
  get value() { return this.#built ? this.read() : this.#had; }
  set value(v) { this.#had = v; if (this.#built) this.show(v); }
  tell() { this.#had = this.read(); this.dispatchEvent(new CustomEvent('pick', { bubbles: true, detail: this.#had })); }
}

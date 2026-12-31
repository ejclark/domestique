// What every part shares: it builds its insides once, in the open, and tells the page of a change with a `pick` event.

let made = 0;
export const uid = (name) => `${name}-${++made}`;

/** Make an element. Empty and false attributes are left out; `onclick: fn` adds a listener. */
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (typeof value === 'function') el.addEventListener(name.slice(2), value);
    else el.setAttribute(name, value === true ? '' : value);
  }
  el.append(...kids.filter((kid) => kid != null));
  return el;
}

export class Part extends HTMLElement {
  #built = false;

  connectedCallback() {
    if (this.#built) return; // moved, not new
    this.#built = true;
    this.build();
  }

  /** The <option> children the page wrote, as data; they are taken out to make room for the controls. */
  takeOptions() {
    const options = [...this.querySelectorAll('option')].map((option) => ({
      value: option.getAttribute('value'),
      name: option.textContent.trim(),
      note: option.getAttribute('note'),
    }));
    this.replaceChildren();
    return options;
  }

  tell() {
    this.dispatchEvent(new CustomEvent('pick', { bubbles: true, detail: this.value }));
  }
}

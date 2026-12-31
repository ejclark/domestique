import { Part, h, uid } from './part.js';

/**
 * A box over the page (React Aria: Modal with Dialog or AlertDialog). The page behind is out of reach, Tab stays inside,
 * Escape is the "no" button, a press outside does nothing, and focus goes back to what opened it.
 * <box-over label="Sure?" yes="Do it" no="Leave it" alert>anything</box-over>
 * alert: it asks before something is lost, so focus starts on "no".
 * Fires `yes`; preventDefault() on it keeps the box open.
 */
class BoxOver extends Part {
  #dialog; #no; #opener;

  build() {
    const titleId = uid('title');
    const bodyId = uid('body');
    const alert = this.hasAttribute('alert');
    this.#no = h('button', { type: 'button', class: 'button', autofocus: alert, onclick: () => this.close() }, this.getAttribute('no'));
    const form = h('form', { novalidate: true, onsubmit: (event) => this.#submit(event) },
      h('h2', { id: titleId }, this.getAttribute('label')),
      h('div', { id: bodyId, class: 'box-body' }, ...this.childNodes),
      h('div', { class: 'box-buttons' }, this.#no,
        h('button', { type: 'submit', class: `button ${alert ? 'danger' : 'go'}` }, this.getAttribute('yes'))));
    this.#dialog = h('dialog', {
      class: 'box', role: alert && 'alertdialog', 'aria-labelledby': titleId, 'aria-describedby': alert && bodyId,
      onkeydown: (event) => this.#keepTab(event),
      onclose: () => {
        if (document.activeElement === document.body) this.#opener?.focus({ preventScroll: true });
      },
    }, form);
    this.append(this.#dialog);
  }

  open(opener = document.activeElement) {
    this.#opener = opener;
    if (!this.#dialog.open) this.#dialog.showModal();
  }

  close() { this.#dialog.close(); }

  #submit(event) {
    event.preventDefault();
    if (this.dispatchEvent(new CustomEvent('yes', { cancelable: true }))) this.close();
  }

  #keepTab(event) {
    if (event.key !== 'Tab') return;
    const stops = [...this.#dialog.querySelectorAll('a[href], button, input, select, textarea')]
      .filter((el) => !el.disabled && el.tabIndex >= 0);
    const from = event.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement !== from) return;
    event.preventDefault();
    (event.shiftKey ? stops.at(-1) : stops[0]).focus();
  }
}
customElements.define('box-over', BoxOver);

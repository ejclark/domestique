import { Part, h, uid } from './part.js';

/**
 * Closed until opened (React Aria: Disclosure). Find-in-page opens it when the word is inside.
 * <fold-out label="Equipment">anything</fold-out>; `note` is the button's second line.
 */
class FoldOut extends Part {
  #button; #panel; #note;

  build() {
    const titleId = uid('title');
    const noteId = uid('note');
    const panelId = uid('panel');
    this.#note = h('span', { class: 'row-note', id: noteId });
    this.#button = h('button', {
      type: 'button', class: 'row-button fold', 'aria-controls': panelId,
      'aria-labelledby': titleId, 'aria-describedby': noteId,
      onclick: () => { this.open = !this.open; },
    }, h('span', { class: 'row-title', id: titleId }, this.getAttribute('label')), this.#note);
    this.#panel = h('div', {
      id: panelId, role: 'group', 'aria-labelledby': titleId,
      onbeforematch: () => { this.open = true; },
    }, h('div', { class: 'fold-inside' }, ...this.childNodes));
    this.append(h('h2', { class: 'fold-heading' }, this.#button), this.#panel);
    this.open = false;
  }

  get open() { return this.#button.getAttribute('aria-expanded') === 'true'; }
  set open(open) {
    this.#button.setAttribute('aria-expanded', String(open));
    if (open) this.#panel.removeAttribute('hidden');
    else this.#panel.setAttribute('hidden', 'until-found');
  }

  set note(text) { this.#note.textContent = text; }
}
customElements.define('fold-out', FoldOut);

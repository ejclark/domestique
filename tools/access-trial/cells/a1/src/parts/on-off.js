import { Part, h, uid } from './part.js';

/**
 * On or off (React Aria: Switch). The whole row is the target; Space flips it.
 * <on-off label="Supersets" note="two lifts take turns"></on-off>
 */
class OnOff extends Part {
  #input;

  build() {
    const nameId = uid('name');
    const noteId = uid('note');
    const note = this.getAttribute('note');
    this.#input = h('input', {
      type: 'checkbox', role: 'switch', class: 'switch',
      'aria-labelledby': nameId, 'aria-describedby': note && noteId,
      onchange: () => this.tell(),
    });
    this.append(h('label', { class: 'switch-row' },
      h('span', { class: 'row-title', id: nameId }, this.getAttribute('label')),
      note && h('span', { class: 'row-note', id: noteId }, note),
      this.#input));
  }

  get value() { return this.#input.checked; }
  set value(on) { this.#input.checked = on; }
}
customElements.define('on-off', OnOff);

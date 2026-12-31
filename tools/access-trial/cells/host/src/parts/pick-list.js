import { Part, h, uid } from './part.js';

/**
 * One from a list (React Aria: Select). A native select brings the arrows, typing ahead, Escape and the phone's own list.
 * <pick-list label="Lift"><option value="row">Row</option></pick-list>
 */
class PickList extends Part {
  #select;

  build() {
    const id = uid('pick');
    this.#select = h('select', { id, onchange: () => this.tell() },
      ...this.takeOptions().map(({ value, name }) => h('option', { value }, name)));
    this.append(
      h('label', { for: id, class: 'field-label' }, this.getAttribute('label')),
      h('span', { class: 'select' }, this.#select));
  }

  get value() { return this.#select.value; }
  set value(value) { this.#select.value = String(value); }
}
customElements.define('pick-list', PickList);

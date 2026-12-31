import { Part, h } from './part.js';

/**
 * Any of a few (React Aria: CheckboxGroup). Its value is the list of ticked values.
 * <tick-group labelledby="id"><option value="ez">EZ bar</option></tick-group>
 */
class TickGroup extends Part {
  build() {
    this.setAttribute('role', 'group');
    this.setAttribute('aria-labelledby', this.getAttribute('labelledby'));
    this.append(...this.takeOptions().map(({ value, name }) =>
      h('label', { class: 'tick' }, h('input', { type: 'checkbox', value }), h('span', {}, name))));
    this.addEventListener('change', () => this.tell());
  }

  get value() { return [...this.querySelectorAll('input:checked')].map((input) => input.value); }
  set value(values) {
    for (const input of this.querySelectorAll('input')) input.checked = values.includes(input.value);
  }
}
customElements.define('tick-group', TickGroup);

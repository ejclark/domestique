import { Part, h, uid } from './part.js';

/**
 * One of a few (React Aria: RadioGroup). Tab goes to the chosen one, arrows move and choose: native radios do both.
 * <choice-group labelledby="id"><option value="2" note="50 min">2 days</option></choice-group>
 */
class ChoiceGroup extends Part {
  build() {
    const group = uid('choice');
    this.setAttribute('role', 'radiogroup');
    this.setAttribute('aria-labelledby', this.getAttribute('labelledby'));
    this.append(...this.takeOptions().map(({ value, name, note }) => {
      const nameId = uid('name');
      const noteId = uid('note');
      return h('label', { class: 'choice' },
        h('input', { type: 'radio', name: group, value, 'aria-labelledby': nameId, 'aria-describedby': note && noteId }),
        h('span', { class: 'choice-name', id: nameId }, name),
        note && h('span', { class: 'choice-note', id: noteId }, note));
    }));
    this.addEventListener('change', () => this.tell());
  }

  get value() { return this.querySelector('input:checked')?.value ?? null; }
  set value(value) {
    for (const input of this.querySelectorAll('input')) input.checked = input.value === String(value);
  }
}
customElements.define('choice-group', ChoiceGroup);

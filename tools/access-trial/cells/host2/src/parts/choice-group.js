import { Part, h, uid } from './part.js';
/** One of a few. <choice-group labelledby="id" options='[["2", "2 days", "50 min"]]'></choice-group> */
class ChoiceGroup extends Part {
  static observedAttributes = ['options', 'labelledby'];
  build() {
    const group = uid('choice'); this.setAttribute('role', 'radiogroup'); this.setAttribute('aria-labelledby', this.getAttribute('labelledby'));
    this.append(...JSON.parse(this.getAttribute('options') ?? '[]').map(([value, name, note]) => { const n = uid('name'), t = uid('note'); return h('label', { class: 'choice' }, h('input', { type: 'radio', name: group, value, 'aria-labelledby': n, 'aria-describedby': note && t, onchange: () => this.tell() }), h('span', { class: 'choice-name', id: n }, name), note && h('span', { class: 'choice-note', id: t }, note)); }));
  }
  read() { return this.querySelector('input:checked')?.value ?? null; }
  show(v) { for (const i of this.querySelectorAll('input')) i.checked = i.value === String(v); }
}
customElements.define('choice-group', ChoiceGroup);

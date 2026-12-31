import { Part, h, uid } from './part.js';
/** On or off. <on-off label="Supersets" note="two lifts take turns"></on-off> */
class OnOff extends Part {
  static observedAttributes = ['label', 'note'];
  build() { const n = uid('name'), t = uid('note'), note = this.getAttribute('note'); this.append(h('label', { class: 'switch-row' }, h('span', { class: 'row-title', id: n }, this.getAttribute('label')), note && h('span', { class: 'row-note', id: t }, note), h('input', { type: 'checkbox', role: 'switch', class: 'switch', 'aria-labelledby': n, 'aria-describedby': note && t, onchange: () => this.tell() }))); }
  read() { return this.querySelector('input').checked; }
  show(v) { this.querySelector('input').checked = Boolean(v); }
}
customElements.define('on-off', OnOff);

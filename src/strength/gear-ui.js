/**
 * The "Your gear" sheet on the strength page (gear.js): every gear card
 * left to right (swipe), then the same cards in words; the technique
 * sheet's pattern and styles (st-sheet, st-tech-cards). Opened from the
 * compact row near the top of today's plan (shown until it has been opened
 * once) or the button under the plan; Close and Back return to the program.
 */
import { GEAR, gearView, gearSvg, gearDescribe } from './gear.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};

/** Open the gear sheet over the program. */
export function openGear() {
  const vm = gearView();
  $('gear-meta').textContent = vm.meta;
  $('gear-cards').replaceChildren(...GEAR.map((g) => {
    const node = el('div', { className: 'st-tech-card', innerHTML: gearSvg(g) });
    node.dataset.gear = g.id;
    node.title = gearDescribe(g);
    return node;
  }));
  $('gear-steps').replaceChildren(...vm.steps.map((s) => el('li', {}, el('b', { textContent: s.label }), el('span', { textContent: ` ${s.text}` }))));
  $('gear').hidden = false;
  $('pick').hidden = true;
  globalThis.scrollTo?.(0, 0);
}

/** Close the gear sheet, back to the program. */
export function closeGear() {
  $('gear').hidden = true;
  $('pick').hidden = false;
}

/** Wire the sheet's buttons and its two ways in (call once). onFirst: the top row was used (mark it seen). */
export function wireGear({ onFirst = () => {} } = {}) {
  $('gear-row').addEventListener('click', () => { onFirst(); openGear(); });
  $('gear-later').addEventListener('click', openGear);
  $('gear-close').addEventListener('click', closeGear);
  $('gear-done').addEventListener('click', closeGear);
}

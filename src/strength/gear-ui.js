/**
 * The "Your gear" sheet on the strength page (gear.ts): every gear card
 * left to right (swipe), then the same cards in words; the technique
 * sheet's pattern and styles (st-sheet, st-tech-cards). Opened from the
 * compact row near the top of today's plan (shown until it has been opened
 * once) or the button under the plan, at an address of its own (#gear); Close and Back return to the program.
 */
import { GEAR, gearView, gearSvg, gearDescribe } from './gear.js';
import { go } from './places.js';
import { wireSheet } from './week-ui.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};

/** Every card, in pictures and in words. */
function drawGear() {
  const vm = gearView();
  $('gear-meta').textContent = vm.meta;
  $('gear-cards').replaceChildren(...GEAR.map((g) => {
    const node = el('div', { className: 'st-tech-card', innerHTML: gearSvg(g) });
    node.dataset.gear = g.id;
    node.title = gearDescribe(g);
    return node;
  }));
  $('gear-steps').replaceChildren(...vm.steps.map((s) => el('li', {}, el('b', { textContent: s.label }), el('span', { textContent: ` ${s.text}` }))));
}

/** Wire the sheet's buttons and its two ways in (call once). onFirst: the top row was used (mark it seen). */
export function wireGear({ canOpen, onFirst = () => {} }                                                  ) {
  $('gear-row').addEventListener('click', onFirst);
  $('gear-kit').addEventListener('click', () => { go('#settings'); ($('kit')                      ).open = true; $('kit').scrollIntoView?.(); });
  wireSheet({ id: 'gear', hash: '#gear', from: ['gear-row'], close: ['gear-close', 'gear-done'], canOpen, onShow: drawGear });
}

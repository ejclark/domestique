/**
 * Carry difficulty, in the spot it would live in: on the workout's card before
 * the ride, the level it would start at, with the Lab's beaker. Only for a
 * workout whose last ride ended off its written level.
 */
import { Difficulty } from './difficulty.js';
import { phone } from './saved.js';

/** @param {number} level 1 = as written @returns {string} '' when there is nothing to carry */
export const carryLine = (level) => (level === 1 ? '' : `Starts at ${Math.round(level * 100)}%, where your last one ended`);

/** Put the line on each workout's card, or take it off. @param {Storage} [storage] */
export function markCarry(storage = phone) {
  const on = document.body.dataset.labCarry === 'on';
  document.querySelectorAll('.wk-card').forEach((card) => {
    const text = on && card.dataset.plan ? carryLine(Difficulty.load(storage, card.dataset.plan)) : '';
    let el = card.querySelector('.wk-carry');
    if (!text) return void el?.remove();
    if (!el) card.append(el = Object.assign(document.createElement('span'), { className: 'wk-carry' }));
    if (el.textContent !== text) el.innerHTML = `<i class="beaker" aria-hidden="true"></i>${text}`;
  });
}

/**
 * Small motion helpers that double as feedback:
 * - roll: numbers glide to their new value instead of jumping, so a change
 *   reads as a direction (climbing or falling) at a glance
 * - flash: a one-shot pulse on an element when something just happened
 */

import { NONE } from './kit/read/reading.ts';

const shown = new WeakMap(); // element -> value currently on screen

/**
 * Next on-screen value: ease a share of the way toward the target each
 * frame, and snap once close or when the gap is a jump (a new ride, a drop).
 * @param ease share of the gap closed per frame
 * */
export function approach(current: number|null, target: number|null, ease: number = 0.18): number|null {
  if (target === null || target === undefined || Number.isNaN(target)) return null;
  if (current === null || current === undefined) return target;
  const gap = target - current;
  if (Math.abs(gap) < 0.05 || Math.abs(gap) > Math.max(60, Math.abs(target))) return target;
  return current + gap * ease;
}

/**
 * Show a number that rolls toward its new value. Call it every frame.
 */
export function roll(el: HTMLElement, target: number|null, digits: number = 0) {
  const next = approach(shown.get(el) ?? null, target);
  shown.set(el, next);
  const text = next === null ? NONE : next.toFixed(digits);
  if (el.textContent !== text) el.textContent = text;
  if (next !== null && target !== null) {
    const trend = target - next > 0.5 ? 'up' : next - target > 0.5 ? 'down' : '';
    if (el.dataset.trend !== trend) el.dataset.trend = trend;
  }
}

/**
 * One-shot pulse: restart the element's flash animation.
 * */
export function flash(el: HTMLElement|null) {
  if (!el) return;
  el.dataset.flash = 'false';
  void el.offsetWidth; // restart the CSS animation
  el.dataset.flash = 'true';
}

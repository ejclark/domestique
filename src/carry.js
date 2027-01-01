/**
 * Where a workout starts when the last ride of it ended easier or harder than written: a question on its card, two buttons
 * (ADR 0068). No answer rides it as planned. An answer is for the next ride of that workout, and the ride uses it up.
 *
 * It was an experiment that carried the level without asking. A phone that had it on goes on starting there until its
 * rider taps "As planned"; from then on it asks like any other.
 */
import { options } from './kit/pick/pick.js';
import { Difficulty } from './difficulty.js';
import { phone } from './saved.js';
import { ridePick } from './ride-pick.js';
import { K } from './saved-keys.js';
import { savedPicks } from './lab-state.js';

/** @param {Storage} storage @returns {{always: boolean, use: Record<string, boolean>}} */
export function loadCarry(storage) {
  let kept = null;
  try { kept = JSON.parse(storage?.getItem?.(K.carry) ?? 'null'); } catch { /* unreadable: as on a new phone */ }
  if (!kept || typeof kept !== 'object') return { always: savedPicks(storage).carry === true, use: {} };
  return { always: kept.always === true, use: { ...kept.use } };
}

/** A phone with no room left keeps the ride going without it: this runs as a ride starts. */
const save = (storage, c) => {
  try { storage.setItem(K.carry, JSON.stringify(c)); } catch { /* full or blocked: asked again next time */ }
};

/** The question for a level, or null when the workout is as written. @param {number} level 1 = as written */
export function carryAsk(level) {
  const off = Math.round(level * 100) - 100;
  if (!off) return null;
  const by = `${Math.abs(off)}% ${off < 0 ? 'easier' : 'harder'}`;
  return { text: `Last time, this workout ended ${by}. Start there?`, take: by };
}

/** Whether the next ride of it starts where the last one ended. @param {Storage} storage @param {string} plan */
export function takes(storage, plan) {
  const c = loadCarry(storage);
  return c.use[plan] ?? c.always;
}

/** The level the next ride of a workout starts at. @param {Storage} storage @param {string} plan */
export function startLevel(storage, plan) {
  const level = Difficulty.load(storage, plan);
  return carryAsk(level) && takes(storage, plan) ? level : 1;
}

/** The rider's answer. @param {Storage} storage @param {string} plan @param {boolean} yes */
export function answerCarry(storage, plan, yes) {
  const c = loadCarry(storage);
  save(storage, { always: c.always && yes, use: { ...c.use, [plan]: yes } });
}

/** A ride of it has started: the next one is asked about again. @param {Storage} storage @param {string} plan */
export function useCarry(storage, plan) {
  const c = loadCarry(storage);
  delete c.use[plan];
  save(storage, c);
}

/** Draw the question under the picked workout. @param {Document} [doc] @param {Storage} [storage] */
export function setupCarry(doc = globalThis.document, storage = phone) {
  const box = doc.getElementById('carry-q');
  const cards = doc.getElementById('wk-cards');
  if (!box || !cards) return;
  save(storage, loadCarry(storage)); // carried over from the Lab before its picks are written again
  const plan = () => ridePick(storage).key;
  const draw = () => {
    const ask = plan() ? carryAsk(Difficulty.load(storage, plan())) : null;
    box.hidden = !ask;
    if (!ask) return;
    const c = loadCarry(storage);
    const yes = c.use[plan()] ?? (c.always ? true : null);
    box.innerHTML = `<p id="carry-ask">${ask.text}</p>${options({ name: 'carry', now: yes }, [{ value: true, words: ask.take, 'data-carry': 'yes' }, { value: false, words: 'As planned', 'data-carry': 'no' }])}`;
  };
  box.addEventListener('click', (e) => {
    const to = e.target.closest?.('[data-carry]')?.dataset.carry;
    if (!to) return;
    answerCarry(storage, plan(), to === 'yes');
    draw();
    box.querySelector(`[data-carry="${to}"]`).focus({ preventScroll: true });
    globalThis.dispatchEvent?.(new Event('ride-carry')); // the target line under it names the watts it now starts at
  });
  cards.addEventListener('click', () => setTimeout(draw, 0)); // another workout picked
  globalThis.addEventListener?.('ride-pick', draw); // or the ride that last night's sleep offers
  new MutationObserver(draw).observe(doc.body, { attributes: true, attributeFilter: ['data-riding'] }); // a ride just ended moves the level
  draw();
}

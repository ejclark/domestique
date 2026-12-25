/**
 * "What do you usually lift?", asked once: at Start, before a first workout whose weights would only be guesses, and in Plan
 * settings after that. Each answer is that lift's first weight and moves its near ones (program.js startTold). Every line can
 * stay empty, how close to failure they go stands under it, and "I don't know yet" is an answer: the light starts stand.
 */
import { EFFORTS, EXERCISES, KNOWS_EFFORT, hasKit, weightsFor } from './library.js';
import { effortOf } from './build-up.js';
import { ASKED } from './program.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
export const USUAL_SUB = 'A weight you get 10 good reps with, and 1 or 2 more if you had to. Your lifts and warm-ups start from it. Leave out what you don\'t know.';
/** How a lift's weight is counted, beside its name. */
const COUNTED = { each: 'lb in each hand', one: 'lb, one dumbbell' };

/** Is this workout's start only guessed, with nobody asked yet? @param {{items: object[]}} workout @param {object|null} usual store.data.usual */
export const asksUsual = (workout, usual) => !usual && workout.items.some((it) => it.guess && ['each', 'one', 'ez'].includes(EXERCISES[it.ex].load));

/** "Not sure" is an answer for that morning: until a workout has settled the weights, the coach asks again another day. */
export const asksAgain = (workout, usual, sessions, now) => Boolean(usual) && !Object.keys(usual.weights ?? {}).length && now - usual.at > 12 * 3600000 && !sessions.some((s) => s.at > usual.at) && asksUsual(workout, null);

/** The lines to fill in. @param {object} kit @param {Record<string, number>} told */
export const usualRows = (kit, told = {}) => ASKED.map((ex) => EXERCISES[ex]).filter((ex) => hasKit(ex, kit))
  .map((ex) => ({ ex: ex.id, name: ex.name, counted: COUNTED[ex.load], weights: weightsFor(ex, kit), on: told[ex.id] ?? null }));

/** @param {{store: import('./store.js').StrengthStore, onChange: () => void}} o */
export function setupUsual({ store, onChange }) {
  let then = null; // a workout waiting for the answer
  let picks = []; // one a lift
  let effort = null; // the last line's choice
  const close = () => { $('usual').hidden = true; $('pick').hidden = false; };
  const answer = (weights, left = null) => {
    store.setUsual(weights);
    if (left) store.setPrefs({ effort: left });
    close();
    onChange();
    const go = then;
    then = null;
    go?.();
  };
  /** How close to failure, the same for every lift. */
  function effortRow() {
    const [on] = effortOf(store.data) ?? KNOWS_EFFORT;
    effort = el('select', {}, ...EFFORTS.map((e, k) => el('option', { value: String(k), textContent: `${e[0]} to ${e[1]} left`, selected: e[0] === on })));
    return el('label', {}, el('span', {}, 'How close to failure', el('small', { textContent: 'good reps left when you stop a set' })), effort);
  }
  function open(go = null) {
    then = go;
    $('usual-sub').textContent = USUAL_SUB;
    $('usual-go').textContent = go ? 'Start with these' : 'Keep these';
    picks = [];
    $('usual-lifts').replaceChildren(...usualRows(store.kit, store.data.usual?.weights).map((r) => {
      const pick = el('select', {}, el('option', { value: '', textContent: 'Not sure' }), ...r.weights.map((w) => el('option', { value: String(w), textContent: `${w} lb`, selected: w === r.on })));
      pick.dataset.usual = r.ex;
      picks.push(pick);
      return el('label', {}, el('span', {}, r.name, el('small', { textContent: r.counted })), pick);
    }), effortRow());
    $('usual').hidden = false;
    $('pick').hidden = true;
    globalThis.scrollTo?.(0, 0);
  }
  $('usual-row').addEventListener('click', () => open());
  $('usual-close').addEventListener('click', () => { then = null; close(); });
  $('usual-light').addEventListener('click', () => answer({}));
  $('usual-go').addEventListener('click', () => answer(Object.fromEntries(picks.filter((s) => s.value).map((s) => [s.dataset.usual, Number(s.value)])), EFFORTS[effort.value]));
  return {
    /** Start was tapped: ask first if nobody has, else straight on. */
    first: (workout, go) => (asksUsual(workout, store.data.usual) ? open(go) : go()),
  };
}

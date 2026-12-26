/**
 * "What do you usually lift?", asked once: at Start, before a first workout whose weights would only be guesses, and in Plan
 * settings after that. Each answer is that lift's first weight and moves its near ones (program.js startTold). Every line can
 * stay empty, how close to failure they go stands under it, and "I don't know" is an answer: the light starts stand.
 */
import { EFFORTS, EXERCISES, KNOWS_EFFORT, hasKit, weightsFor } from './library.js';
import { effortOf } from './build-up.js';
import { shortName } from './buddy-words.js';
import { ASKED } from './program.js';
import { stillOf } from './week-ui.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};
export const USUAL_SUB = 'The pounds in each hand you can lift 10 times, with 1 or 2 more left in you. Everything else starts from these.';
/** In Plan settings, where some weights have been worked up to (build-up.js toldBy). */
export const LATER_SUB = 'The pounds in each hand you can lift 10 times, with 1 or 2 more left in you. A number here replaces the weight that lift is at now.';
/** How a lift's weight is counted, beside its name. */
const COUNTED = { each: 'lb in each hand', one: 'lb, one dumbbell' };

/** Is this workout's start only guessed, with nobody asked yet? @param {{items: object[]}} workout @param {object|null} usual store.data.usual */
export const asksUsual = (workout, usual) => !usual && workout.items.some((it) => it.guess && ['each', 'one', 'ez'].includes(EXERCISES[it.ex].load));

/** "Not sure" is an answer for that morning: until a workout has settled the weights, the coach asks again another day. */
export const asksAgain = (workout, usual, sessions, now) => Boolean(usual) && !Object.keys(usual.weights ?? {}).length && now - usual.at > 12 * 3600000 && !sessions.some((s) => s.at > usual.at) && asksUsual(workout, null);

/** The lines to fill in, the deadlift by the name the voice page has (ask-ui.js). @param {object} kit @param {Record<string, number>} told */
export const usualRows = (kit, told = {}) => ASKED.map((ex) => EXERCISES[ex]).filter((ex) => hasKit(ex, kit))
  .map((ex) => ({ ex: ex.id, name: ex.id === 'rdl' ? shortName({ ex: 'rdl' }) : ex.name, counted: COUNTED[ex.load], weights: weightsFor(ex, kit), on: told[ex.id] ?? null }));

/** The way in and the ways out, in words. first: asked at Start, so every way out says what becomes of the workout. any: a weight is picked. */
export const usualWays = (first, any) => (first
  ? { close: 'Not now, go back', go: 'Start with these', light: any ? 'Start light instead' : 'Not sure, start light' }
  : { close: 'Back', go: 'Keep these', light: 'Clear them all' });

/** @param {{store: import('./store.js').StrengthStore, onChange: () => void}} o */
export function setupUsual({ store, onChange }) {
  let then = null; // a workout waiting for the answer
  let from = 'pick'; // the screen it was opened over, and goes back to
  let picks = []; // one a lift
  let effort = null; // the last line's choice
  let chose = false; // and whether it was made here
  const close = () => { $('usual').hidden = true; $(from).hidden = false; };
  const answer = (weights, left = null) => {
    store.setUsual(weights);
    if (left) store.setPrefs({ effort: left });
    close();
    onChange();
    const go = then;
    then = null;
    go?.();
  };
  /** Asked at Start, the filled button is the answer as it stands: no weight yet, then starting light; any weight, then these. */
  function drawWays() {
    const any = picks.some((s) => s.value);
    const w = usualWays(Boolean(then), any);
    $('usual-close').textContent = w.close;
    $('usual-go').textContent = w.go;
    $('usual-light').textContent = w.light;
    $('usual-go').hidden = Boolean(then) && !any;
    $('usual-light').hidden = !then && !any;
    $('usual-light').className = then && !any ? 'st-primary' : 'st-ghost';
  }
  /** How close to failure, the same for every lift. */
  function effortRow() {
    const [on] = effortOf(store.data) ?? KNOWS_EFFORT;
    effort = el('select', {}, ...EFFORTS.map((e, k) => el('option', { value: String(k), textContent: `${e[0]} to ${e[1]} more`, selected: e[0] === on })));
    effort.addEventListener('change', () => { chose = true; });
    return el('label', { className: 'st-us-effort' }, el('span', {}, 'When you stop a set, how many more could you do?', el('small', { textContent: 'It tells the coach how hard you train.' })), effort);
  }
  function open(go = null) {
    then = go;
    from = go || $('settings-panel').hidden ? 'pick' : 'settings-panel';
    $('usual-sub').textContent = go ? USUAL_SUB : LATER_SUB;
    picks = [];
    chose = false;
    $('usual-lifts').replaceChildren(...usualRows(store.kit, store.data.usual?.weights).map((r) => {
      const pick = el('select', {}, el('option', { value: '', textContent: 'Not sure' }), ...r.weights.map((w) => el('option', { value: String(w), textContent: `${w} lb`, selected: w === r.on })));
      pick.dataset.usual = r.ex;
      if (r.on) pick.value = String(r.on);
      pick.addEventListener('change', drawWays);
      picks.push(pick);
      return el('label', { className: 'st-us-lift' }, stillOf(r.ex, 'st-us-pic'), el('span', {}, r.name, el('small', { textContent: r.counted })), pick);
    }), effortRow());
    drawWays();
    $('usual').hidden = false;
    $(from).hidden = true;
    globalThis.scrollTo?.(0, 0);
  }
  $('usual-row').addEventListener('click', () => open());
  $('usual-close').addEventListener('click', () => { then = null; close(); });
  $('usual-light').addEventListener('click', () => answer({}));
  $('usual-go').addEventListener('click', () => answer(Object.fromEntries(picks.filter((s) => s.value).map((s) => [s.dataset.usual, Number(s.value)])), chose || picks.some((s) => s.value) ? EFFORTS[effort.value] : null));
  globalThis.addEventListener?.('hashchange', () => { if (!$('usual').hidden && from !== 'pick') { from = 'pick'; close(); } }); // the browser's Back, from the settings under it
  return {
    /** Start was tapped: ask first if nobody has, else straight on. */
    first: (workout, go) => (asksUsual(workout, store.data.usual) ? open(go) : go()),
  };
}

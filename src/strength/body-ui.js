/**
 * The body map on the lifting page: a row under the week that opens a sheet with the map (body-map.js), a text button
 * for each area (the owner found those solid), and one lift or two to start. One area at a time, on purpose: "We can
 * favor simplicity first" (Dec 22). Starting hands main.js a workout; the coach runs it like any other.
 */
import { bodyView, bodyWords, areaWorkout, AREAS } from './areas.js';
import { bodySvg, areaAt, sideFor, BOX } from './body-map.js';
import { cardSvg } from './card.js';
import { moveFor } from './technique.js';
import { EXERCISES } from './library.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};

/** Where a click landed on the figure, in its own units, and the area that is. */
function areaUnder(e, host, side) {
  const r = host.getBoundingClientRect();
  return areaAt(BOX.x + ((e.clientX - r.left) / r.width) * BOX.w, BOX.y + ((e.clientY - r.top) / r.height) * BOX.h, side);
}

/** @param {{store: import('./store.js').StrengthStore, onStart: (workout: object) => void}} o @returns {{draw: () => void}} */
export function wireBody({ store, onStart }) {
  let view = null;
  let picked = null;
  let side = 'front';
  const read = () => bodyView({ ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions, now: Date.now() });

  /** The row on the start screen. */
  function draw() {
    view = read();
    const w = bodyWords(view);
    $('body-row-title').textContent = `${w.title} ›`;
    $('body-row-sub').textContent = w.line;
    $('body-row-fig').innerHTML = bodySvg(view, { side: sideFor(view.nudge) });
  }

  function start(n) {
    $('body').hidden = true;
    onStart(areaWorkout(view, picked, n));
  }

  /** The lifts a pick would start: each one's picture and name, then a button for one and one for both. */
  function drawLifts() {
    const options = view.options[picked] ?? [];
    const two = options.at(-1)?.items ?? [];
    $('body-lifts').replaceChildren(...two.map((it) => {
      const move = moveFor(it.ex);
      return el('div', { className: 'st-bm-lift' }, el('span', { className: 'st-bm-pic', innerHTML: move ? cardSvg(move, 0.5, { mode: 'demo' }) : '' }), el('span', { textContent: EXERCISES[it.ex].name.replace(/ \(.*\)$/, '') }));
    }));
    $('body-go').replaceChildren(...options.map((o, i) => {
      const b = el('button', { type: 'button', className: i ? 'st-ghost' : 'st-primary', textContent: `${i + 1} ${i ? 'lifts' : 'lift'}, ${o.minutes} min` });
      b.addEventListener('click', () => start(i + 1));
      return b;
    }));
  }

  function drawSheet() {
    const w = bodyWords(view, picked);
    $('body-fig').innerHTML = bodySvg(view, { side, picked: AREAS[picked] ? picked : null });
    for (const a of Object.keys(AREAS)) {
      $(`body-${a}`).setAttribute('aria-pressed', String(a === picked));
      $(`body-${a}`).dataset.nudge = String(a === view.nudge);
    }
    $('body-turn').textContent = side === 'behind' ? 'Turn to front' : 'Turn to back';
    $('body-pick').textContent = picked ? w.title : 'Tap the body or a name';
    $('body-line').textContent = picked ? w.line : '';
    drawLifts();
  }

  function pick(area) {
    picked = area;
    side = sideFor(area, side);
    drawSheet();
  }

  function open() {
    view = read();
    picked = view.nudge;
    side = sideFor(picked);
    drawSheet();
    $('body').hidden = false;
    $('pick').hidden = true;
    globalThis.scrollTo?.(0, 0);
  }

  $('body-row').addEventListener('click', open);
  $('body-close').addEventListener('click', () => { $('body').hidden = true; $('pick').hidden = false; });
  $('body-fig').addEventListener('click', (e) => pick(areaUnder(e, $('body-fig'), side)));
  $('body-turn').addEventListener('click', () => { side = side === 'behind' ? 'front' : 'behind'; drawSheet(); });
  for (const a of Object.keys(AREAS)) $(`body-${a}`).addEventListener('click', () => pick(a));
  return { draw };
}

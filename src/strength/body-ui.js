/**
 * The body map on the lifting page: a row under the week that opens a sheet with the map (body-map.js), a text button
 * for each area (the owner found those solid), a line from each name to its part, and the picked area's lifts to start: one, the
 * other, or both. One area at a time, on purpose: "We can
 * favor simplicity first" (Dec 22). Starting hands main.js a workout; the coach runs it like any other.
 */
import { bodyView, bodyWords, areaWorkout, areaChoices, areaWeek, AREAS } from './areas.js';
import { bodySvg, areaAt, sideFor, showsOn, BOX } from './body-map.js';
import { cardSvg, repBox } from './card.js';
import { moveFor } from './technique.js';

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

  function start(choice) {
    $('body').hidden = true;
    onStart(areaWorkout(view, picked, choice));
  }

  /** What a pick can start: a card a lift, the whole of it the button, and both under them. */
  function choice(c, i) {
    const move = c.items.length === 1 ? moveFor(c.items[0].ex) : null;
    const b = c.items.length > 1 ? el('button', { type: 'button', className: 'st-ghost st-bm-both', textContent: c.go })
      : el('button', { type: 'button', className: 'st-bm-card' },
        el('span', { className: 'st-bm-pic', innerHTML: move ? cardSvg(move, 1, { mode: 'demo', clean: true, box: repBox(move) }) : '' }), el('b', { textContent: c.name }), el('span', { className: `st-bm-start${i ? '' : ' st-first'}`, textContent: c.go }));
    b.addEventListener('click', () => start(c));
    return b;
  }

  /** Before a pick: how much of its week each part has had. A row picks its part, as its name does. */
  function weekRow(w) {
    const bar = el('i');
    bar.style?.setProperty('--share', String(w.share));
    const b = el('button', { type: 'button', className: 'st-bm-share' }, el('b', { textContent: w.name }), bar, el('span', { textContent: w.text }));
    b.addEventListener('click', () => pick(w.area));
    return b;
  }

  function drawSheet() {
    const w = bodyWords(view, picked);
    $('body-fig').innerHTML = bodySvg(view, { side, picked: AREAS[picked] ? picked : null, named: true });
    for (const a of Object.keys(AREAS)) {
      $(`body-${a}`).setAttribute('aria-pressed', String(a === picked));
      $(`body-${a}`).dataset.far = String(!showsOn(a, side)); // on the side turned away: the name says so (body.css)
    }
    $('body-pick').textContent = picked ? w.title : 'Pick a part';
    $('body-line').textContent = picked ? w.line : 'Planned sets done in the last 7 days:';
    $('body-go').replaceChildren(...(picked ? areaChoices(view, picked).map(choice) : areaWeek(view).map(weekRow)));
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

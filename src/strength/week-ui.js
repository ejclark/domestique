/**
 * The week on its own screen (strength.html#week) and as the strip on the start screen: a card a day with the lift it opens
 * with, a day off kept narrow, a missed one struck through beside the day it moved to. A tap puts that workout behind Start;
 * it starts nothing. Words: week-view.js. Also the way a screen of this kind opens and closes, which Plan settings shares.
 */
import { cardSvg, repBox } from './card.js';
import { moveFor } from './technique.js';

const $ = (id) => document.getElementById(id);
export const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter((k) => k != null));
  return n;
};

/**
 * A screen opened from the start screen, with its own place in the address, so the browser's Back closes it and it can be bookmarked.
 * @param {{id: string, hash: string, from: string[], canOpen: () => boolean, onChange: () => void}} o from: the buttons that open it
 */
export function wireSheet({ id, hash, from, canOpen, onChange }) {
  let pushed = false;
  let top = 0; // where the start screen was
  const sheet = $(id);
  function show() {
    if (!canOpen() || !sheet.hidden) return;
    top = globalThis.scrollY ?? 0;
    for (const x of ['pick', 'body', 'tech', 'gear', 'summary', 'usual']) $(x).hidden = true;
    sheet.hidden = false;
    onChange();
    globalThis.scrollTo?.(0, 0);
  }
  function hide() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    if (globalThis.location && location.hash && location.hash !== hash) return; // on to another screen, which shows itself
    $('pick').hidden = false;
    onChange();
    globalThis.scrollTo?.(0, top);
    if (globalThis.history) history.scrollRestoration = 'auto';
  }
  const look = () => (!globalThis.location ? undefined : location.hash === hash ? show() : hide());
  function open() {
    if (!globalThis.location || location.hash === hash) return show();
    pushed = true;
    history.scrollRestoration = 'manual'; // where the start screen comes back to is ours to say (hide)
    location.hash = hash; // hashchange shows it
  }
  /** @param {{up?: boolean}} [o] up: to the top of the start screen, where Start is */
  function close({ up = false } = {}) {
    if (sheet.hidden) return;
    if (up) top = 0;
    if (pushed) { pushed = false; return void history.back(); } // hashchange hides it
    globalThis.history?.replaceState?.(null, '', `${location.pathname}${location.search}`);
    hide();
  }
  for (const b of from) $(b).addEventListener('click', open);
  $(`${id.replace('-panel', '')}-close`).addEventListener('click', () => close());
  globalThis.addEventListener?.('hashchange', look);
  return { look, close };
}

/** A lift as a small still, halfway through its rep, where each looks most like itself: no words or arrows (too small to read), standing on the floor of its box. */
export function stillOf(ex, className) {
  const move = moveFor(ex);
  const svg = move ? cardSvg(move, 0.5, { mode: 'demo', clean: true, box: repBox(move) }).replace(/<text.*?<\/text>/gs, '').replace('<svg ', '<svg preserveAspectRatio="xMidYMax" ') : '';
  return el('span', { className, innerHTML: svg });
}
const words = (className, textContent) => (textContent ? el('span', { className, textContent }) : null);

/** One column: a card to press, or a day with nothing to press. */
function column(c, onPick, pictures) {
  const press = ['day', 'extra'].includes(c.kind);
  const n = el(press ? 'button' : 'span', { className: 'st-wk' },
    words('st-wk-when', c.when), words('st-wk-state', c.state), words('st-wk-name', c.name),
    press && pictures ? stillOf(c.ex, 'st-wk-pic') : null,
    c.lifts ? el('span', { className: 'st-wk-lifts' }, ...c.lifts.map((l) => el('span', { textContent: l }))) : null,
    words('st-wk-line', c.line), words('st-wk-min', c.minutes), words('st-wk-act', c.act));
  Object.assign(n.dataset, { kind: c.kind, done: String(Boolean(c.done || c.kind === 'did')), now: String(Boolean(c.now)) });
  if (!press) return n;
  n.type = 'button';
  n.setAttribute('aria-pressed', String(c.on));
  n.addEventListener('click', () => onPick(c.id));
  return n;
}

/** The week's screen. The drawings wait until somebody looks. @param {object} w render.js programView().weekScreen @param {(id: string) => void} onPick */
export function drawWeek(w, onPick) {
  const pictures = !$('week-panel').hidden;
  $('week-title').textContent = w.title;
  $('week-line').textContent = w.sub;
  Object.assign($('week').dataset, { calendar: String(w.calendar), narrow: String(w.columns.filter((c) => c.kind === 'day').length > 4) });
  $('week').replaceChildren(...w.columns.map((c) => column(c, onPick, pictures)), el('span', { className: 'st-wk-break' }), el('span', { className: 'st-sub st-wk-outside', textContent: w.outside }), ...w.extras.map((x) => column(x, onPick, pictures)));
  $('week-rule').textContent = w.rule;
  $('week-change').textContent = w.change;
}

/** The week at a glance on the start screen: seven cells, today outlined, a missed day struck through (week-plan.js). A press opens the week. */
export function drawStrip(strip) {
  $('strip').hidden = !strip.length;
  $('strip').replaceChildren(...strip.map((c) => {
    const n = el('span', { className: 'st-day' }, el('b', { textContent: c.state === 'done' ? `${c.day} ✓` : c.day }), el('span', { textContent: c.half || 'Rest' }));
    n.dataset.state = c.state;
    if (c.today) n.dataset.today = 'true';
    return n;
  }));
  $('strip').setAttribute('aria-label', `See the week. ${strip.map((c) => `${c.day}${c.today ? ', today' : ''}: ${{ open: 'nothing planned', done: `${c.name} done`, missed: `${c.name} missed`, plan: c.name }[c.state]}`).join(', ')}`);
}

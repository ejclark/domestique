/**
 * Your gear (strength.html#gear): what they have, on one screen. Tick a piece, change its weights, or say it in your own words; before
 * anything moves, the foot of the screen shows what it does to the lifts, for today or from now on, and one press does it. Under the
 * list, the cards that name each part (gear.js), of the pieces they have. Words and rules: kit.js, gear-words.js, gear-change.js.
 */
import { gearDescribe, gearSvg, gearView, cardsFor } from './gear.js';
import { PIECES, changed, changeWords, haveWords, justToday, partOf, plateWords, sameKit, usesPlates } from './kit.js';
import { gearIn } from './gear-words.js';
import { byReason, changesPlan, comesIn, effectOf, headline, leanWords, lines } from './gear-change.js';
import { el, wireSheet } from './week-ui.js';

const $ = (id) => document.getElementById(id);
const FIELD = { dumbbells: 'dbWeights', lightdb: 'fixed', plates: 'plates', bands: 'bandSet' };
/** What to call one more of them, in its box. */
const ASK = { dumbbells: 'Another setting, lb', lightdb: 'Another pair, lb', plates: 'Another pair of plates, lb', ezbar: 'What the bar weighs, lb' };
/** So long the last change is still named at the top, with its way back. Closed and opened again, it was gone (Dec 31). */
const BACK_MS = 14 * 864e5;
const HINTS = ['no bench today', 'I got 60 lb dumbbells', 'the leg curl broke'];
export const NOT_A_CHANGE = 'I didn’t get a change of gear from that. Try “no bench today” or “I got 60 lb dumbbells”.';
function button(className, text, onPress, { key, ...more } = {}) {
  const b = Object.assign(el('button', { type: 'button', className, textContent: text }), more);
  b.addEventListener('click', onPress);
  b.dataset.key = key ?? more.ariaLabel ?? text;
  return b;
}

/** More lifts than this that only move to a near weight are folded away: they stay, and the count says so. */
const FOLD = 2;
const row = (l) => el('li', { className: 'st-gc-what' }, ...(l.out ? [el('s', { textContent: l.out }), l.in ? ' → ' : ''] : []), l.in ? el('b', { textContent: l.in }) : null, l.load ? el('span', { textContent: ` ${l.was ? `${l.was} → ` : ''}${l.load}` }) : null);
/** The changes in the plan, by reason, each reason said once. @param {ReturnType<typeof effectOf>} e */
export function changeRows(e) {
  return byReason(e).map(({ why, kind, rows }) => {
    const list = el('ul', { className: 'st-gc' }, ...rows.map(row));
    if (kind === 'load' && rows.length > FOLD) return el('details', { className: 'st-gc-group' }, el('summary', { textContent: `${rows.length} lifts stay, at the nearest weight you have` }), list);
    return el('div', { className: 'st-gc-group' }, el('small', { textContent: `${why[0].toUpperCase()}${why.slice(1)}` }), list);
  });
}

/**
 * @param {{store: import('./store.js').StrengthStore, plan: () => {s: object, today: string}, canOpen: () => boolean, onChange: () => void, onFirst?: () => void}} o
 *   plan: the plan's state for effectOf, and the day that stands for today
 */
export function wireGear({ store, plan, canOpen, onChange, onFirst = () => {} }) {
  let next = null; // the gear as they are making it, until it is saved
  let when = null; // 'today' or 'always', once they said which
  let open = null; // the piece whose weights are open
  let note = '';
  const now = () => next ?? store.kit;
  const put = (kit, scope = when) => { next = sameKit(kit, store.kit) ? null : kit; when = next ? scope : null; note = ''; draw(); };
  const change = (...c) => put(changed(now(), c));

  /** Its weights, each a press to take out, and a box for another. */
  function weights(id) {
    const own = id === 'ezbar' ? [] : now()[FIELD[id]] ?? [];
    const add = el('form', { className: 'st-gear-add' });
    const box = el('input', { type: 'number', inputMode: 'decimal', min: '0.5', max: '200', step: '0.5', name: 'lb', required: true });
    if (id === 'ezbar') box.value = now().ezBar ?? 20;
    add.append(el('label', {}, el('span', { textContent: ASK[id] }), box), el('button', { textContent: id === 'ezbar' ? 'Set' : 'Add' }));
    add.addEventListener('submit', (ev) => { ev.preventDefault(); const lb = Number(box.value); if (lb > 0) change(id === 'ezbar' ? { id, set: [lb] } : { id, add: [lb] }); });
    const chips = id === 'bands'
      ? [[1, 'medium'], [2, 'heavy']].map(([b, name]) => { const on = own.includes(b); return button('st-ghost', name, () => change({ id, [on ? 'drop' : 'add']: [b] }), { ariaPressed: String(on) }); })
      : own.map((lb) => button('st-ghost st-gear-lb', `${lb} ×`, () => change({ id, drop: [lb] }), { ariaLabel: `Take out ${lb} lb` }));
    return el('div', { className: 'st-gear-more' },
      chips.length ? el('div', { className: 'st-gear-chips' }, ...chips) : null,
      id === 'bands' ? null : add,
      id === 'ezbar' ? el('p', { className: 'st-sub', textContent: 'EZ bars run from 16 to 35 lb. Put yours on a bathroom scale.' }) : null);
  }
  function piece({ id, name, field, note: check }) {
    const kit = now(), on = id === 'plates' || Boolean(kit[id]);
    const more = id === 'plates' ? plateWords(kit.plates ?? []) : on ? haveWords(id, kit) : '';
    const part = [id, id === 'ezbar' ? 'ezBar' : FIELD[id]], isPart = (a, b) => part.some((k) => k in partOf(a, b));
    const words = [el('b', { textContent: name }), !next && isPart(store.data.kit, kit) ? el('em', { textContent: 'just today' }) : null, more && el('span', { textContent: more }), on && check && id === 'pullbar' && !store.kit.pullbar ? el('span', { textContent: check }) : null].filter(Boolean);
    const box = el('input', { type: 'checkbox', checked: on });
    box.dataset.key = id;
    box.addEventListener('change', () => change({ id, on: box.checked }));
    const has = on && (field || ['plates', 'bands', 'ezbar'].includes(id));
    const li = el('li', { className: 'st-gear-piece' }, id === 'plates' ? el('div', { className: 'st-switch' }, el('span', {}, ...words)) : el('label', { className: 'st-switch' }, box, el('span', {}, ...words)),
      has ? button('st-ghost', open === id ? 'Hide' : 'Change', () => { open = open === id ? null : id; draw(); }, { ariaExpanded: String(open === id), ariaLabel: `${open === id ? 'Hide' : 'Change'} ${name.toLowerCase()}`, key: `weights-${id}` }) : null,
      has && open === id ? weights(id) : null);
    li.dataset.piece = id;
    li.dataset.new = String(isPart(store.kit, kit));
    return li;
  }

  /** What it would do, and the press that does it. */
  function foot() {
    const { s, today } = plan();
    const both = { today: effectOf(s, store.kit, next, { day: today }), always: effectOf(s, store.data.kit, next) };
    const pick = (id, name) => {
      const e = both[id], n = lines(e).length;
      const b = button('', '', () => { when = id; draw(); });
      b.append(el('b', { textContent: name }), el('span', { textContent: changesPlan(e) ? `${n} change${n === 1 ? '' : 's'} to your lifts` : 'your lifts stay' }));
      b.dataset.key = id;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(when === id));
      return b;
    };
    const ask = el('div', { className: 'st-seg' }, pick('today', 'Just today'), pick('always', 'Until I change it'));
    ask.setAttribute('role', 'radiogroup');
    ask.setAttribute('aria-label', 'For how long');
    const e = when && both[when];
        const small = e ? [leanWords(e), changesPlan(e) ? '' : comesIn(store.kit, next), lines(e).some((l) => l.load.startsWith('about')) ? '“About” is a first guess: you haven’t done that lift yet.' : '',
      when === 'today' ? 'Tomorrow your plan is as it was.' : e.swaps.some((x) => x.out) ? 'Your numbers for the lifts that go out are kept. Tick it again and they are back.' : ''] : [];
    return [
      el('p', { className: 'st-gear-diff', textContent: `${changeWords(store.kit, next).join('. ')}.` }), ask,
      ...(e ? [el('p', { className: 'st-gc-head', textContent: headline(e) }), ...changeRows(e), ...small.filter(Boolean).map((textContent) => el('p', { className: 'st-sub', textContent }))] : []),
      el('div', { className: 'st-gear-do' }, button('st-ghost', 'Never mind', () => { note = ''; next = when = null; draw(); }), button('st-primary', when === 'today' ? 'Do it, just today' : when ? 'Do it, until I change it' : 'Pick one above', save, { disabled: !when })),
    ].filter(Boolean);
  }
  function save() {
    store.setGear(next, { today: when === 'today' });
    const said = changeWords(store.data.gearWas.kit, next).join('. ');
    note = `Saved${when === 'today' ? ' for today' : ''}: ${said}.${when === 'today' ? ' Tomorrow your plan is as it was.' : ''}`;
    next = when = open = null;
    onChange();
    draw();
    globalThis.scrollTo?.(0, 0);
  }
  /** What stands now, or what was just done, with the way back. */
  function line() {
    const away = store.away();
    const was = store.data.gearWas, last = was && Date.now() - was.at < BACK_MS ? changeWords(was.kit, store.data.kit).join('. ') : '';
    const words = note || (away ? `${justToday(store.data.kit, store.kit)}. Tomorrow your plan is as it was.` : last ? `Last change: ${last[0].toLowerCase()}${last.slice(1)}.` : 'Your plan uses what is ticked.');
    $('gear-now').replaceChildren(el('span', { textContent: words }), ...(was && !next && (note.startsWith('Saved') || (!note && (away || last))) ? [button('st-ghost', 'Undo', () => { store.undoGear(); note = 'Put back as it was.'; onChange(); draw(); })] : []));
  }
  /** Drawn anew at each press; what was pressed keeps its place, for whoever goes by key (ADR 0139), and where it is gone, the line that says what stands now has it. */
  function draw() {
    const had = document.activeElement, key = $('gear').contains?.(had) ? had.dataset?.key : null;
    drawAll();
    if (key) ([...document.querySelectorAll('#gear [data-key]')].find((n) => n.dataset.key === key && !n.disabled) ?? $('gear-now')).focus({ preventScroll: true });
  }
  function drawAll() {
    line();
    const rows = PIECES.flatMap((p) => (p.id === 'legcurl' && usesPlates(now()) ? [p, { id: 'plates', name: 'Plates', field: 'plates' }] : [p]));
    $('gear-list').replaceChildren(...rows.map(piece));
    $('gear-foot').replaceChildren(...(next ? foot() : []));
    $('gear-foot').hidden = !next;
    const vm = gearView(store.kit);
    $('gear-meta').textContent = vm.meta;
    $('gear-cards').replaceChildren(...cardsFor(store.kit).map((g) => {
      const node = el('div', { className: 'st-tech-card', innerHTML: gearSvg(g) });
      node.dataset.gear = g.id;
      node.title = gearDescribe(g);
      return node;
    }));
    $('gear-steps').replaceChildren(...vm.steps.map((s) => el('li', {}, el('b', { textContent: s.label }), el('span', { textContent: ` ${s.text}` }))));
  }

  /** A change in their own words: the same draft a tap makes, shown before it is done. @param {string} text */
  function said(text) {
    const g = gearIn(text, now());
    if (!g) note = NOT_A_CHANGE;
    else if (g.unknown) note = `No lift here uses a ${g.unknown} yet, so your plan stays as it is.`;
    else if (!g.changes.length) note = 'You have that already.';
    else { put(changed(now(), g.changes), g.scope ?? when); $('gear-words').value = ''; return; }
    draw();
  }
  $('gear-say').addEventListener('submit', (ev) => { ev.preventDefault(); if ($('gear-words').value.trim()) said($('gear-words').value); });
  $('gear-words').placeholder = `Like: ${HINTS[0]}`;
  $('gear-row').addEventListener('click', onFirst);
  wireSheet({ id: 'gear', hash: '#gear', from: ['gear-row', 'gear-later', 'gear-set'], close: ['gear-close', 'gear-done'], canOpen, onShow: draw, onHide: () => { next = when = open = null; note = ''; } });
  return { said, draw };
}

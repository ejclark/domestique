/**
 * Your gear (strength.html#gear): what they have, on one screen. Tick a piece, change its weights, or say it in your own words; before
 * anything moves, the foot of the screen shows what it does to the lifts, for today or from now on, and one press does it. Under the
 * list, the cards that name each part (gear.ts), of the pieces they have. Words and rules: kit.ts, gear-words.ts, gear-change.ts.
 */
import { gearDescribe, gearSvg, gearView, cardsFor } from './gear.ts';
import { PIECES, changed, changeWords, haveWords, justToday, partOf, plateWords, sameKit, usesPlates } from './kit.ts';
import type { Change } from './kit.ts';
import { gearIn } from './gear-words.ts';
import { byReason, changesPlan, comesIn, effectOf, headline, leanWords, lines } from './gear-change.ts';
import { actionNode } from '../kit/press/button.ts';
import { tickNode } from '../kit/switch/switch.ts';
import { hear, say } from '../kit/say/said.ts';
import { numberNode } from '../kit/number/number.ts';
import { optionNodes } from '../kit/pick/pick.ts';
import { el, wireSheet } from './week-ui.ts';

const $ = (id) => document.getElementById(id);
const FIELD = { dumbbells: 'dbWeights', lightdb: 'fixed', plates: 'plates', bands: 'bandSet' };
/** What to call one more of them, in its box. */
const ASK = { dumbbells: 'Another setting, lb', lightdb: 'Another pair, lb', plates: 'Another pair of plates, lb', ezbar: 'What the bar weighs, lb' };
/** So long the last change is still named at the top, with its way back. Closed and opened again, it was gone (Dec 31). */
const BACK_MS = 14 * 864e5;
export const NOT_A_CHANGE = 'I didn’t get a change of gear from that. Try “no bench today” or “I got 60 lb dumbbells”.';
/** A plain press; `key` is what it is found by after the screen is drawn anew. */
function button(look: string, words: string, does: 'open'|'save'|'undo'|'discard', onPress: () => void, { key = words, ...is }: Loose = {}) {
  const b = actionNode(words, { does, class: look, 'data-key': key, ...is });
  b.addEventListener('click', onPress);
  return b;
}

/** More lifts than this that only move to a near weight are folded away: they stay, and the count says so. */
const FOLD = 2;
const row = (l) => el('li', { className: 'st-gc-what' }, ...(l.out ? [el('s', { textContent: l.out }), l.in ? ' → ' : ''] : []), l.in ? el('b', { textContent: l.in }) : null, l.load ? el('span', { textContent: ` ${l.was ? `${l.was} → ` : ''}${l.load}` }) : null);
/** The changes in the plan, by reason, each reason said once. */
function changeRows(e: ReturnType<typeof effectOf>) {
  return byReason(e).map(({ why, kind, rows }) => {
    const list = el('ul', { className: 'st-gc' }, ...rows.map(row));
    if (kind === 'load' && rows.length > FOLD) return el('details', { className: 'st-gc-group' }, el('summary', { textContent: `${rows.length} lifts stay, at the nearest weight you have` }), list);
    return el('div', { className: 'st-gc-group' }, el('small', { textContent: `${why[0].toUpperCase()}${why.slice(1)}` }), list);
  });
}

/** Its weights, each a tick to take out, and a box for another. */
function weights(id: string, kit: Loose, change: (c: Change) => void) {
  const bar = id === 'ezbar', own = bar ? [] : kit[FIELD[id]] ?? [];
  const kinds = id === 'bands' ? [[1, 'medium'], [2, 'heavy']] : own.map((lb) => [lb, String(lb)]);
  const chips = optionNodes({ name: `gear-${id}`, many: true, now: own, look: 'st-gear-lb' }, kinds.map(([value, words]) => ({ value, words, named: id === 'bands' ? `${words} band` : `${words} lb`, 'data-key': `${id}-${value}` })));
  chips.forEach((c, k) => c.control.addEventListener('change', () => change({ id, [c.control.checked ? 'add' : 'drop']: [kinds[k][0]] })));
  return el('div', { className: 'st-gear-more' }, chips.length ? el('div', { className: 'st-gear-chips' }, ...chips) : null, id === 'bands' ? null : another(id, bar ? { min: 5, max: 60, value: kit.ezBar ?? 20 } : { min: 0.5, max: 200 }, (lb) => change(bar ? { id, set: [lb] } : { id, add: [lb] })),
    bar ? el('p', { className: 'st-sub', textContent: 'EZ bars run from 16 to 35 lb. Put yours on a bathroom scale.' }) : null);
}
/** The box for one more, and its press. */
function another(id: string, limits: {min: number, max: number, value?: number}, onAdd: (lb: number) => void) {
  const form = el('form', { className: 'st-gear-add' }), box = numberNode([el('span', { textContent: ASK[id] })], { ...limits, step: 0.5, name: 'lb' });
  form.append(box, actionNode(id === 'ezbar' ? 'Set' : 'Add', { does: 'run', type: 'submit', class: 'st-ghost', 'data-key': `add-${id}` }));
  form.addEventListener('submit', (ev) => { ev.preventDefault(); const lb = Number(box.control.value); if (lb > 0) onAdd(lb); });
  return form;
}
type Piece = {id: string, name: string, field?: string, note?: string};
/** A piece's own words: its name, whether that is just today, what there is of it, and what to check before it is used. */
function pieceWords({ id, name, note }: Piece, kit: Loose, { away, fresh }: {away: boolean, fresh: boolean}) {
  const on = id === 'plates' || Boolean(kit[id]), more = id === 'plates' ? plateWords(kit.plates ?? []) : on ? haveWords(id, kit) : '';
  return el('span', {}, el('b', { textContent: name }), ...(away ? [el('em', { textContent: 'just today' })] : []), ...[more, on && fresh ? note : ''].filter(Boolean).map((textContent) => el('span', { textContent })));
}

const counted = (e) => { const n = lines(e).length; return changesPlan(e) ? `${n} change${n === 1 ? '' : 's'} to your lifts` : 'your lifts stay'; };
/** What stands small under the changes: what to lean on, when new weights come in, what a guess is, and the way back. */
function smallPrint(e: ReturnType<typeof effectOf>, from: Loose, to: Loose): string[] {
  const back = e.day ? 'Tomorrow your plan is as it was.' : e.swaps.some((x) => x.out) ? 'Your numbers for the lifts that go out are kept. Tick it again and they are back.' : '';
  return [leanWords(e), changesPlan(e) ? '' : comesIn(from, to), lines(e).some((l) => l.load.startsWith('about')) ? '“About” is a first guess: you haven’t done that lift yet.' : '', back].filter(Boolean);
}
const DO = { today: 'Do it, just today', always: 'Do it, until I change it' };
const TOMORROW = ' Tomorrow your plan is as it was.';
/** Why words of theirs change nothing. */
const noChange = (g) => (!g ? NOT_A_CHANGE : g.unknown ? `No lift here uses a ${g.unknown} yet, so your plan stays as it is.` : g.changes.length ? '' : 'You have that already.');

type Wires = {store: import('./store.ts').StrengthStore, plan: () => {s: Loose, today: string}, onChange: () => void};
/** The sheet while it is open: the gear as they are making it, until it is saved. */
class GearSheet {
  store: Wires['store'];
  plan: Wires['plan'];
  onChange: Wires['onChange'];
  next = null; // the gear as they are making it, or null
  when = null; // 'today' or 'always', once they said which
  open = null; // the piece whose weights are open
  note = '';
  constructor({ store, plan, onChange }: Wires) { Object.assign(this, { store, plan, onChange }); }
  now() { return this.next ?? this.store.kit; }
  put(kit, scope = this.when) {
    this.next = sameKit(kit, this.store.kit) ? null : kit;
    this.when = this.next ? scope : null;
    this.note = '';
    this.draw();
  }
  change = (c: Change) => this.put(changed(this.now(), [c]));
  /** Back to what is saved. */
  drop(note = '') { this.next = this.when = this.open = null; this.note = note; }

  piece(p: Piece) {
    const { id } = p, kit = this.now(), on = id === 'plates' || Boolean(kit[id]), shows = this.open === id;
    const part = [id, id === 'ezbar' ? 'ezBar' : FIELD[id]], isPart = (a, b) => part.some((k) => k in partOf(a, b));
    const words = pieceWords(p, kit, { away: !this.next && isPart(this.store.data.kit, kit), fresh: id === 'pullbar' && !this.store.kit.pullbar });
    const box = id === 'plates' ? el('div', {}, words) : tickNode(['', words], { on, 'data-key': id });
    box.control?.addEventListener('change', () => this.change({ id, on: box.control.checked }));
    const has = on && (p.field || ['bands', 'ezbar'].includes(id));
    const li = el('li', { className: 'st-gear-piece' }, box,
      has ? button('st-ghost', shows ? 'Hide' : 'Change', 'open', () => { this.open = shows ? null : id; this.draw(); }, { open: shows, about: ` ${p.name.toLowerCase()}`, key: `weights-${id}` }) : null,
      has && shows ? weights(id, kit, this.change) : null);
    li.dataset.piece = id;
    li.dataset.new = String(isPart(this.store.kit, kit));
    return li;
  }

  /** What it would do, and the press that does it. */
  foot() {
    const { s, today } = this.plan(), from = this.store.kit, { next, when } = this;
    const both = { today: effectOf(s, from, next, { day: today }), always: effectOf(s, this.store.data.kit, next) }, e = when && both[when];
    const faces = optionNodes({ name: 'gear-when', now: when }, [['today', 'Just today'], ['always', 'Until I change it']].map(([value, name]) => ({ value, 'data-key': value, words: [el('b', { textContent: name }), el('span', { textContent: counted(both[value]) })] })));
    faces.forEach((f, k) => f.control.addEventListener('click', () => { this.when = ['today', 'always'][k]; this.draw(); }));
    const ask = el('div', { className: 'st-seg' }, ...faces);
    ask.setAttribute('role', 'radiogroup');
    ask.setAttribute('aria-label', 'For how long');
    hear(`${changeWords(from, next).join('. ')}. ${e ? headline(e) : 'For how long?'}`);
    return [el('p', { className: 'st-gear-diff', textContent: `${changeWords(from, next).join('. ')}.` }), ask,
      ...(e ? [el('p', { className: 'st-gc-head', textContent: headline(e) }), ...changeRows(e), ...smallPrint(e, from, next).map((textContent) => el('p', { className: 'st-sub', textContent }))] : []),
      el('div', { className: 'st-gear-do' }, button('st-ghost', 'Never mind', 'discard', () => { this.drop(); this.draw(); }), button('st-primary', DO[when] ?? 'Pick one above', 'save', () => this.save(), { disabled: !when }))];
  }
  save() {
    const today = this.when === 'today';
    this.store.setGear(this.next, { today });
    this.drop(`Saved${today ? ' for today' : ''}: ${changeWords(this.store.data.gearWas.kit, this.next).join('. ')}.${today ? TOMORROW : ''}`);
    this.onChange();
    this.draw();
    globalThis.scrollTo?.(0, 0);
  }
  undo() { this.store.undoGear(); this.note = 'Put back as it was.'; this.onChange(); this.draw(); }
  /** What stands now, or what was just done, with the way back. */
  line() {
    const { store, note } = this, was = store.data.gearWas;
    const last = was && Date.now() - was.at < BACK_MS ? changeWords(was.kit, store.data.kit).join('. ') : '';
    const stands = store.away() ? `${justToday(store.data.kit, store.kit)}.${TOMORROW}` : last && `Last change: ${last[0].toLowerCase()}${last.slice(1)}.`;
    const back = was && !this.next && (note ? note.startsWith('Saved') : stands);
    say($('gear-stands'), note || stands || 'Your plan uses what is ticked.');
    $('gear-undo').replaceChildren(...(back ? [button('st-ghost', 'Undo', 'undo', () => this.undo())] : []));
  }
  /** Drawn anew at each press; what was pressed keeps its place, for whoever goes by key (ADR 0139), and where it is gone, the line that says what stands now has it. */
  draw() {
    const had = document.activeElement as HTMLElement, key = $('gear').contains?.(had) ? had.dataset?.key : null;
    this.line();
    const rows: Piece[] = PIECES.flatMap((p) => (p.id === 'legcurl' && usesPlates(this.now()) ? [p, { id: 'plates', name: 'Plates', field: 'plates' }] : [p]));
    $('gear-list').replaceChildren(...rows.map((p) => this.piece(p)));
    $('gear-foot').replaceChildren(...(this.next ? this.foot() : []));
    $('gear-foot').hidden = !this.next;
    drawCards(this.store.kit);
    if (key) ([...document.querySelectorAll('#gear [data-key]')].find((n: any) => n.dataset.key === key && !n.disabled) as HTMLElement ?? $('gear-now')).focus({ preventScroll: true });
  }
  /** A change in their own words: the same draft a tap makes, shown before it is done. */
  said(text: string) {
    const g = gearIn(text, this.now()), no = noChange(g);
    if (no) { this.note = no; return this.draw(); }
    this.put(changed(this.now(), g.changes), g.scope ?? this.when);
    $('gear-words').value = '';
  }
}
/** The cards that name each part, of the pieces they have. */
function drawCards(kit: Loose) {
  const vm = gearView(kit);
  $('gear-meta').textContent = vm.meta;
  $('gear-cards').replaceChildren(...cardsFor(kit).map((g) => {
    const node = el('div', { className: 'st-tech-card', innerHTML: gearSvg(g) });
    node.dataset.gear = g.id;
    node.title = gearDescribe(g);
    return node;
  }));
  $('gear-steps').replaceChildren(...vm.steps.map((s) => el('li', {}, el('b', { textContent: s.label }), el('span', { textContent: ` ${s.text}` }))));
}

/**
 * @param o
 *   plan: the plan's state for effectOf, and the day that stands for today
 */
export function wireGear({ canOpen, onFirst = () => {}, ...wires }: Wires & {canOpen: () => boolean, onFirst?: () => void}) {
  const sheet = new GearSheet(wires);
  $('gear-say').addEventListener('submit', (ev) => { ev.preventDefault(); if ($('gear-words').value.trim()) sheet.said($('gear-words').value); });
  $('gear-words').placeholder = 'Like: no bench today';
  $('gear-row').addEventListener('click', onFirst);
  wireSheet({ id: 'gear', hash: '#gear', from: ['gear-row'], close: ['gear-close', 'gear-done'], canOpen, onShow: () => sheet.draw(), onHide: () => sheet.drop() });
}

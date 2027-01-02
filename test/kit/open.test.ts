/** Open and close (src/kit/open, ADR 0146): a box and a panel keep their rules. A real browser is asked in tools/e2e/opens.mts. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { box, panel, redraw } from '../../src/kit/open/open.ts';
import { fakeDoc, tapBeside } from '../../tools/evals/fake-dom.mts';
import { madeUp } from '../../tools/types/made-up.mts';

const at = (x, y) => ({ clientX: x, clientY: y });
function aBox(o = {}) {
  const doc = fakeDoc({ dialogs: ['b'] }), dialog = doc.getElementById('b'), said = [];
  return { doc, dialog, said, b: box(dialog, { track: { open: () => said.push('open'), close: (why) => said.push(why) }, ...o }) };
}

test('a box says why it went, whoever shut it, and an old reason never goes with the next one', () => {
  const { dialog, said, b } = aBox();
  b.open(); b.open(); dialog.pressEscape();
  b.open(); b.because('close-button'); dialog.close();
  b.open(); b.because('completed'); b.close('close-button'); b.close('completed');
  b.open(); dialog.close();
  assert.deepEqual(said, ['open', 'escape', 'open', 'close-button', 'open', 'close-button', 'open', 'programmatic']);
  assert.equal(b.isOpen, false);
});

test('a tap beside it shuts it only where that loses nothing, and only when it began there', () => {
  const plain = aBox(); plain.b.open(); tapBeside(plain.dialog); assert.equal(plain.b.isOpen, true, 'not asked for');
  const { dialog, b, said } = aBox({ beside: true }), edge = dialog.getBoundingClientRect();
  b.open();
  const send = (type, p, target = dialog) => dialog.dispatchEvent({ type, target, ...p });
  send('pointerdown', at(200, 500), {}); send('click', at(200, 40)); assert.equal(b.isOpen, true, 'a drag that slipped off');
  send('pointerdown', at(200, 40)); send('click', at(200, 500)); assert.equal(b.isOpen, true, 'and one that came in');
  for (const p of [at(edge.left, edge.top), at(edge.right, edge.bottom)]) { send('pointerdown', p); send('click', p); assert.equal(b.isOpen, true, 'its own edge'); }
  for (const p of [at(-1, 400), at(401, 400), at(200, 299), at(200, 801)]) { b.open(); send('pointerdown', p); send('click', p); assert.equal(b.isOpen, false, JSON.stringify(p)); }
  assert.ok(said.filter((s) => s !== 'open').every((s) => s === 'backdrop'));
});

test('what has to stop with a box stops however it is shut; with its opener gone the place goes where it was told', () => {
  let stopped = 0; const place = []; const { doc, dialog, b } = aBox({ onShut: () => { stopped += 1; }, back: () => ({ focus: () => place.push('back') }) });
  b.open(); dialog.pressEscape(); b.open(); b.close('close-button');
  assert.deepEqual([stopped, place.length], [2, 2]);
  doc.activeElement = doc.getElementById('its opener'); b.open(); b.close('close-button');
  assert.equal(place.length, 2, 'the browser gave it back already');
  doc.activeElement = { in: dialog }; dialog.contains = (x) => x.in === dialog; b.open(); b.close('close-button'); assert.equal(place.length, 3, 'its own button has it while it slides out');
});

/** An element of that page: what was written on it, what it listens for, and whether it is seen. in: what it stands in. */
interface El extends HTMLElement { on: Record<string, () => void>; marks: Record<string, string>; seen: boolean; in?: El }
/** Just enough of a page for a panel. */
function aPage() {
  const heard = new Set<(e: object) => void>(), doc = { body: {}, activeElement: null as El | null, box: null as object | null, querySelector: () => doc.box, addEventListener: (_, f) => heard.add(f), removeEventListener: (_, f) => heard.delete(f) };
  const press = (key) => { const e = { key, defaultPrevented: false, preventDefault() { e.defaultPrevented = true; } }; for (const f of [...heard]) f(e); return e.defaultPrevented; };
  const el = (id: string): El => { const e: El = madeUp({ id, on: {}, marks: {}, seen: true, checkVisibility: () => e.seen, contains: (x: El) => x?.in === e, setAttribute: (k, v) => { e.marks[k] = v; }, addEventListener: (t, f: () => void) => { e.on[t] = f; }, focus: () => { doc.activeElement = e; } }); return e; };
  const pair = (id, o = {}) => { const btn = el(`${id}-b`), what = el(id), seen = []; return { btn, what, seen, p: panel(btn, what, madeUp({ show: (to) => { seen.push(to); what.seen = to; }, doc, ...o })) }; };
  return { doc, press, pair, el, heard };
}

test('a panel: the button says what stands, from the value that shows it', () => {
  const { pair } = aPage(), { btn, seen, p } = pair('list', { words: { open: ['Done', ', keep it'], shut: ['Change', ' it'] } });
  assert.deepEqual([btn.marks, btn.textContent, seen], [{ 'aria-controls': 'list', 'aria-expanded': 'false', 'aria-label': 'Change it' }, 'Change', []]);
  btn.on.click(); assert.deepEqual([btn.marks['aria-expanded'], btn.marks['aria-label'], btn.textContent, p.isOpen], ['true', 'Done, keep it', 'Done', true]);
  p.open(); btn.on.click(); p.close(); assert.deepEqual([seen, btn.marks['aria-expanded'], btn.textContent], [[true, false], 'false', 'Change']);
  assert.equal(pair('own', { press: false }).btn.on.click, undefined);
});

test('Escape shuts the newest panel, one at a time, and leaves it alone while a box stands over it', () => {
  const { pair, press, doc, heard } = aPage(), a = pair('a'), b = pair('b');
  assert.equal(press('Escape'), false, 'nothing is open');
  a.p.open(); b.p.open(); press('Enter'); assert.ok(a.p.isOpen && b.p.isOpen);
  doc.box = {}; press('Escape'); assert.ok(b.p.isOpen); doc.box = null;
  assert.equal(press('Escape'), true); assert.deepEqual([a.p.isOpen, b.p.isOpen], [true, false]);
  press('Escape'); assert.equal(a.p.isOpen, false); assert.equal(heard.size, 0);
  a.p.open(); b.p.open(); a.p.close(); press('Escape'); assert.equal(b.p.isOpen, false, 'the older one went first');
});

test('the place comes back to the button when it was in there and is gone with it, and only then', () => {
  const { pair, doc, el } = aPage(), { btn, what, p } = pair('a');
  p.open(); const inside = el('in'); inside.in = what; doc.activeElement = inside;
  p.close(); assert.equal(doc.activeElement, inside, 'still to be seen, like the workout that was picked');
  p.open(); inside.seen = true; inside.checkVisibility = () => what.seen; p.close(); assert.equal(doc.activeElement, btn);
  const far = el('far'); far.seen = false; p.open(); doc.activeElement = far; p.close(); assert.equal(doc.activeElement, far, 'not its own to move');
});

/** A thing on a screen that is drawn anew. words: of the line of a fold. */
type Drawn = { localName: string, id: string, dataset: {}, textContent: string, open?: boolean, words?: string, querySelector: () => { textContent: string } | null, focus: () => void };
test('a screen drawn anew keeps its folds and the place, by id or by what a thing is marked with, and nothing else opens', () => {
  const doc = { activeElement: null as Drawn | null }, node = (localName: string, o: Partial<Drawn> = {}): Drawn => ({ localName, id: '', dataset: {}, textContent: '', querySelector: () => (o.words ? { textContent: o.words } : null), focus() { doc.activeElement = this; }, ...o });
  const screen = () => [node('details', { words: 'What is copied' }), node('details', { words: 'Who sees it' }), node('details', { id: 'mine' }), node('summary', { textContent: 'What is copied' }), node('button', { dataset: { do: 'copy' } }), node('button', { dataset: { do: 'leave' } }), node('a', { textContent: 'More' }), node('a', { textContent: 'More' }), node('details', { words: 'Who sees it' })];
  const root = { ownerDocument: doc, nodes: screen(), contains: (x) => root.nodes.includes(x), querySelectorAll: (q) => root.nodes.filter((n) => (q === 'details[open]' ? n.localName === 'details' && n.open : n.localName === q)), set innerHTML(h) { root.nodes = screen(); (root as typeof root & { html?: string }).html = h; } };
  const standing = () => root.nodes.map((n) => Boolean(n.open));
  root.nodes[0].open = root.nodes[2].open = true; doc.activeElement = root.nodes[5];
  redraw(madeUp(root), 'new'); assert.deepEqual([(root as typeof root & { html?: string }).html, standing(), root.nodes.indexOf(doc.activeElement)], ['new', [true, false, true, false, false, false, false, false, false], 5]);
  doc.activeElement = root.nodes[3]; redraw(madeUp(root), 'again'); assert.equal(root.nodes.indexOf(doc.activeElement), 3, 'a fold\'s own line');
  doc.activeElement = root.nodes[7]; root.nodes[8].open = true; redraw(madeUp(root), 'twins'); assert.deepEqual([root.nodes.indexOf(doc.activeElement), root.nodes[1].open, root.nodes[8].open], [7, undefined, true], 'the second of two alike stays the second');
  redraw(madeUp(root), 'elsewhere', { place: false }); assert.equal(root.nodes.indexOf(doc.activeElement), -1, 'a new screen puts it at its title');
  root.nodes[4].textContent = 'Copied 3 times'; root.nodes[3].dataset = { n: 1 }; doc.activeElement = root.nodes[4]; redraw(madeUp(root), 'a count'); assert.equal(root.nodes.indexOf(doc.activeElement), 4, 'words that change on a button known by its mark');
  root.nodes[3].dataset = { n: 1 }; root.nodes.unshift(node('summary', { dataset: { n: 1 }, textContent: 'Another' })); doc.activeElement = root.nodes[4]; redraw(madeUp(root), 'folds'); assert.equal(root.nodes.includes(doc.activeElement), false, 'a fold that is gone hands its place to no other');
  const far = node('button'); doc.activeElement = far; redraw(madeUp(root), 'news'); assert.equal(doc.activeElement, far, 'never taken from somewhere else');
  const drawn: Loose = {}; redraw(madeUp(drawn), 'x'); assert.equal(drawn.innerHTML, 'x');
});

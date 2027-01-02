/** What the kit says (src/kit/say, ADR 0152): a line is seen and heard from one value, once; of the notes that come by themselves one shows, by one order. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { saidLine, saidNode, say, drawn, hear, GONE_MS, MEETS_MS } from '../../src/kit/say/said.ts';
import { notes, first, fits, ORDER, READ_MS, SLIP_MS } from '../../src/kit/say/notes.ts';
import { madeUp } from '../../tools/types/made-up.mts';

/** An element of that page: what was written on it, what listens to it, what it stands in, and how often its words were written. */
interface El extends HTMLElement { children: HTMLCollection & El[]; tag: string; attrs: Record<string, string>; on: { click?: ((e?: object) => void)[] }; up: El | null; textOwn: string; writes?: number; querySelectorAll(ask?: string): NodeListOf<Found> }
type Doc = { dialogs: El[], querySelectorAll: () => El[], createElement?: (tag: string) => El, body?: El };
/** Enough of a page to hear with: elements with children, attributes and a place in the tree. */
function page() {
  const doc: Doc = { dialogs: [], querySelectorAll: () => doc.dialogs };
  const el = (tag: string): El => {
    const e: El = madeUp({ tag, children: [], attrs: {}, dataset: {}, hidden: false, on: {}, up: null, textOwn: '', ownerDocument: doc,
      get textContent() { return e.textOwn + e.children.map((c) => c.textContent).join(''); }, set textContent(v) { e.textOwn = String(v); e.children = madeUp([]); e.writes = (e.writes ?? 0) + 1; },
      get id() { return e.attrs.id ?? ''; }, get className() { return e.attrs.class ?? ''; }, get ariaLive() { return e.attrs['aria-live']; },
      setAttribute: (k, v) => { e.attrs[k] = v; if (k.startsWith('data-')) e.dataset[k.slice(5)] = v; },
      append: (...c: El[]) => { for (const x of c) { x.up = e; e.children.push(x); } }, remove: () => { e.up.children = madeUp(e.up.children.filter((c) => c !== e)); },
      contains: (x) => x === e || e.children.some((c) => c.contains(x)), checkVisibility: () => !e.hidden && (e.up ? e.up.checkVisibility() : true),
      addEventListener: (k, f) => (e.on[k] ??= []).push(f), querySelectorAll: () => e.children.flatMap((c) => [...(c.dataset.said !== undefined ? [c] : []), ...c.querySelectorAll()]) });
    return e;
  };
  doc.createElement = el; doc.body = el('body');
  const time = { now: 0, due: [] }, later = (f, ms = 0) => time.due.push([time.now + ms, f]);
  const run = (ms) => { const end = time.now + ms; for (;;) { time.due.sort((a, b) => a[0] - b[0]); if (!time.due.length || time.due[0][0] > end) break; const [at, f] = time.due.shift(); time.now = at; f(); } time.now = end; };
  const lines = (on = doc.body) => on.children.filter((c) => c.dataset.hear !== undefined), heard = (on?) => lines(on).flatMap((l) => l.children.map((c) => c.textContent));
  return { doc, el, run, later, clock: () => time.now, heard, lines };
}
/** say() uses the page's own timers. */
const withTimers = (p, f) => { const real = globalThis.setTimeout; globalThis.setTimeout = p.later; try { f(); } finally { globalThis.setTimeout = real; } };

test('a line says which part it is, and what follows from it can\'t be written by hand', () => {
  assert.equal(saidLine('Copied.', { id: 'x', class: 'hint' }), '<p id="x" class="hint" data-said>Copied.</p>');
  assert.equal(saidLine('', { tag: 'span', class: 'a"b' }), '<span class="a&quot;b" data-said></span>');
  for (const is of [{ role: 'status' }, { 'aria-live': 'polite' }, { hidden: true }, { 'data-said': 'x' }, { tag: 'section' }, { 'a b': 1 }]) assert.throws(() => saidLine('x', is as Parameters<typeof saidLine>[1]), /^Error: atom\.said: /, JSON.stringify(is));
  const { doc } = page(), n = saidNode('<b>', { class: 'hint' }, madeUp(doc)) as El;
  assert.deepEqual([n.tag, n.textContent, n.attrs], ['p', '<b>', { class: 'hint', 'data-said': '' }]);
});

test('what it says is heard once: when it can be seen, when it is new, and again only for who asked again', () => {
  const p = page(), line = p.el('p'); p.doc.body.append(line);
  withTimers(p, () => {
    say(line, 'Copied.'); p.run(MEETS_MS - 1); assert.deepEqual(p.heard(), [], 'a screen reader meets the unseen line first'); p.run(1); assert.deepEqual(p.heard(), ['Copied.']);
    const writes = line.writes; say(line, 'Copied.'); p.run(200); assert.deepEqual([p.heard(), line.writes], [['Copied.'], writes], 'the same words, drawn again');
    say(line, 'Copied.', { again: true }); p.run(0); assert.deepEqual(p.heard(), ['Copied.', 'Copied.'], 'pressed once more');
    p.run(GONE_MS); assert.deepEqual(p.heard(), [], 'and nobody finds it lying there later');
    line.hidden = true; say(line, 'No key saved.'); p.run(200); assert.deepEqual([line.textContent, p.heard()], ['No key saved.', []], 'nothing is said of what can\'t be seen');
    line.hidden = false; say(line, ''); p.run(200); assert.deepEqual([line.textContent, p.heard()], ['', []]);
    say(null, 'Copied.'); say(madeUp({ textContent: '' }), 'Copied.'); // a page without the line, and a stand-in
  });
});

test('there is one unseen line a page for each urgency, and one of its own in a box that holds the page back', () => {
  const p = page(), o = { doc: p.doc, later: p.later };
  hear('One.', o); hear('Two.', o); hear('Now!', { ...o, urgent: true }); p.run(MEETS_MS);
  assert.deepEqual(p.lines().map((l) => [l.attrs['aria-live'], l.children.length]), [['polite', 2], ['assertive', 1]]);
  const box = p.el('dialog'); p.doc.dialogs.push(box); hear('Inside.', o); p.run(MEETS_MS);
  assert.deepEqual([p.heard(box), p.heard().includes('Inside.')], [['Inside.'], false]);
});

test('a screen drawn anew hands over what is new on it, once', () => {
  const p = page(), root = p.el('main'); p.doc.body.append(root);
  const draw = (words, more = {}) => { root.children = madeUp([]); const n = saidNode(words, { id: 'x', ...more }, madeUp(p.doc)) as El; root.append(n); withTimers(p, () => drawn(root)); p.run(200); return p.heard(); };
  assert.deepEqual(draw(''), []); assert.deepEqual(draw('Signing in…'), ['Signing in…']); assert.deepEqual(draw('Signing in…'), ['Signing in…']);
  assert.deepEqual(draw('Done.'), ['Signing in…', 'Done.']); draw(''); assert.deepEqual(draw('Done.'), ['Signing in…', 'Done.', 'Done.'], 'gone and back is new');
  draw('No room.', { 'data-urgent': 'true' }); assert.deepEqual(p.lines().map((l) => l.attrs['aria-live']), ['polite', 'assertive']);
});

const KEYS = Object.keys(ORDER);
/** The notes on a page of their own: what shows, what was told, and a press. */
function lane() {
  const p = page(), box = p.el('div'), body = p.doc.body, told = []; body.append(box);
  const n = notes(box, { clock: p.clock, later: p.later, body, tell: (w, { urgent }) => told.push(urgent ? `${w}!` : w) });
  const made = Object.fromEntries(KEYS.map((k) => { const e = p.el('p'); e.textContent = k; e.hidden = true; box.append(e); return [k, e]; })), next = box.children[0];
  const tap = (on) => { let stopped = false; box.on.click[0]({ target: on, preventDefault() {}, stopImmediatePropagation() { stopped = true; } }); return stopped; }; // did it stop the press?
  return { ...p, tap, n, box, body, told, next, made, put: (...ks) => ks.forEach((k) => n.set(k, made[k])), over: (...ks) => ks.forEach((k) => n.set(k, null)), shows: () => KEYS.filter((k) => !made[k].hidden).join(), more: () => (next.hidden ? '' : next.textContent), press: () => next.on.click[0]() };
}

test('whatever comes together, in any order, one shows: the one that matters most, and the rest are counted and one press away', () => {
  let seed = 7; const any = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let t = 0; t < 400; t += 1) {
    const l = lane(), on = new Set(); l.body.dataset.riding = String(any(2) === 1); l.body.dataset.paused = String(any(2) === 1);
    for (let i = 0; i < 12; i += 1) { const k = KEYS[any(KEYS.length)]; if (any(3)) { l.put(k); on.add(k); } else { l.over(k); on.delete(k); } if (any(4) === 0) l.run(any(READ_MS)); const up = l.shows(); assert.ok(!up.includes(','), `two at once: ${up}`); }
    l.run(READ_MS);
    const fit = KEYS.filter((k) => on.has(k) && fits(k, l.body.dataset.riding === 'true', l.body.dataset.paused === 'true'));
    assert.equal(l.shows(), fit[0] ?? ''); assert.equal(l.more(), fit.length > 1 ? `${fit.length - 1} more` : '');
    const met = fit.map(() => { const at = l.shows(); if (fit.length > 1) l.press(); return at; }); assert.deepEqual(met.toSorted(), fit.toSorted(), 'each is reached');
  }
});

test('what matters more waits until the one showing could be read; what he turned to stays, but for news that matters more', () => {
  const l = lane(); l.put('update'); l.run(1000); l.put('room'); assert.equal(l.shows(), 'update'); l.run(READ_MS - 1000); assert.equal(l.shows(), 'room');
  l.press(); assert.equal(l.shows(), 'update'); l.run(60000); assert.equal(l.shows(), 'update', 'he turned to it');
  l.put('bluetooth'); l.run(READ_MS); assert.equal(l.shows(), 'update', 'less than what he reads'); l.put('voice'); assert.equal(l.shows(), 'room', 'news that matters more: back to the top');
  const m = lane(); m.put('sensors', 'wake'); m.press(); assert.equal(m.shows(), 'wake'); m.run(READ_MS); m.put('sensors'); assert.equal(m.shows(), 'wake', 'no news'); m.made.sensors.textContent = 'strap and pedals'; m.put('sensors'); assert.equal(m.shows(), 'sensors', 'the second sensor is news too');
});

test('the answer to a press comes at once, and news that matters more still takes its place', () => {
  const l = lane(); l.put('bluetooth', 'update'); l.run(1000); l.n.set('ride', l.made.ride, { asked: true }); assert.equal(l.shows(), 'ride'); l.run(READ_MS); l.put('voice', 'wake'); assert.equal(l.shows(), 'ride', 'its Undo isn\'t pushed away by what only a ride needs'); l.put('room'); assert.equal(l.shows(), 'room');
});

test('each is told once, the grave ones at once; the same note set again with other words is told again', () => {
  const l = lane(); l.put('update'); l.put('update'); assert.deepEqual(l.told, ['update']);
  l.run(READ_MS); l.put('sensors'); assert.deepEqual(l.told, ['update', 'sensors!']);
  l.made.sensors.textContent = 'pedals'; l.put('sensors'); assert.deepEqual(l.told.at(-1), 'pedals!');
});

test('in a ride only what the ride needs shows; a newer version waits for the pause, and how the last ride went for the end', () => {
  assert.deepEqual(KEYS.filter((k) => fits(k, true, false)), ['room', 'sensors', 'voice', 'wake']);
  assert.deepEqual(KEYS.filter((k) => fits(k, true, true) && !fits(k, true, false)), ['update']);
  assert.ok(KEYS.every((k) => fits(k, false, false)));
});

test('a press that lands on a note as it changes by itself was for the one before, and does nothing', () => {
  const l = lane(), { tap } = l;
  l.put('sensors', 'voice'); l.over('sensors'); assert.equal(tap(l.made.voice), true); l.run(SLIP_MS); assert.equal(tap(l.made.voice), false);
  l.made.voice.textContent = 'other words'; l.put('voice'); assert.equal(tap(l.made.voice), true, 'its buttons may have moved under his finger'); l.run(SLIP_MS);
  l.put('wake'); l.press(); assert.equal(tap(l.made.wake), false, 'he brought this one up himself'); assert.equal(first([], 'room', true, false), null);
});

test('the button says how many wait, in one word more for two; and news behind the one that shows leaves a press on it alone', () => {
  const l = lane(), said = () => l.next.attrs['aria-label']; l.put('voice', 'update'); assert.equal(said(), '1 more note'); l.put('bluetooth'); assert.equal(said(), '2 more notes');
  l.run(SLIP_MS); l.made.update.textContent = 'other words'; l.put('update'); assert.equal(l.tap(l.made.voice), false, 'nothing moved under his finger');
});

test('a note without a place in the order is refused, and every place says why it is there', () => {
  assert.throws(() => lane().n.set('sale' as keyof typeof ORDER, madeUp({})), /sale has no place in ORDER/);
  for (const [k, o] of Object.entries(ORDER)) assert.ok(o.why.split(' ').length > 4, k);
});

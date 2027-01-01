/**
 * Hold, the library's first behavior: time is part of the press (src/kit/hold). The rules every hold keeps, asked of both kinds with one pretend finger:
 * hold to end (once, when full) and hold to repeat (at once, then faster). What only the ride's bar does is in test/acceptance/ride-bar.test.js.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { holdLabel, holdToEnd, HOLD_MS } from '../../src/kit/hold/end.js';
import { holdToRepeat, repeatDelay, READ, REPEAT } from '../../src/kit/hold/repeat.js';
import { LATE_MS, SLIP_PX } from '../../src/kit/hold/press.js';

const BOX = { left: 100, right: 290, top: 700, bottom: 776 };
/** The page the button is on, which can go behind something else. */
const page = () => {
  const on = new Set(), tell = (ev, e) => { for (const [name, fn] of [...on]) if (name === ev) fn(e); };
  return { hidden: false, all: [], createElement: () => ({}), querySelectorAll() { return this.all; }, addEventListener: (ev, fn) => on.add([ev, fn]), removeEventListener: (ev, fn) => { for (const x of on) if (x[0] === ev && x[1] === fn) on.delete(x); }, waiting: () => on.size, hide() { this.hidden = true; tell('visibilitychange'); },
    fire: (ev, e = {}) => tell(ev, { type: ev, pointerId: 1, clientX: 195, clientY: 738, ...e }) };
};
/** A button that takes events like the page's own: at the middle of its box, from a finger, unless said otherwise. */
const fakeBtn = (doc = page()) => {
  const on = {};
  const attrs = {}, css = {};
  return { dataset: {}, attrs, css, words: [], style: { setProperty: (k, v) => { css[k] = v; } }, setAttribute(k, v) { attrs[k] = v; }, getAttribute: (k) => attrs[k] ?? null, removeAttribute(k) { delete attrs[k]; }, replaceChildren(...kids) { this.words = kids.map((x) => x.textContent ?? x).join(''); }, isConnected: true, disabled: false, ownerDocument: doc, checkVisibility: () => true, addEventListener(ev, fn) { (on[ev] ??= []).push(fn); }, setPointerCapture() {}, getBoundingClientRect: () => BOX,
    fire(ev, e = {}) {
      const event = { pointerId: 1, pointerType: 'touch', button: 0, detail: 1, clientX: 195, clientY: 738, prevented: false, preventDefault() { this.prevented = true; }, ...e };
      for (const fn of on[ev] ?? []) fn(event);
      return event;
    } };
};
/** Time goes by a little at a time, as it does: one big jump is a page that was busy. */
const wait = (t, ms) => { for (let left = ms; left > 0; left -= 5) t.mock.timers.tick(Math.min(left, 5)); };

const END = { ends: 'the ride', word: 'finish' };
/** One button of a pair that steps, as a screen would ask for it. */
const repeats = (btn, act, more = {}) => holdToRepeat(fakeBtn(), btn, { turns: 'effort', name: (w) => `A step ${w}`, shows: 'number', step: act, ...more });
/** Both kinds. first: how often it acts in a hold that is let go after 300 ms; slip: how far off its edge a finger may drift. */
const KINDS = {
  end: { slip: SLIP_PX, first: 0, wire: (btn, act, more) => holdToEnd(btn, { ...END, live: () => true, onEnd: act, ...more }) },
  repeat: { slip: 0, first: 1, wire: repeats },
};
/** One rule, asked of both kinds: a finger lies on it for 300 ms, something happens, and a long time after it nothing more has come of it. */
function both(rule, then) {
  for (const [name, kind] of Object.entries(KINDS)) test(`${name}: ${rule}`, (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
    const btn = fakeBtn(), s = { acts: 0 };
    kind.wire(btn, () => { s.acts += 1; });
    then({ t, btn, s, kind, lie: (e) => { btn.fire('pointerdown', e); wait(t, 300); }, over: (why) => { wait(t, 3000); assert.equal(s.acts, kind.first, why); assert.notEqual(btn.dataset.holding, true); assert.equal(btn.ownerDocument.waiting(), 0, 'and it stops watching the page'); } });
  });
}

both('sliding off lets go, past every edge, and not before', ({ t, btn, s, kind, lie, over }) => {
  const { slip } = kind;
  for (const [axis, edge, way] of [['clientX', BOX.left, -1], ['clientX', BOX.right, 1], ['clientY', BOX.top, -1], ['clientY', BOX.bottom, 1]]) {
    s.acts = 0; lie();
    btn.fire('pointermove', { [axis]: edge + way * slip }); assert.equal(btn.dataset.holding, true, `${axis} at ${slip} px it is still on it`);
    btn.fire('pointermove', { [axis]: edge + way * (slip + 1) }); over(`${axis}, one more`);
    btn.fire('pointerup'); btn.fire('click');
  }
});

test('end: a second finger adds nothing, and its lift ends nothing', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(); let ends = 0; holdToEnd(btn, { ...END, live: () => true, onEnd: () => { ends += 1; } });
  btn.fire('pointerdown'); wait(t, 300); btn.fire('pointerdown', { pointerId: 2 }); btn.fire('pointerup', { pointerId: 2 }); assert.equal(btn.dataset.holding, true, 'the first is still down');
  btn.fire('pointerup'); wait(t, 3000); assert.equal(ends, 0);
});

test('repeat: two thumbs drumming on it are heard as often as they land, and the first one\'s lift doesn\'t stop the second', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(); let n = 0; repeats(btn, () => { n += 1; });
  for (let i = 1; i <= 6; i += 1) { btn.fire('pointerdown', { pointerId: i }); wait(t, 40); btn.fire('pointerup', { pointerId: i - 1 }); wait(t, 40); }
  assert.deepEqual([n, btn.dataset.holding], [6, true]); wait(t, 310); assert.equal(n, 7, 'the last one is still down, so it goes on');
  btn.fire('pointerup', { pointerId: 6 }); wait(t, 3000); assert.deepEqual([n, btn.dataset.holding], [7, false]);
});

both('a scroll, a call, or a page that goes behind another lets go', ({ btn, s, lie, over }) => {
  for (const gone of [() => btn.fire('pointercancel'), () => btn.fire('lostpointercapture'), () => btn.fire('pointerleave'), () => { btn.ownerDocument.hide(); btn.ownerDocument.hidden = false; }]) { s.acts = 0; lie(); gone(); over(String(gone)); }
});

both('no words get selected and no menu comes up', ({ btn }) => {
  for (const ev of ['contextmenu', 'selectstart']) assert.ok(btn.fire(ev).prevented, ev);
});

both('only the main button of a mouse holds it', ({ t, btn, s }) => {
  for (const button of [1, 2]) btn.fire('pointerdown', { button, pointerType: 'mouse' }); wait(t, 3000); assert.equal(s.acts, 0);
});

both('a button that is taken off the page, or turned off, lets go by itself', ({ btn, s, lie, over }) => {
  for (const gone of [{ isConnected: false }, { disabled: true }]) { s.acts = 0; lie(); const was = { isConnected: btn.isConnected, disabled: btn.disabled }; Object.assign(btn, gone); over(JSON.stringify(gone)); Object.assign(btn, was); }
});

both('a page that was busy hears the lift before the hold counts', ({ t, btn, s, kind, lie, over }) => {
  lie(); t.mock.timers.setTime(Date.now() + 2000); t.mock.timers.tick(1); // its timer runs late, and the lift still waits its turn
  assert.equal(s.acts, kind.first, 'a lift may be on its way');
  btn.fire('pointerup'); over('it was let go long ago');
});

both('the finger that did it is not heard a second time as a click', ({ t, btn, s, kind }) => {
  btn.fire('pointerdown'); wait(t, 60); btn.fire('pointerup'); btn.fire('click'); assert.equal(s.acts, kind.first);
  s.acts = 0; btn.fire('pointerdown'); wait(t, HOLD_MS + 10); const n = s.acts; btn.fire('pointerup'); btn.fire('click'); wait(t, 2000); assert.equal(s.acts, n);
});

both('a key holds it like a finger, and a lost key lets go', ({ t, btn, s, kind, over }) => {
  for (const key of ['Enter', ' ']) for (const lost of ['keyup', 'blur']) {
    s.acts = 0; btn.fire('keydown', { key, pointerType: undefined }); wait(t, 300); btn.fire('keydown', { key, repeat: true, pointerType: undefined });
    assert.equal(s.acts, kind.first); btn.fire(lost, { key, pointerType: undefined }); over(`${key} ${lost}`); btn.fire('keyup', { key, pointerType: undefined });
  }
  s.acts = 0; btn.fire('keydown', { key: 'a' }); wait(t, 3000); assert.equal(s.acts, 0, 'another key is not a press');
});

test('end: it acts once, when full, however long the finger stays, and says so while it fills', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(); let ends = 0; holdToEnd(btn, { ...END, live: () => true, onEnd: () => { ends += 1; } });
  btn.fire('pointerdown'); wait(t, HOLD_MS - 5); assert.deepEqual([ends, btn.dataset.holding], [0, true]);
  wait(t, 5); assert.deepEqual([ends, btn.dataset.holding], [1, false]);
  wait(t, 5000); assert.equal(ends, 1);
});

test('end: a press that cannot be held is asked for a second one, and a finger\'s tap never is', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(), asks = []; let ends = 0; holdToEnd(btn, { ...END, live: () => true, onEnd: () => { ends += 1; }, onAsk: (a) => asks.push(a) });
  for (let i = 0; i < 3; i += 1) btn.fire('click'); assert.deepEqual([ends, asks], [0, []]);
  btn.fire('click', { pointerType: '', detail: 0 }); assert.deepEqual([ends, asks], [0, [true]]);
  btn.fire('click', { pointerType: '', detail: 0 }); assert.equal(ends, 1);
});

test('end: with nothing to end it is a plain button', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(), s = { ends: 0, idle: 0 }; holdToEnd(btn, { ...END, live: () => false, onEnd: () => { s.ends += 1; }, onIdle: () => { s.idle += 1; } });
  btn.fire('pointerdown'); wait(t, 3000); assert.deepEqual(s, { ends: 0, idle: 0 }); btn.fire('pointerup'); btn.fire('click'); assert.deepEqual(s, { ends: 0, idle: 1 });
});

test('repeat: one step at once, a pause, then faster and faster to a floor', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(), at = []; repeats(btn, () => at.push(Date.now() - 1e12));
  btn.fire('pointerdown'); assert.deepEqual([at, btn.dataset.held], [[0], undefined], 'at once, and it glows only once it runs');
  for (let i = 0; i < 3500; i += 1) t.mock.timers.tick(1); btn.fire('pointerup'); btn.fire('click');
  const gaps = at.slice(1).map((x, i) => x - at[i]);
  assert.deepEqual(gaps.slice(0, 4), [380, 170, 146, 126]);
  assert.ok(gaps.every((g, i) => i === 0 || g <= gaps[i - 1]) && gaps.at(-1) === 45, gaps.join());
  assert.ok(at.length > 40, `${at.length} steps in 3.5 s`);
  assert.equal(btn.dataset.held, undefined, 'and stops glowing');
  const n = at.length; wait(t, 2000); assert.equal(at.length, n);
  assert.deepEqual([repeatDelay(0), repeatDelay(1), repeatDelay(100)], [REPEAT.delay, REPEAT.start, REPEAT.fastest]);
});

test('repeat: a step that ends the press is the last one', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(); let n = 0; repeats(btn, () => { n += 1; if (n === 3) btn.fire('pointercancel'); });
  btn.fire('pointerdown'); wait(t, 5000); assert.deepEqual([n, btn.dataset.held], [3, undefined]);
});

test('repeat: a screen reader\'s press is one step, whether it sends only a click or a press of no length too', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  for (const sent of [['click'], ['pointerdown', 'pointerup', 'click']]) {
    const btn = fakeBtn(); let n = 0; repeats(btn, () => { n += 1; });
    for (const ev of sent) btn.fire(ev, { pointerType: '', detail: 0 }); wait(t, 2000); assert.equal(n, 1, sent.join());
  }
});

test('repeat: a click whose press began elsewhere steps nothing', () => {
  const btn = fakeBtn(); let n = 0; repeats(btn, () => { n += 1; });
  btn.fire('click'); assert.equal(n, 0, 'the button came up under a finger that was already down');
});

test('repeat: a busy page slows it down, and never piles steps up', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const btn = fakeBtn(); let n = 0; repeats(btn, () => { n += 1; });
  btn.fire('pointerdown'); wait(t, 400); assert.equal(n, 2);
  t.mock.timers.setTime(Date.now() + 5000); t.mock.timers.tick(1); assert.equal(n, 2); wait(t, LATE_MS); assert.equal(n, 3, 'still held: it goes on with one step');
});

test('repeat: each button gets its name, its way and what it changes from the values it steps by', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const less = fakeBtn(), more = fakeBtn(), by = []; holdToRepeat(less, more, { turns: 'width', name: (w) => `A ${w} band`, shows: 'how-wide', step: (n) => by.push(n) });
  for (const [btn, name, way] of [[less, 'A narrower band', '-1'], [more, 'A wider band', '1']]) assert.deepEqual([btn.attrs['aria-label'], btn.attrs['aria-controls'], btn.dataset.hold, btn.dataset.by], [name, 'how-wide', 'repeat', way]);
  for (const btn of [less, more]) { btn.fire('pointerdown'); wait(t, 400); btn.fire('pointerup'); btn.fire('click'); wait(t, 1100); }
  assert.deepEqual(by, [-1, -1, 1, 1]);
  less.fire('click', { detail: 0, pointerType: '' }); assert.equal(by.at(-1), -1);
});

test('end: what it says, how long it fills and what a screen reader hears come from one value, and go when there is nothing to end', () => {
  const btn = fakeBtn(), hold = holdToEnd(btn, { ...END, live: () => true, onEnd() {} });
  assert.equal(btn.dataset.hold, undefined, 'it says nothing before there is something to end');
  hold.say('Then save it'); assert.deepEqual([btn.words, btn.dataset.hold, btn.css['--hold'], btn.attrs['aria-description']], ['Hold 1 second to finish Then save it', 'end', `${HOLD_MS}ms`, "Ends the ride. If you can't hold it, press it twice."]);
  assert.equal(btn.words.startsWith(holdLabel('finish')), true);
  hold.say('Then save it', true); assert.equal(btn.words, 'Press again to finish Then save it');
  hold.hush(); assert.deepEqual([btn.dataset.hold, btn.attrs], [undefined, {}]);
});

test('repeat: the names can be said anew, each still round its own word', () => {
  const less = fakeBtn(), more = fakeBtn(), say = holdToRepeat(less, more, { turns: 'effort', name: (w) => `1 percent ${w}`, shows: 'n', step() {} });
  say((w) => `2 beats ${w}`); assert.deepEqual([less, more].map((b) => b.attrs['aria-label']), ['2 beats easier', '2 beats harder']); assert.throws(() => say(() => 'harder'), /hold its word/);
});

test('neither can be used without saying what it does', () => {
  const live = () => true, onEnd = () => {}, step = () => {}, name = (w) => `A step ${w}`, shows = 'number', turns = 'effort';
  for (const o of [{}, { ends: 'the ride' }, { word: 'finish' }, { ends: ' ', word: 'finish' }]) assert.throws(() => holdToEnd(fakeBtn(), { live, onEnd, ...o }), /^Error: hold\.end: say what it ends/, JSON.stringify(o));
  for (const o of [{ name, shows }, { turns: 'speed', name, shows }, { turns: 'toString', name, shows }, { turns, name }, { turns, shows, name: () => 'A step harder' }, { turns, shows, name: () => 'Go' }]) assert.throws(() => holdToRepeat(fakeBtn(), fakeBtn(), { step, ...o }), /^Error: hold\.repeat: /, JSON.stringify(o));
});

/** A screen that draws its pair anew at each step, as lifting's do: the weights a kit can build, and a question at one of them. */
function anew(t, { weights = [5, 10, 15, 20, 25, 30], at = 0, asksAt } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const doc = page(), s = { at, doc, seen: [], asked: 0 };
  s.draw = () => {
    for (const b of doc.all) b.isConnected = false;
    const pair = [fakeBtn(doc), fakeBtn(doc)], here = s.at; pair[0].disabled = !here; pair[1].disabled = here === weights.length - 1; doc.all = pair; [s.less, s.more] = pair;
    holdToRepeat(...pair, { turns: 'weight', name: (w) => w, shows: 'n', pace: READ, again: 'a lift', step: (by) => { if (here + by === asksAt) { s.asked += 1; s.draw(); return false; } s.at = here + by; s.seen.push(weights[s.at]); s.draw(); return true; } });
  };
  s.draw(); return s;
}

test('repeat: on a screen that draws the button anew at each step it runs on, and stops where the kit does', (t) => {
  const s = anew(t); s.more.fire('pointerdown'); assert.deepEqual(s.seen, [10]); wait(t, 460); assert.deepEqual([s.seen, s.more.dataset.holding, s.more.dataset.held], [[10, 15], true, undefined]);
  wait(t, 5000); assert.deepEqual(s.seen, [10, 15, 20, 25, 30]); assert.equal(s.doc.waiting(), 0); assert.notEqual(s.more.dataset.holding, true);
  s.doc.fire('pointerup'); s.less.fire('click', { detail: 0 }); assert.equal(s.seen.at(-1), 25, 'and the next press works');
});

test('repeat: there too the lift, a scroll and a slide off end it, though the button that was pressed is gone', (t) => {
  for (const [ev, e] of [['pointerup'], ['pointercancel'], ['pointermove', { clientX: BOX.right + 1 }]]) {
    const s = anew(t); s.more.fire('pointerdown'); s.doc.fire(ev, { pointerId: 9, ...e }); s.doc.fire('pointermove'); wait(t, 460); assert.equal(s.seen.length, 2, 'another finger, or a small move, ends nothing');
    s.doc.fire(ev, e); wait(t, 5000); assert.equal(s.seen.length, 2, ev); assert.equal(s.doc.waiting(), 0); t.mock.timers.reset();
  }
});

test('repeat: a question ends it, and is never answered by a finger that is still down', (t) => {
  const s = anew(t, { asksAt: 3 }); s.more.fire('pointerdown'); wait(t, 6000); assert.deepEqual([s.seen, s.asked], [[10, 15], 1]);
});

test('repeat: a pair that is gone for good, or hidden, ends it', (t) => {
  for (const off of [(s) => { s.doc.all = []; }, (s) => { s.more.checkVisibility = () => false; }]) { const s = anew(t); s.more.fire('pointerdown'); wait(t, 460); off(s); wait(t, 5000); assert.equal(s.seen.length, 2); assert.equal(s.doc.waiting(), 0); t.mock.timers.reset(); }
});

test('repeat: a key on a button that is drawn anew is one step', (t) => {
  const s = anew(t); s.more.fire('keydown', { key: 'Enter', pointerType: undefined }); wait(t, 5000); assert.deepEqual(s.seen, [10]);
});

test('repeat: a pair with one side only, and a slower pace to read by', () => {
  const more = fakeBtn(); let n = 0; holdToRepeat(null, more, { turns: 'count', name: (w) => `One ${w}`, shows: 'n', step: () => { n += 1; } }); more.fire('click', { detail: 0 }); assert.equal(n, 1);
  assert.deepEqual([repeatDelay(0, READ), repeatDelay(1, READ), repeatDelay(99, READ)], [450, 300, 160]);
});

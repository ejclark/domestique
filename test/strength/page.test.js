/**
 * The strength page's DOM wiring, run against a tiny stand-in document
 * built from strength.html's ids (no browser here). Clock and timers are
 * Node's mock timers, so a whole demo and a real set run in milliseconds.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KEY } from '../../src/strength/store.js';

const html = readFileSync(new URL('../../strength.html', import.meta.url), 'utf8');

class El {
  constructor(tag, attrs = {}) {
    this.tagName = tag.toUpperCase();
    this.children = [];
    this._text = '';
    this.listeners = {};
    this.dataset = {};
    this.attrs = {};
    this.hidden = 'hidden' in attrs;
    this.type = attrs.type ?? '';
    this.checked = false;
    this.value = '';
    this.id = attrs.id ?? '';
    for (const [k, v] of Object.entries(attrs)) if (k.startsWith('data-')) this.dataset[k.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = v;
    const cls = new Set();
    this.classList = { toggle: (c, on) => (on ?? !cls.has(c) ? cls.add(c) : cls.delete(c)), contains: (c) => cls.has(c), add: (c) => cls.add(c) };
  }
  set textContent(t) { this._text = String(t); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  append(...k) { this.children.push(...k); }
  replaceChildren(...k) { this.children = k; this._text = ''; }
  get childElementCount() { return this.children.filter((c) => typeof c !== 'string').length; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(t, fn) { (this.listeners[t] ??= []).push(fn); }
  click() { for (const fn of this.listeners.click ?? []) fn({ target: this }); }
  change() { for (const fn of this.listeners.change ?? []) fn({ target: this }); }
  all() { return [this, ...this.children.filter((c) => typeof c !== 'string').flatMap((c) => c.all())]; }
}

const byId = {};
const extra = [];
for (const m of html.matchAll(/<(\w+)([^>]*)>/g)) {
  const attrs = Object.fromEntries([...m[2].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((a) => [a[1], a[2] ?? '']));
  if (!attrs.id && !attrs['data-kit'] && !attrs['data-adj']) continue;
  const e = new El(m[1], attrs);
  if (attrs.id) byId[attrs.id] = e;
  else extra.push(e);
}
const storage = new Map();
globalThis.localStorage = { getItem: (k) => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: (k) => storage.delete(k) };
globalThis.document = {
  getElementById: (id) => byId[id] ?? null,
  createElement: (t) => new El(t),
  querySelectorAll: (sel) => extra.filter((e) => (sel === '[data-kit]' ? e.dataset.kit : e.dataset.adj)),
  addEventListener: () => {},
  documentElement: { dataset: {} },
  visibilityState: 'visible',
};
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.js');
const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const advance = (ms) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); };
const find = (root, label) => root.all().find((e) => e.tagName === 'BUTTON' && e.textContent.includes(label));

test('the program screen: 3 days, Day A today as a plain list, supersets on, rules and weekly sets', () => {
  assert.equal(globalThis.document.documentElement.dataset.ready, 'strength');
  assert.match(text('kit-line'), /Home kit: adjustable dumbbells to 52\.5 lb/);
  assert.equal($('days').childElementCount, 3);
  assert.equal($('days').children.find((b) => b.attrs['aria-checked'] === 'true').textContent, '3 days, full body');
  assert.equal($('week').childElementCount, 3);
  assert.match(text('today-title'), /^Today: Day A/);
  assert.match(text('today-meta'), /about 36 min · 22 sets · supersets/);
  assert.equal($('plan').childElementCount, 4, 'four superset pairs');
  assert.match(text('plan'), /1\. Superset · rest 15 s between, 75 s after each pair/);
  assert.match(text('plan'), /Rear-foot-elevated split squat3 × 8-12 each side \(aim 10\) · 25 lb each hand/);
  assert.equal($('superset').checked, true);
  assert.equal($('rules').childElementCount, 3);
  assert.match(text('weekly'), /quads 14/);
  assert.equal(text('start'), 'Start the coach for Day A');
});

test('today\'s lifts are picture cards: Start and Bottom first, words under; no picture yet means a plain placeholder', () => {
  const cards = $('plan').all().filter((e) => (e.tagName === 'BUTTON' || e.tagName === 'DIV') && e.children.some((c) => typeof c !== 'string' && /thumbs/.test(c.className ?? '')));
  const squat = cards.find((c) => c.dataset.lift === 'rfe-split-squat');
  assert.equal(squat.tagName, 'BUTTON', 'a drawn lift opens its sheet');
  assert.equal(squat.children[0].className, 'thumbs', 'pictures first');
  assert.equal((squat.children[0].innerHTML.match(/<svg /g) ?? []).length, 2, 'Start and Bottom');
  assert.match(squat.children[0].innerHTML, /1, Start.*2, Bottom/s);
  assert.match(squat.textContent, /Tap: how to do it/);
  const plain = cards.filter((c) => c.tagName === 'DIV');
  assert.ok(plain.length > 0, 'Day A has lifts not drawn yet');
  for (const c of plain) {
    assert.equal(c.children[0].textContent, 'Picture coming');
    assert.ok(!c.children[0].innerHTML, 'never a broken image');
  }
});

test('tapping a lift opens its technique sheet: five cards in order, then the steps in words; Close comes back', () => {
  const squat = $('plan').all().find((e) => e.dataset.lift === 'rfe-split-squat');
  squat.click();
  assert.equal($('tech').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.equal(text('tech-title'), 'Rear-foot-elevated split squat');
  assert.deepEqual($('tech-cards').children.map((c) => c.dataset.card), ['setup', 'start', 'bottom', 'up', 'mistake']);
  assert.deepEqual($('tech-cards').children.map((c) => c.tagName), ['DIV', 'BUTTON', 'BUTTON', 'BUTTON', 'DIV'], 'Start, Bottom and Up play on tap');
  assert.match($('tech-cards').children[4].innerHTML, /Front heel lifts/);
  assert.match(text('tech-steps'), /Set up.*How deep back knee just above the floor.*Up in 1 s.*Each side.*Don't: front heel lifts Fix: heel down, longer stride\./s);
  $('tech-close').click();
  assert.equal($('tech').hidden, true);
  assert.equal($('pick').hidden, false);
});

test('4 days a week: the week becomes Upper 1, Lower 1, Upper 2, Lower 2', () => {
  find($('days'), '4 days').click();
  assert.equal($('week').childElementCount, 4);
  assert.match(text('week'), /Upper 1.*Lower 1.*Upper 2.*Lower 2/);
  assert.match(text('today-title'), /Upper 1/);
  find($('days'), '3 days').click();
});

test('the 25-minute switch keeps the main lifts and says what it skipped', () => {
  $('short').checked = true;
  $('short').change();
  assert.equal($('plan').childElementCount, 2);
  assert.match(text('dropped'), /skipped Leg extension/);
  $('short').checked = false;
  $('short').change();
  assert.equal($('plan').childElementCount, 4);
});

test('Show me runs to a summary with no input, and saves nothing', () => {
  $('show').click();
  assert.equal($('pick').hidden, true);
  assert.equal($('demo-tag').hidden, false);
  advance(8000);
  assert.equal(text('exercise'), 'Goblet squat');
  assert.equal($('done').hidden, false);
  advance(2000);
  assert.equal($('rest').hidden, false);
  assert.match(text('next'), /Next: One-arm dumbbell row, set 1 of 2: 12 reps each side × 30 lb dumbbell/);
  advance(50000);
  assert.equal($('summary').hidden, false, 'summary shown');
  assert.match(text('sum-up'), /1 of 2 lifts go up next time/);
  assert.match(text('sum-lifts'), /Up next time: 35 lb dumbbell → 40 lb dumbbell/);
  assert.match(text('sum-saved'), /not saved/);
  assert.equal(JSON.parse(storage.get(KEY)).sessions.length, 0);
  $('again').click();
  assert.equal($('pick').hidden, false);
});

test('a real workout: Done starts the rest, one tap logs reps in reserve, weight − moves to the real setting below', () => {
  $('start').click();
  advance(2000);
  assert.equal(text('exercise'), 'Rear-foot-elevated split squat');
  assert.equal(text('label'), 'Warm-up 1 of 2');
  assert.equal($('demo-fig').hidden, false, 'the set screen shows the lift moving above Done');
  assert.match($('demo-fig').innerHTML, /<svg /);
  $('done').click(); // warm-up 1
  assert.equal($('demo-fig').hidden, true, 'no demo during the rest');
  assert.equal($('ask').hidden, true, 'no check-in after a warm-up');
  $('skip').click();
  $('done').click(); // warm-up 2
  $('skip').click();
  assert.equal(text('label'), 'Set 1 of 3 · superset A');
  assert.equal(text('target'), '10 reps each side × 25 lb each hand');
  assert.match(text('note'), /starting guess/);
  $('done').click();
  assert.equal($('rest').hidden, false);
  assert.equal(text('clock'), '0:15');
  assert.equal($('ask').hidden, false);
  assert.match(text('logged'), /Logged Rear-foot-elevated split squat: 10 reps × 25 lb each hand/);
  extra.find((e) => e.dataset.adj === 'reps' && e.dataset.by === '1').click();
  extra.find((e) => e.dataset.adj === 'weight' && e.dataset.by === '-1').click();
  assert.match(text('logged'), /11 reps × 22\.5 lb each hand/);
  find($('rir-row'), '2').click();
  assert.equal($('ask').hidden, true);
  assert.match(text('answered'), /logged/);
  advance(15250);
  assert.equal(text('exercise'), 'One-arm dumbbell row');
});

test('Finish saves the session by day, moves the logged lift on, and Day B is next', () => {
  $('finish').click();
  assert.equal($('summary').hidden, false);
  const saved = JSON.parse(storage.get(KEY));
  assert.equal(saved.sessions.length, 1);
  assert.equal(saved.sessions[0].dayId, 'f3a');
  assert.deepEqual(saved.lifts['rfe-split-squat'], { weight: 22.5, reps: 12, tempo: false, guess: false, last: 'hold' });
  assert.match(text('sum-saved'), /Saved on this phone/);
  $('again').click();
  assert.match(text('today-title'), /^Today: Day B/);
  assert.match(text('week'), /done ✓/);
});

test('mark done without the coach moves on to the next day and saves no lift numbers', () => {
  const before = JSON.stringify(JSON.parse(storage.get(KEY)).lifts);
  $('mark').click();
  const saved = JSON.parse(storage.get(KEY));
  assert.equal(saved.sessions[0].dayId, 'f3b');
  assert.equal(saved.sessions[0].coached, false);
  assert.equal(JSON.stringify(saved.lifts), before);
  assert.match(text('today-title'), /^Today: Day C/);
});

test('Equipment: unticking the bench swaps bench lifts; ticking leg curl brings the leg curl back', () => {
  find($('week'), 'Day A').click();
  const box = (label) => $('kit-boxes').children.find((l) => l.textContent.includes(label)).children[0];
  const bench = box('Adjustable bench');
  bench.checked = false;
  bench.change();
  assert.match(text('plan'), /2ADumbbell floor press.*instead of Dumbbell bench press \(not in your kit\)/);
  assert.doesNotMatch(text('plan'), /2ADumbbell bench press/);
  box('Adjustable bench').checked = true;
  box('Adjustable bench').change();
  find($('week'), 'Day B').click();
  assert.match(text('plan'), /leg curl instead if your leg attachment has it/);
  const curl = box('leg curl');
  curl.checked = true;
  curl.change();
  assert.match(text('plan'), /Lying leg curl/);
});

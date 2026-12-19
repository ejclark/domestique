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

test('the picker draws three workouts, supersets on, and the lifts with starting-guess notes', () => {
  assert.equal(globalThis.document.documentElement.dataset.ready, 'strength');
  assert.equal($('cards').childElementCount, 3);
  assert.match(text('cards'), /Full body A.*about 27 min · 18 sets/);
  assert.equal($('superset').checked, true);
  assert.match(text('superset-line'), /about 13 min saved/);
  assert.match(text('lifts'), /Goblet squat · 3 × 10 \(8-12\) · 35 lb dumbbell.*starting guess/);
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
  assert.match(text('next'), /Next: One-arm row, set 1 of 2: 12 reps × 30 lb dumbbell/);
  advance(50000);
  assert.equal($('summary').hidden, false, 'summary shown');
  assert.match(text('sum-up'), /1 of 2 lifts go up next time/);
  assert.match(text('sum-lifts'), /Up next time: 35 lb dumbbell → 40 lb dumbbell/);
  assert.match(text('sum-saved'), /not saved/);
  assert.equal(storage.get(KEY) ? JSON.parse(storage.get(KEY)).sessions.length : 0, 0);
  $('again').click();
  assert.equal($('pick').hidden, false);
});

test('a real workout: Done starts the rest, one tap logs reps in reserve, the next set comes on at 0', () => {
  find($('cards'), 'Short day').click();
  $('start').click();
  advance(2000);
  assert.equal(text('exercise'), 'Goblet squat');
  assert.equal(text('label'), 'Warm-up 1 of 2');
  $('done').click(); // warm-up 1
  assert.equal($('ask').hidden, true, 'no check-in after a warm-up');
  $('skip').click();
  $('done').click(); // warm-up 2
  $('skip').click();
  assert.equal(text('label'), 'Set 1 of 3 · superset A');
  assert.equal(text('target'), '10 reps × 35 lb dumbbell');
  assert.match(text('note'), /starting guess/);
  $('done').click();
  assert.equal($('rest').hidden, false);
  assert.equal(text('clock'), '0:15');
  assert.equal($('ask').hidden, false);
  assert.match(text('logged'), /Logged Goblet squat: 10 reps × 35 lb dumbbell/);
  extra.find((e) => e.dataset.adj === 'reps' && e.dataset.by === '1').click(); // one more rep
  assert.match(text('logged'), /11 reps/);
  find($('rir-row'), '2').click();
  assert.equal($('ask').hidden, true);
  assert.match(text('answered'), /logged/);
  advance(15250);
  assert.equal(text('exercise'), 'One-arm row');
  assert.equal($('done').hidden, false);
});

test('Finish saves the session and moves the logged lift on for next time', () => {
  $('finish').click();
  assert.equal($('summary').hidden, false);
  const saved = JSON.parse(storage.get(KEY));
  assert.equal(saved.sessions.length, 1);
  assert.equal(saved.sessions[0].setsDone, 1);
  assert.equal(saved.workouts.q.items[0].guess, false, 'the squat weight is no longer a guess');
  assert.equal(saved.workouts.q.items[0].reps, 12, 'aim one more rep than the 11 done');
  assert.match(text('sum-saved'), /Saved on this phone/);
});

test('no bench in Equipment swaps the bench press in Full body A for a floor press', () => {
  $('again').click();
  find($('cards'), 'Full body A').click();
  const bench = extra.find((e) => e.dataset.kit === 'bench');
  bench.checked = false;
  bench.change();
  assert.match(text('lifts'), /Floor press/);
  assert.doesNotMatch(text('lifts'), /Dumbbell bench press/);
});

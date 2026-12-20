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

test('the first screen is today: header, This week and Plan settings rows, the first lift card, Start, then the rest (strength.html order)', () => {
  const pos = (id) => { const i = html.indexOf(`id="${id}"`); assert.ok(i > 0, id); return i; };
  const order = ['today-title', 'week-row', 'settings-row', 'gear-row', 'lead', 'start', 'guess', 'plan', 'gear-later', 'mark'].map(pos);
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  const panel = (id) => html.slice(html.indexOf(`<div id="${id}"`), html.indexOf('</div><!-- /' + id + ' -->'));
  for (const id of ['days', 'phase', 'short', 'superset', 'listen', 'kit']) assert.match(panel('settings-panel'), new RegExp(`id="${id}"`), `${id} sits in Plan settings`);
  for (const id of ['week', 'week-line', 'suggest']) assert.match(panel('week-panel'), new RegExp(`id="${id}"`), `${id} sits in This week`);
  assert.equal($('settings-panel').hidden, true, 'closed until tapped');
  assert.equal($('week-panel').hidden, true);
});

test('the program screen: Day A today, header with minutes, first lift then Start, rules and weekly sets; settings one tap away', () => {
  assert.equal(globalThis.document.documentElement.dataset.ready, 'strength');
  assert.equal(text('today-title'), 'Today · Day A · about 36 min');
  assert.equal(text('today-meta'), 'Split squat, bench, row · 22 sets · supersets');
  assert.match(text('lead-group'), /1\. Superset \(alternate 1A and 1B\) · rest 15 s between, 75 s after each pair/);
  assert.equal($('lead').childElementCount, 1, 'one big card before Start');
  assert.match(text('lead'), /Split squat3 × 8-12 each side \(aim 10\) · 10 lb each hand/);
  assert.equal(text('start'), 'Start Day A');
  assert.match(text('guess'), /^How heavy: weights are starting guesses\. After set 1/);
  assert.match(text('effort'), /^How hard: stop each set while you could still do 2 to 3 more good reps/);
  assert.equal($('plan').childElementCount, 4, 'the rest of pair 1, then three pairs');
  assert.match(text('plan'), /1\. Superset, continued · rest 15 s between, 75 s after each pair(Picture coming)?1BOne-arm dumbbell row/);
  assert.doesNotMatch(text('plan'), /guess/, 'no per-line guess notes');
  assert.match(text('week-sub'), /Day A next/);
  assert.match(text('settings-sub'), /3 days · Build · supersets/);
  assert.match(text('kit-line'), /Home kit: adjustable dumbbells to 52\.5 lb/);
  assert.equal($('days').childElementCount, 3);
  assert.equal($('days').children.find((b) => b.attrs['aria-checked'] === 'true').textContent, '3 days, full body');
  assert.equal($('week').childElementCount, 3);
  assert.equal($('superset').checked, true);
  assert.equal($('rules').childElementCount, 3);
  assert.match(text('weekly'), /quads 14/);
});

test('the This week and Plan settings rows open and close their panels in place', () => {
  $('settings-row').click();
  assert.equal($('settings-panel').hidden, false);
  assert.equal($('settings-row').attrs['aria-expanded'], 'true');
  $('week-row').click();
  assert.equal($('week-panel').hidden, false);
  $('settings-row').click();
  $('week-row').click();
  assert.equal($('settings-panel').hidden, true);
  assert.equal($('week-panel').hidden, true);
  assert.equal($('week-row').attrs['aria-expanded'], 'false');
});

test('the short-day switch and the plan show the same minutes', () => {
  const min = (t) => t.match(/about (\d+) min/)[1];
  const promised = min(text('short-line'));
  $('short').checked = true;
  $('short').change();
  assert.equal(min(text('today-title')), promised);
  assert.equal(min(text('short-line')), promised);
  $('short').checked = false;
  $('short').change();
});

test('tapping a lift opens its technique sheet: five cards in order, then the steps in words; Close comes back', () => {
  const squat = $('lead').all().find((e) => e.dataset.lift === 'split-squat');
  squat.click();
  assert.equal($('tech').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.equal(text('tech-title'), 'Split squat');
  // the plan's first lift is the easier split squat (owner, Dec 19): its cards in order, rep cards play on tap
  const cards = $('tech-cards').children.map((c) => c.dataset.card);
  // the way in: one full-size card a step (split squat: pick up, then step forward), then the rep
  assert.deepEqual([cards[0], cards[cards.indexOf('start') - 1], cards.at(-1)], ['setup-1', 'setup', 'mistake']);
  assert.ok(['start', 'bottom', 'up'].every((c) => cards.includes(c)));
  assert.equal($('tech-cards').children.find((c) => c.dataset.card === 'bottom').tagName, 'BUTTON', 'rep cards play on tap');
  assert.match(text('tech-steps'), /Set up 1.*Set up 2.*How deep back knee just above the floor.*Up in 1 s.*Each side.*Don't:/s);
  $('tech-close').click();
  assert.equal($('tech').hidden, true);
  assert.equal($('pick').hidden, false);
});

test('Your gear: a compact row near the top until opened once, a sheet of picture cards like the technique sheet, then a button under the plan', () => {
  assert.equal($('gear-row').hidden, false, 'a first-time lifter sees the row near the top');
  assert.equal(text('gear-row-title'), 'New to this gear? 30-second look ›');
  assert.equal(text('gear-row-sub'), 'dials, notches, pegs, clips, bands');
  assert.match(html, /<button id="gear-row"[^>]*><b id="gear-row-title">[^<]*<\/b><span id="gear-row-sub"><\/span><\/button>/, 'one slim row: title and its few words inside the button');
  assert.equal(text('gear-later'), 'Your gear: what the cards call each part');
  assert.equal($('gear').hidden, true);
  $('gear-row').click();
  assert.equal($('gear').hidden, false);
  assert.equal($('pick').hidden, true);
  assert.deepEqual($('gear-cards').children.map((c) => c.dataset.gear), ['dumbbells', 'light-dumbbells', 'bench', 'leg-attachment', 'leg-positions', 'ez-bar', 'bands']);
  assert.ok($('gear-cards').children.every((c) => c.className === 'st-tech-card' && /<svg class="st-fig" viewBox="0 0 200 275"/.test(c.innerHTML)), 'the technique sheet\'s card and size');
  assert.equal($('gear-steps').childElementCount, 7);
  assert.match(text('gear-steps'), /Adjustable dumbbells Named: dial \(one on each end\), plates, cradle\. Dials: set both in the cradle/);
  assert.match(text('gear-meta'), /7 cards/);
  assert.equal(JSON.parse(storage.get(KEY)).gearSeen, true, 'seen once is remembered on this phone');
  $('gear-close').click();
  assert.equal($('gear').hidden, true);
  assert.equal($('pick').hidden, false);
  assert.equal($('gear-row').hidden, true, 'after one look the top row steps aside');
  $('gear-later').click();
  assert.equal($('gear').hidden, false, 'still one tap away from under the plan');
  $('gear-done').click();
  assert.equal($('pick').hidden, false);
});

test('the way in plays on tap: Set up steps and Finish are buttons; reduced motion steps through the stills instead', async () => {
  const { openSheet, closeSheet } = await import('../../src/strength/technique-ui.js');
  openSheet('db-bench', { start: 'Start: 25 lb each hand' });
  const card = (id) => $('tech-cards').children.find((c) => c.dataset.card === id);
  assert.match(text('tech-meta'), /tap 0 to see the get in, 1, 2 or 3 to see the rep/);
  for (const id of ['setup-1', 'setup', 'finish']) assert.equal(card(id).tagName, 'BUTTON', `${id} plays on tap`);
  assert.equal(card('mistake').tagName, 'DIV', "the Don't card stays still");
  assert.equal(card('setup-1').attrs['aria-label'], 'Get in 1: tap to play the get in');
  assert.equal(card('finish').attrs['aria-label'], 'Finish safely: tap to play the way out');
  card('setup-1').click();
  assert.equal(card('setup-1').attrs['aria-pressed'], 'true', 'playing');
  card('setup').click(); // another card takes over: the first stops and shows its still again
  assert.equal(card('setup-1').attrs['aria-pressed'], 'false');
  assert.match(card('setup-1').innerHTML, /Tap to play/);
  card('setup').click();
  assert.equal(card('setup').attrs['aria-pressed'], 'false', 'a second tap stops it');
  assert.match(card('setup-1').innerHTML, /Start:.*25 lb each hand/s, 'the first Get in card keeps its weight line, with the set-up words');
  assert.doesNotMatch(card('setup').innerHTML, /Start:<\/tspan>/, 'the last Get in card shows only its own step');
  globalThis.matchMedia = (q) => ({ matches: q.includes('reduce') });
  try {
    const n = card('setup-1');
    n.click();
    assert.equal(n.dataset.shown, 'setup-2', 'reduced motion: the next still, no loop');
    n.click();
    assert.equal(n.dataset.shown, 'setup');
    assert.match(n.innerHTML, /Tap: next step/);
    n.click();
    assert.equal(n.dataset.shown, 'start');
    n.click();
    assert.equal(n.dataset.shown, 'setup-1', 'then back to step 1');
    card('finish').click();
    assert.equal(card('finish').dataset.shown, 'start', 'the way out starts at Start');
  } finally {
    delete globalThis.matchMedia;
  }
  closeSheet();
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
  assert.equal(text('exercise'), 'Split squat');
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
  assert.equal(text('target'), '10 reps each side × 10 lb each hand');
  assert.match(text('note'), /Starting guess: hit the top of the rep range with reps to spare\? One step heavier next set/);
  assert.equal(text('rir'), 'Stop while you could still do 2 to 3 more good reps');
  $('done').click();
  assert.equal($('rest').hidden, false);
  assert.equal(text('clock'), '0:15');
  assert.equal($('ask').hidden, false);
  assert.match(text('logged'), /Logged Split squat: 10 reps × 10 lb each hand/);
  extra.find((e) => e.dataset.adj === 'reps' && e.dataset.by === '1').click();
  extra.find((e) => e.dataset.adj === 'weight' && e.dataset.by === '-1').click();
  assert.match(text('logged'), /11 reps × 8 lb each hand/);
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
  assert.deepEqual(saved.lifts['split-squat'], { weight: 8, reps: 12, tempo: false, guess: false, last: 'hold' });
  assert.match(text('sum-saved'), /Saved on this phone/);
  $('again').click();
  assert.match(text('today-title'), /^Today · Day B/);
  assert.match(text('week'), /done ✓/);
});

test('mark done without the coach moves on to the next day and saves no lift numbers', () => {
  const before = JSON.stringify(JSON.parse(storage.get(KEY)).lifts);
  $('mark').click();
  const saved = JSON.parse(storage.get(KEY));
  assert.equal(saved.sessions[0].dayId, 'f3b');
  assert.equal(saved.sessions[0].coached, false);
  assert.equal(JSON.stringify(saved.lifts), before);
  assert.match(text('today-title'), /^Today · Day C/);
});

test('Equipment: unticking the bench swaps bench lifts; unticking leg curl swaps it, ticking brings it back', () => {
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
  assert.match(text('plan'), /Lying leg curl/, 'the home kit has the leg curl (owner, Dec 19)');
  const curl = box('leg curl');
  curl.checked = false;
  curl.change();
  assert.match(text('plan'), /leg curl instead if your leg attachment has it/);
  box('leg curl').checked = true;
  box('leg curl').change();
  assert.match(text('plan'), /Lying leg curl/);
});

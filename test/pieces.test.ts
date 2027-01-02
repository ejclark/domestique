// Every piece on every screen is known, new on purpose, or stops the release (tools/pieces, ADR 0135). Here the sorting, on plain boxes; tools/pieces/plants.mts plants real ones on the
// running pages, and the release check asks it of every screen its walks open (tools/e2e/run.mts, test/screens-today.test.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { heldAgainst, namesIn } from '../tools/pieces/names.mts';
import { ON_PURPOSE } from '../tools/pieces/on-purpose.ts';
import { misnamed, nameOf, sorted, stops, summary } from '../tools/pieces/sort.mts';

const main = namesIn([
  { file: 'a.css', text: '.st-ghost { color: red } .st-row > button:hover { color: red } [data-home] a { color: red } .nameless b { color: red }' },
  { file: 'src/a.ts', text: 'x.innerHTML = `<div class="st-tile ${on ? \'st-on\' : \'\'}"><details id="why"><summary>Why</summary></details></div>`; // the word share is no class' },
]);
const thing = (o) => ({ sort: 'control', tag: 'button', cls: [], id: '', up: [], say: 'Go on', name: 'Go on', act: '#a', ...o });
const held = (id, cls = [], data = []) => [{ id, cls, data }];
const catalog = { 'gauge.power': {} };
const ask = (things, purpose = {}) => sorted([{ where: 'here', things }], { catalog, purpose, main });
const fresh = (t, purpose?) => ask([thing(t)], purpose)[0].fresh;

test('a piece main has passes, and a new one is named with where it stands and both ways out', () => {
  for (const t of [{ cls: ['st-ghost'] }, { cls: ['st-ghost', 'brand-new-state'] }, { cls: ['st-tile'] }, { id: 'why' }, { up: held('', ['st-row']) }, { tag: 'a', up: held('', [], ['data-home']) }, { tag: 'summary', up: held('why') }]) assert.equal(fresh(t), null, JSON.stringify(t));
  for (const t of [{ cls: ['share'] }, { cls: ['new', 'st-ghost'] }, { id: 'new' }, { up: held('', ['new-row']) }, { up: held('', ['nameless']) }, { up: [] }, { tag: 'summary', up: [...held('', ['inner']), ...held('why')] }]) assert.ok(fresh(t), JSON.stringify(t));
  const looks = [{ where: 'the front door', things: [thing({ cls: ['share'], say: 'Share' })] }];
  const [line, ...rest] = stops(sorted(looks, { catalog, purpose: {}, main }), looks);
  assert.equal(rest.length, 0);
  assert.match(line, /control "share" \("Share"\) on the front door: nobody has accounted for it\. Draw it with a part from .*, or name it in tools\/pieces\/on-purpose\.[jt]s/);
});

test('names put together as the page runs, and elements of our own, are read too', () => {
  const m = namesIn([{ file: 'src/b.ts', text: "for (const k of ['cook', 'order']) h += `<button id=\"w-${k}\">`; customElements.define('lift-loop', X)" }, { file: 'src/c.ts', text: "export const FOOD = { onions: 1, tacos: 3, slaw: 4, 'salt (sea)': 2 }; x = `<i id=\"x-${f}\"><b id=\"z-${f}-${g}\">`" }, { file: 'b.css', text: 'lift-loop > video { top: 0 }' }, { file: 'b.html', text: '<style>.in-page { top: 0 }</style><script>a.filter(b)</script>' }]);
  assert.deepEqual(['w-cook', 'w-order', 'w-share', 'x-onions', 'z-tacos-slaw', 'z-tacos-new', 'x-salt (sea', 'y-cook', 'in-page', 'filter'].map(m.has), [true, true, false, true, true, false, false, false, true, false]);
  assert.equal(m.styles('lift-loop', 'video'), true);
  assert.equal(m.styles('lift-loop', 'canvas'), false);
});

test('a card or number without a name of its own needs a style rule: words near its holder are not enough', () => {
  assert.ok(fresh({ sort: 'card', tag: 'summary', up: held('why') }));
  assert.equal(fresh({ sort: 'number', tag: 'b', up: held('', ['nameless']) }), null);
});

test('a part of the library is known; a name the catalog lacks, or its clothes without a name, is not', () => {
  assert.deepEqual(ask([thing({ sort: 'part', part: 'gauge.power' })]).map((x) => [x.is, x.fresh]), [['known', null]]);
  assert.ok(fresh({ sort: 'part', part: 'gauge.powr' }));
  assert.ok(fresh({ sort: 'part', part: 'toString' }));
  assert.ok(fresh({ sort: 'card', cls: ['pt-gauge'] }));
});

test('which of two alike comes first makes no difference', () => {
  const old = thing({ cls: ['st-ghost'] }), copy = thing({ cls: ['st-ghost', 'pt-gauge'], say: 'the copy' });
  for (const two of [[old, copy], [copy, old]]) assert.deepEqual(ask(two).map((x) => [Boolean(x.fresh), x.say]), [[true, 'the copy']]);
});

test('a release is held against the main it was merged with, not the one that came after', () => {
  const [a, b] = ['a', 'b'].map((c) => c.repeat(40)), merge = `tree ${b}\nparent ${a}\nparent ${b}\nauthor x\n\nMerge\n\nparent ${b}\n`;
  for (const event of ['pull_request', 'push']) assert.equal(heldAgainst({ event, commit: merge }), a);
  assert.equal(heldAgainst({ event: 'workflow_dispatch', commit: merge }), 'main'); // a branch that took main in: its first parent is itself
  assert.equal(heldAgainst({ event: 'pull_request', commit: `tree ${b}\nparent ${a}\n\nOne` }), 'main');
});

test('named on purpose, it passes and is counted as that', () => {
  assert.equal(fresh({ cls: ['share'] }, { share: 'one screen only, until a second needs it' }), null);
  const looks = [{ where: 'a', things: [thing({ cls: ['share'] }), thing({ cls: ['st-ghost'] })] }, { where: 'b', things: [thing({ cls: ['st-ghost'], say: 'other words' })] }];
  const list = sorted(looks, { catalog, purpose: { share: 'x' }, main });
  assert.deepEqual(list.map((x) => [x.name, x.is, x.where.length]), [['st-ghost', 'unknown', 2], ['share', 'purpose', 1]]);
  assert.match(summary(list, looks), /^2 kinds of piece in 2 looks: 0 from the library, 1 new on purpose, 1 not accounted for/);
});

test('every control has a name that can be said, and no two that differ share one', () => {
  const on = (...things) => misnamed([{ where: 'here', things: things.map(thing) }]);
  assert.equal(on({ sort: 'part', part: 'atom.action', name: '', act: '#b' }).length, 1, 'a button drawn by the library still has to say its name');
  assert.equal(on({ sort: 'part', part: 'atom.action', name: 'Copy', act: '#b' }, { name: 'Copy', act: '#c' }).length, 1, 'and is compared with those drawn by hand');
  assert.deepEqual(on({ name: 'Go on' }, { name: 'Go back', act: '#b' }), []);
  assert.deepEqual(on({ name: 'Go on' }, { name: 'Go on' }), []); // the same thing twice
  assert.deepEqual(on({ name: 'Copy report' }, { name: 'Copy report', act: '{}' }), []); // nobody can tell from the page whether it is another
  assert.deepEqual(on({ name: '5' }), []);
  for (const name of ['', '×', '›']) assert.match(on({ name, cls: ['x'] })[0], /"x" has no name a screen reader can say/);
  assert.match(on({ name: 'Go on' }, { name: 'Go on', act: '#b' })[0], /^2 controls that do different things are all called "Go on"/);
});

test('what is named on purpose is still in our source, and says why', () => {
  const root = new URL('../', import.meta.url), src = (readdirSync(new URL('src/', root), { recursive: true }) as string[]).filter((f) => f.endsWith('.ts')).map((f) => `src/${f}`);
  const now = namesIn([...src, ...readdirSync(root).filter((f) => /\.(css|html)$/.test(f))].map((file) => ({ file, text: readFileSync(new URL(file, root), 'utf8') })));
  for (const [name, why] of Object.entries(ON_PURPOSE)) {
    assert.ok(now.has(name.split(' ')[0]), `${name} is gone from our source: take its line out of tools/pieces/on-purpose.ts`);
    assert.ok(why.trim().split(/\s+/).length >= 4, `${name}: say in a line why it isn't a part of the library yet`);
  }
  assert.equal(nameOf(thing({ up: held('', ['box']) })), 'box button'); // how one without a class or id is written there
});

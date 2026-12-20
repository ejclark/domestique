/**
 * Composition (src/part-tree.js): "What is this screen built from?" answered
 * by drawing it, so a builder or an agent can copy the shape of a working
 * screen. Found, not declared, so it can't drift; and it must agree with the
 * slots each piece declares, because readsOf trusts those slots.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG, draw } from '../../src/part-catalog.js';
import { mockData } from '../../src/part-mock.js';
import { usesAll, usedIn, treeText } from '../../src/part-tree.js';
import { namePart } from '../../src/parts.js';
import { catalogJson, trees } from '../../tools/parts/catalog.mjs';
import { compositionHtml } from '../../src/parts-page.js';

const uses = usesAll(CATALOG, mockData);

test('every gauge is built from a state word and a number', () => {
  for (const p of Object.values(CATALOG).filter((x) => x.level === 'molecule')) {
    assert.ok(uses[p.id].includes('atom.state'), `${p.id} draws a state word`);
    assert.ok(uses[p.id].includes('atom.number'), `${p.id} draws a number`);
  }
});

test('what a piece draws agrees with the slots it declares, both ways', () => {
  for (const p of Object.values(CATALOG)) {
    if (p.level === 'template') continue; // a template's holes take what the rider puts there
    const drawn = uses[p.id].filter((k) => CATALOG[k].level !== 'atom');
    assert.deepEqual([...drawn].sort(), [...(p.slots ?? [])].sort(), `${p.id}: drawn pieces = declared slots`);
  }
});

test('a cluster that draws a gauge it never declared is caught', () => {
  const sneaky = { ...CATALOG['cluster.ship'], id: 'cluster.sneaky', variants: { only: { label: 'x', render: (d, ctx) => ctx.slot('gauge.sleep') } }, default: 'only' };
  const u = usesAll({ ...CATALOG, 'cluster.sneaky': sneaky }, mockData);
  assert.deepEqual(u['cluster.sneaky'], ['gauge.sleep']);
  assert.notDeepEqual(u['cluster.sneaky'], sneaky.slots, 'the slots check above would fail it');
});

test('uses keeps draw order: the ride cluster draws power, heart rate, cadence top to bottom', () => {
  assert.deepEqual(uses['cluster.effort-now'], ['gauge.power', 'gauge.hr', 'gauge.cadence']);
});

test('used in is the reverse of built from', () => {
  const by = usedIn(uses);
  assert.ok(by['gauge.power'].includes('cluster.effort-now'));
  const gauges = Object.values(CATALOG).filter((x) => x.level === 'molecule').map((x) => x.id);
  assert.ok(gauges.every((g) => by['atom.number'].includes(g)), 'every gauge uses the number');
  assert.deepEqual(by['screen.ride'], [], 'nothing draws a page');
});

test('the tree text shows each level, indented, one piece a line', () => {
  const t = treeText('screen.ride', CATALOG, uses).split('\n');
  assert.equal(t[0], 'screen.ride  Ride: live');
  assert.equal(t[1], '└── cluster.effort-now  Effort right now');
  assert.match(t[2], /^ {4}├── gauge\.power {2}Power now$/);
  assert.ok(t.some((l) => /^ {4}│ {3}├── atom\.state {2}State word$/.test(l)));
  assert.equal(treeText('atom.number', CATALOG, uses), 'atom.number  Number', 'an atom is a leaf');
});

test('the catalogue JSON and --tree say the same as the gallery', () => {
  const ride = catalogJson().find((p) => p.id === 'cluster.effort-now');
  assert.deepEqual(ride.uses, uses['cluster.effort-now']);
  assert.ok(ride.usedIn.includes('screen.ride'));
  assert.match(trees('screen.lift'), /└── cluster\.fuel-today/);
  assert.match(trees(), /^screen\.ride/m, 'no id: every page');
  assert.throws(() => trees('gauge.nope'), /no part/);
  const html = compositionHtml('cluster.effort-now');
  assert.match(html, /Built from<\/span><a href="#gauge\.power">Power now<\/a>/);
  assert.match(html, /Used in<\/span><a href="#screen\.ride">/);
  assert.equal(compositionHtml('atom.source').includes('Built from'), false, 'an atom shows only where it is used');
});

test('a drawn screen names every atom it holds, not just its gauges', () => {
  const html = draw('screen.ride', mockData('on'), {});
  for (const id of ['screen.ride', 'cluster.effort-now', 'gauge.power', 'atom.state', 'atom.number']) assert.match(html, new RegExp(`data-part="${id.replace('.', '\\.')}"`), id);
  assert.equal(namePart('<span class="a">x</span>', 'atom.x'), '<span data-part="atom.x" class="a">x</span>');
  assert.equal(namePart('<span data-part="keep">x</span>', 'atom.x'), '<span data-part="keep">x</span>', 'an atom that names itself keeps its name');
  assert.equal(namePart('', 'atom.x'), '', 'a hidden atom draws nothing');
  assert.equal(namePart('plain words', 'atom.x'), 'plain words');
});

test('every drawn part names the variant that drew it', async () => {
  const { nameVariant } = await import('../../src/parts.js');
  const html = draw('cluster.effort-now', mockData('on'), { picks: { 'gauge.hr': 'arc' } });
  assert.match(html, /<section data-variant="[a-z-]+" class="pt-cluster/);
  assert.match(html, /<div data-variant="arc" class="pt-gauge pt-arc[^"]*" data-part="gauge\.hr"/);
  assert.match(html, /data-variant="chip" data-part="atom\.state"|data-part="atom\.state"[^>]*data-variant="chip"|data-variant="chip"[^>]*data-part="atom\.state"/);
  assert.equal(nameVariant('<b data-variant="x">1</b>', 'y'), '<b data-variant="x">1</b>', 'an inner name is kept');
  assert.equal(nameVariant('', 'y'), '');
});

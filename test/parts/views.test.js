/**
 * Templates, views and the bespoke organism (ADR 0011): templates take any
 * molecule or organism in their open spaces, views travel with the picks,
 * and a high-fidelity organism drawn whole is a first-class part.
 */
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { CATALOG, draw, idsAt } from '../../src/part-catalog.js';
import { fits, cleanView, readsOf } from '../../src/parts.js';
import { mockData } from '../../src/part-mock.js';
import { encode, decodeAll, loadViews, saveViews, VIEWS_KEY } from '../../src/part-picks.js';
import { builderHtml } from '../../src/parts-page.js';

const t = CATALOG['template.view'];

test('every level has parts: atoms, molecules, organisms, a template and pages', () => {
  for (const l of ['atom', 'molecule', 'organism', 'template', 'page']) assert.ok(idsAt(l).length > 0, l);
});

test('a template takes molecules and organisms, not atoms, templates or pages', () => {
  assert.ok(fits(t, CATALOG['gauge.protein']));
  assert.ok(fits(t, CATALOG['cluster.trace']));
  for (const id of ['atom.state', 'template.view', 'screen.ride']) assert.equal(fits(t, CATALOG[id]), false, id);
  assert.throws(() => draw('template.view', mockData('on'), { opts: { fill: ['screen.ride', null, null, null] } }), /doesn't fit/);
});

test('a view fills each space with its own part; an empty space says so', () => {
  const html = draw('template.view', mockData('on'), { variant: 'stack', opts: { fill: ['gauge.sleep', null, 'cluster.fuel-today', 'gauge.power'] } });
  assert.match(html, /data-part="gauge\.sleep"/);
  assert.match(html, /data-part="cluster\.fuel-today"/);
  assert.match(html, /class="pt-hole">Empty: pick a part/);
  assert.ok(html.indexOf('gauge.sleep') < html.indexOf('cluster.fuel-today'));
});

test('a view reads what fills it', () => {
  const r = readsOf(t, CATALOG, ['gauge.sleep', null, 'gauge.protein', null]);
  assert.deepEqual(r, ['fuel.protein', 'fuel.proteinTarget', 'recovery.sleep', 'recovery.sleepNeed']);
});

test('cleanView keeps four spaces, a real layout, fitting parts and a short name', () => {
  assert.deepEqual(cleanView({ name: 'x'.repeat(60), layout: 'nope', fill: ['gauge.hr', 'atom.state'] }, CATALOG), { name: 'x'.repeat(40), layout: 'hero', fill: ['gauge.hr', null, null, null] });
  assert.equal(cleanView(null, CATALOG).name, 'My view');
});

test('"Does the library cap fidelity?" No: the live trace is one organism drawn whole, in every state, with a lost sensor named', () => {
  const p = CATALOG['cluster.trace'];
  assert.equal(p.fidelity, 'bespoke');
  assert.equal(p.slots, undefined, 'no slots: drawn as one picture');
  assert.match(draw(p.id, mockData('on'), {}), /<svg class="trace-svg"/);
  assert.match(draw(p.id, mockData('missing'), {}), /data-dir="lost"/);
  assert.match(draw('template.view', mockData('on'), { variant: 'stack', opts: { fill: ['cluster.trace', null, null, null] } }), /trace-svg/, 'and it drops into a view like any part');
});

test('picks and views travel in one line; the v1 line still reads', () => {
  const views = [{ name: 'Morning', layout: 'hero', fill: ['gauge.hrv', 'gauge.sleep', 'gauge.resting-hr', 'cluster.bests'] }];
  const line = encode({ 'gauge.power': 'arc' }, views);
  assert.match(line, /^parts-picks v2 /);
  assert.deepEqual(decodeAll(line, CATALOG), { picks: { 'gauge.power': 'arc' }, views });
  assert.deepEqual(decodeAll('parts-picks v1 {"gauge.power":"arc"}', CATALOG), { picks: { 'gauge.power': 'arc' }, views: [] });
  assert.deepEqual(decodeAll('{"picks":{},"views":"x"}', CATALOG), { picks: {}, views: [] });
  assert.equal(encode({}), 'parts-picks v2 {"picks":{}}');
});

test('views are kept on the phone, at most 8, and survive a broken store', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  saveViews(storage, Array.from({ length: 10 }, (_, i) => ({ name: `v${i}`, layout: 'stack', fill: [] })));
  assert.equal(loadViews(storage, CATALOG).length, 8);
  mem.set(VIEWS_KEY, '{oops');
  assert.deepEqual(loadViews(storage, CATALOG), []);
  saveViews({ setItem: () => { throw new Error('full'); } }, []);
});

test('the builder offers every molecule and organism by product line, shows the preview and the saved views', () => {
  const draft = cleanView({ name: 'Mine', layout: 'hero', fill: ['gauge.protein', null, null, null] }, CATALOG);
  const html = builderHtml(draft, {}, 'under', [draft]);
  for (const id of [...idsAt('molecule'), ...idsAt('organism')]) assert.ok(html.includes(`value="${id}"`), id);
  const grid = builderHtml(cleanView({ name: 'G', layout: 'grid', fill: [] }, CATALOG), {}, 'on', []);
  for (const id of idsAt('organism')) assert.ok(!grid.includes(`value="${id}"`), `${id} offered for a small tile`);
  assert.match(grid, /Space 1, small tile/);
  for (const id of ['atom.state', 'template.view', 'screen.ride']) assert.ok(!html.includes(`value="${id}"`), id);
  for (const g of ['Ride', 'Recovery', 'Strength', 'Fuel', 'Team']) assert.ok(html.includes(`<optgroup label="${g}">`), g);
  assert.match(html, /value="gauge\.protein" selected/);
  assert.match(html, /data-layout="hero" aria-pressed="true"/);
  assert.match(html, /data-preview="under" aria-pressed="true"/);
  assert.match(html, /class="pt-screen pt-view pt-view-hero"/);
  assert.match(html, /<b>Mine<\/b>/);
});

test('every piece says how finished it is; only blind-tested pieces are standard', () => {
  const standard = Object.values(CATALOG).filter((p) => p.fidelity === 'standard').map((p) => p.id);
  for (const id of ['gauge.power', 'gauge.hr', 'gauge.cadence', 'cluster.effort-now', 'atom.state']) assert.ok(standard.includes(id), id);
  assert.equal(CATALOG['gauge.protein'].fidelity, 'draft');
  assert.match(builderHtml(cleanView({}, CATALOG), {}, 'on', []), /pt-view/);
});

test('"Why did that group turn into a column of letters?" A group needs a full-width space: small tiles take single gauges only, and a layout switch empties a space that no longer fits', () => {
  assert.throws(() => draw('template.view', mockData('on'), { variant: 'bento', opts: { fill: ['cluster.recovery-today', null, null, null] } }), /doesn't fit space 1/);
  assert.match(draw('template.view', mockData('on'), { variant: 'bento', opts: { fill: ['gauge.sleep', 'gauge.protein', 'gauge.reps', 'cluster.strength-set'] } }), /data-part="cluster\.strength-set"/);
  const v = cleanView({ layout: 'grid', fill: ['gauge.hr', 'cluster.bests', null, null] }, CATALOG);
  assert.deepEqual(v.fill, ['gauge.hr', null, null, null]);
  for (const layout of Object.keys(t.variants)) assert.doesNotThrow(() => draw('template.view', mockData('on'), { variant: layout }), layout);
});

test('a piece\'s own variant class never reuses a layout class (a section named pt-grid took the inner grid\'s rules)', () => {
  for (const p of Object.values(CATALOG)) {
    if (p.level === 'atom') continue;
    for (const v of Object.keys(p.variants)) {
      const html = draw(p.id, mockData('on'), { variant: v });
      const outer = html.match(/^<[a-z]+[^>]*? class="([^"]+)"/)[1].split(" "); // the class wherever it sits in the tag
      for (const bad of ['pt-grid', 'pt-bento', 'pt-pair']) assert.ok(!outer.includes(bad), `${p.id} ${v}: outer element has ${bad}`);
    }
  }
});

test('"Does the dashed line mean the same on both curves?" The parts curve draws the last 6 weeks faint, not dashed, since the app\'s own curve dashes the last ride', () => {
  const html = draw('cluster.bests', mockData('on'), { variant: 'curve' });
  assert.match(html, /faint line: last 6 weeks/);
  assert.doesNotMatch(html, /dashed/);
  const css = readFileSync(new URL('../../parts.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css.match(/\.pt-curve \.pt-recent \{[^}]*\}/)[0], /dasharray/);
});

test('the ship cluster carries auto-reverts, so pulse.html can be rebuilt from it with nothing missing', () => {
  assert.match(draw('cluster.ship', mockData('over'), {}), /Auto-reverts, 24 h<\/span><span class="pt-number[^>]*><b>2<\/b>/);
});

test('recovery data says what it really is: HRV is the 7-day average readiness judges, and keys with no real source yet say so', async () => {
  const { DATA } = await import('../../src/parts.js');
  assert.match(DATA['recovery.hrv'].what, /7-day average/);
  assert.match(DATA['recovery.sleepNeed'].from, /not a setting yet/);
  assert.match(DATA['recovery.restingNormal'].from, /not built yet/);
  assert.equal(CATALOG['gauge.hrv'].title, 'HRV, 7-day average');
});

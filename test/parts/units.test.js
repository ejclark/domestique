/**
 * The parts' pure pieces: state edges on both sides, words, picks kept and
 * carried out, best-power rows, and the gallery's HTML and options.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateOf, gapOf, stateWords, round, variantFor } from '../../src/parts.js';
import { fmt, esc } from '../../src/part-atoms.js';
import { at } from '../../src/part-gauges.js';
import { bestsRows, closest } from '../../src/part-clusters.js';
import { lengthLabel } from '../../src/format.js';
import { clean, withPick, encode, decode, load, save, PICKS_KEY } from '../../src/part-picks.js';
import { CATALOG } from '../../src/part-catalog.js';
import { galleryHtml, readOptions, piecesFor } from '../../src/parts-page.js';

test('state edges: 179.9 under, 180 on, 200 on, 200.1 over a 180-200 band; no reading is missing; no band is none', () => {
  const b = [180, 200];
  assert.equal(stateOf(179.9, b), 'under');
  assert.equal(stateOf(180, b), 'on');
  assert.equal(stateOf(200, b), 'on');
  assert.equal(stateOf(200.1, b), 'over');
  assert.equal(stateOf(null, b), 'missing');
  assert.equal(stateOf(NaN, b), 'missing');
  assert.equal(stateOf(190, null), 'none');
});

test('gap and words: 163 W on 180-200 is "17 W under"; 238 is "38 W over"; custom words for a normal range', () => {
  assert.equal(gapOf(163, [180, 200]), 17);
  assert.equal(gapOf(190, [180, 200]), 0);
  assert.equal(gapOf(null, [180, 200]), null);
  assert.equal(stateWords(163, [180, 200], { unit: 'W' }), '17 W under');
  assert.equal(stateWords(238, [180, 200], { unit: 'W' }), '38 W over');
  assert.equal(stateWords(190, [180, 200], { unit: 'W' }), 'on target');
  assert.equal(stateWords(38, [46, 62], { unit: 'ms', under: 'below your normal' }), '8 ms below your normal');
  assert.equal(stateWords(5.9, [7, 9], { unit: 'h', under: 'short of your aim' }), '1.1 h short of your aim');
  assert.equal(stateWords(null, [7, 9]), 'no reading');
  assert.equal(stateWords(8, null), '');
});

test('numbers: whole above 10, one decimal below; a dash for no reading, never 0', () => {
  assert.equal(round(17.4), 17);
  assert.equal(round(1.14), 1.1);
  assert.equal(fmt(7.6), '7.6');
  assert.equal(fmt(191), '191');
  assert.equal(fmt(0), '0');
  assert.equal(fmt(null), '–');
  assert.equal(fmt(undefined), '–');
});

test('esc makes text safe for HTML', () => {
  assert.equal(esc('<b>"x" & \'y\'</b>'), '&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
});

test('scale position clamps to 0-1', () => {
  assert.equal(at(150, [100, 200]), 0.5);
  assert.equal(at(50, [100, 200]), 0);
  assert.equal(at(250, [100, 200]), 1);
});

test('variant: a real pick wins, an unknown pick falls back to the default', () => {
  const p = CATALOG['gauge.power'];
  assert.equal(variantFor(p, { 'gauge.power': 'arc' }), 'arc');
  assert.equal(variantFor(p, { 'gauge.power': 'nope' }), 'bar');
  assert.equal(variantFor(p, {}), 'bar');
});

test('picks keep only real, non-default choices; picking the default clears the pick', () => {
  assert.deepEqual(clean({ 'gauge.power': 'arc', 'gauge.hr': 'bar', 'gauge.nope': 'arc', 'gauge.cadence': 'nope' }, CATALOG), { 'gauge.power': 'arc' });
  const p = withPick({}, 'gauge.power', 'arc', CATALOG);
  assert.deepEqual(p, { 'gauge.power': 'arc' });
  assert.deepEqual(withPick(p, 'gauge.power', 'bar', CATALOG), {});
});

test('picks round-trip as one copied line, and junk reads as no picks', () => {
  const picks = { 'gauge.power': 'arc', 'atom.state': 'dot' };
  assert.deepEqual(decode(encode(picks), CATALOG), picks);
  assert.deepEqual(decode(JSON.stringify(picks), CATALOG), picks);
  assert.deepEqual(decode('hello', CATALOG), {});
  assert.deepEqual(decode(null, CATALOG), {});
});

test('picks are kept on the phone and survive a broken or missing store', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  save(storage, { 'gauge.power': 'arc' });
  assert.deepEqual(load(storage, CATALOG), { 'gauge.power': 'arc' });
  mem.set(PICKS_KEY, '{oops');
  assert.deepEqual(load(storage, CATALOG), {});
  assert.deepEqual(load(null, CATALOG), {});
  save({ setItem: () => { throw new Error('full'); } }, {});
});

test('best power rows: gap per length, and the closest record (5 min, 8 W short)', () => {
  const rows = bestsRows([{ sec: 60, w: 390 }, { sec: 300, w: 262 }], [{ sec: 60, w: 372 }, { sec: 300, w: 254 }]);
  assert.deepEqual(rows.map((r) => r.gap), [18, 8]);
  assert.equal(closest(rows).sec, 300);
  assert.equal(closest(bestsRows([{ sec: 60, w: 390 }], [])), null);
  assert.deepEqual(bestsRows(null, null), []);
  assert.deepEqual([5, 60, 300, 3600].map((s) => lengthLabel(s, { short: true })), ['5 s', '1 min', '5 min', '1 h']);
});

test('the gallery shows every piece by level with a Pick button per variant, the picked one pressed', () => {
  const html = galleryHtml({}, { 'gauge.power': 'arc' });
  for (const p of Object.values(CATALOG)) {
    assert.match(html, new RegExp(`id="${p.id.replace('.', '\\.')}"`), p.id);
    for (const v of Object.keys(p.variants)) assert.ok(html.includes(`data-pick="${p.id}" data-variant="${v}"`), `${p.id} ${v}`);
  }
  assert.match(html, /data-pick="gauge\.power" data-variant="arc" aria-pressed="true"/);
  assert.match(html, /data-pick="gauge\.power" data-variant="bar" aria-pressed="false"/);
  assert.ok(['Atoms:', 'Molecules:', 'Organisms:', 'Templates:', 'Pages:'].every((h, i, a) => html.indexOf(h) >= 0 && (i === 0 || html.indexOf(a[i - 1]) < html.indexOf(h))));
});

test('gallery options narrow to pieces, a level and states', () => {
  const o = readOptions('?only=gauge.power,cluster.bests&states=on,missing&picks=%7B%7D');
  assert.deepEqual(o.only, ['gauge.power', 'cluster.bests']);
  assert.deepEqual(o.states, ['on', 'missing']);
  assert.equal(o.picks, '{}');
  assert.equal(o.bare, false);
  assert.equal(readOptions('?bare').bare, true);
  assert.equal((galleryHtml({ only: ['gauge.power'], variants: ['arc'] }, {}).match(/class="gal-col"/g) ?? []).length, 1, 'one variant column');
  assert.deepEqual(piecesFor(o).map((p) => p.id), ['gauge.power', 'cluster.bests']);
  assert.ok(piecesFor({ level: 'page' }).every((p) => p.level === 'page'));
  const one = galleryHtml({ only: ['gauge.power'], states: ['missing'] }, {});
  assert.equal((one.match(/class="gal-state"/g) ?? []).length, 5, 'one state in each of five variants');
});

test('round edges: 10.4 is whole, 1.16 rounds to 1.2, not down', () => {
  assert.equal(round(10.4), 10);
  assert.equal(round(9.96), 10);
  assert.equal(round(17.6), 18);
  assert.equal(round(1.16), 1.2);
  assert.equal(round(-1.16), -1.2);
});

test('tracked records group.key reads only; arrays, missing groups and symbols pass through untouched', async () => {
  const { tracked } = await import('../../src/parts.js');
  const { data, seen } = tracked({ live: { power: 1 }, list: [1, 2], none: null });
  assert.deepEqual(data.list, [1, 2]);
  assert.equal(data.none, null);
  assert.equal(data.live.power, 1);
  void data.live[Symbol.iterator];
  void data[Symbol.toStringTag];
  assert.deepEqual([...seen], ['live.power']);
});

test('a forced variant that does not exist falls back to the pick, then the default', async () => {
  const { draw } = await import('../../src/part-catalog.js');
  const { mockData } = await import('../../src/part-mock.js');
  assert.match(draw('gauge.power', mockData('on'), { variant: 'nope', picks: { 'gauge.power': 'arc' } }), /pt-gauge pt-arc/);
  assert.match(draw('gauge.power', mockData('on'), { variant: 'nope' }), /pt-gauge pt-bar/);
  assert.throws(() => draw('gauge.nope', {}), /no part gauge\.nope/);
});

test('the catalog check names a missing title or question, a bad slot level and an atom that reads data', async () => {
  const { checkCatalog } = await import('../../src/parts.js');
  const v = { a: { label: 'a', render: () => '' } };
  const bad = checkCatalog({
    't.a': { id: 't.a', level: 'molecule', fidelity: 'draft', title: 'T', question: '', default: 'a', variants: v, states: ['on'] },
    't.b': { id: 't.b', level: 'molecule', title: '', question: 'Q?', default: 'a', variants: v, states: ['on'] },
    't.c': { id: 't.c', level: 'atom', title: 'T', question: 'Q?', default: 'a', variants: v, reads: ['live.power'] },
    't.d': { id: 't.d', level: 'molecule', title: 'T', question: 'Q?', default: 'a', variants: v, states: ['on'], slots: ['t.e'] },
    't.e': { id: 't.e', level: 'organism', title: 'T', question: 'Q?', default: 'a', variants: v, states: ['on'] },
  });
  assert.equal(bad.filter((b) => b.includes('needs a title')).length, 2);
  assert.ok(bad.some((b) => b.startsWith('t.c: an atom reads no data')));
  assert.ok(bad.some((b) => b.startsWith("t.d: molecule can't hold organism")));
});

test('shot specs: name, query, height and width, with phone defaults; odd names refused', async () => {
  const { parseShot } = await import('../../tools/parts/shoot.mjs');
  assert.deepEqual(parseShot('a-1:only=gauge.power'), { name: 'a-1', query: 'only=gauge.power', height: 1600, width: 412 });
  assert.deepEqual(parseShot('b:x=1:900:1300'), { name: 'b', query: 'x=1', height: 900, width: 1300 });
  assert.throws(() => parseShot('../x:y'), /bad shot name/);
});

test('live gauges zoom to the band: 180-200 W on a 200 W FTP draws 133-248 W, so the band is a fifth of the bar, not a fifteenth', async () => {
  const { scaleFor, SPECS } = await import('../../src/part-gauges.js');
  const power = SPECS.find((s) => s.id === 'gauge.power');
  const d = { rider: { ftp: 200 } };
  assert.deepEqual(scaleFor(power, d, [180, 200]), [133, 248]);
  assert.deepEqual(scaleFor(power, d, null), [0, 300], 'no band: the absolute scale');
  assert.deepEqual(scaleFor(power, d, [20, 40]), [0, 60], 'capped at the absolute scale');
  const sleep = SPECS.find((s) => s.id === 'gauge.sleep');
  assert.deepEqual(scaleFor(sleep, {}, [7, 9]), [0, 11], 'recovery gauges keep their absolute scale');
});

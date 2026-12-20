/**
 * Part health (src/part-health.js): every piece, variant and mock state gets
 * a cell checked from its drawing; a broken piece fails the matching check
 * with words that say what broke; the agent twin (npm run parts:health
 * --json) and the gallery's Health section show the same data.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { CATALOG } from '../../src/part-catalog.js';
import { healthOf, healthAll, healthCounts, healthText, healthHtml, statesOf, stateWordsIn, inlineColour, CHECKS } from '../../src/part-health.js';
import { readOptions } from '../../src/parts-page.js';
import { MOCK_LABELS } from '../../src/part-mock.js';

const rows = healthAll(CATALOG);
const check = (cell, id) => cell.checks.find((c) => c.id === id);

/** A molecule drawn by `html(data)`, reading `reads`. */
const molecule = (id, html, reads = ['live.power']) => ({
  id, level: 'molecule', fidelity: 'draft', title: id, question: 'Test?', default: 'only', reads, states: ['on', 'under'],
  variants: { only: { label: 'Only', render: html } },
});
const organism = (id, html) => ({ ...molecule(id, html), level: 'organism' });
const atom = (id, html) => ({ id, level: 'atom', fidelity: 'draft', title: id, question: 'Test?', default: 'only', samples: [{}], variants: { only: { label: 'Only', render: html } } });
const gauge = (inner, attrs = '') => `<div class="pt-gauge" data-part="gauge.t" data-state="on"${attrs}>${inner}</div>`;
const words = '<span class="pt-state pt-chip" data-state="on">on target</span>';
const cellOf = (piece, state = 'on') => healthOf(piece.id, 'only', state, { catalog: { ...CATALOG, [piece.id]: piece } });

test('every catalogue piece gets a row, and every variant a cell in each of its states (atoms: each sample)', () => {
  assert.deepEqual(rows.map((r) => r.id), Object.keys(CATALOG));
  for (const p of Object.values(CATALOG)) {
    const r = rows.find((x) => x.id === p.id);
    const want = Object.keys(p.variants).flatMap((v) => statesOf(p).map((s) => `${v}|${s}`));
    assert.deepEqual(r.cells.map((c) => `${c.variant}|${c.state}`), want, p.id);
    assert.ok(want.length > 0, `${p.id} has cells`);
  }
});

test('every cell runs every check, by its stable id, in the same order', () => {
  for (const r of rows) for (const c of r.cells) assert.deepEqual(c.checks.map((k) => k.id), Object.keys(CHECKS), `${r.id} ${c.variant} ${c.state}`);
});

test('today\'s real catalogue: no cell fails (the contract test enforces the same rules)', () => {
  const n = healthCounts(rows);
  assert.equal(n.fail, 0, healthText(rows).split('\n').filter((l) => / fail /.test(l)).join('\n'));
  assert.equal(n.cells, n.ok + n.warn + n.fail);
});

test('"Does it draw?" A piece that throws fails renders with its message, and the other checks say they could not run', () => {
  const c = cellOf(molecule('gauge.t', () => { throw new Error('boom'); }));
  assert.equal(c.status, 'fail');
  assert.equal(check(c, 'renders').ok, false);
  assert.equal(check(c, 'renders').words, 'fail: throws "boom"');
  assert.equal(c.words, 'fail: throws "boom"');
  for (const id of Object.keys(CHECKS).slice(1)) assert.equal(check(c, id).ok, null, id);
  assert.equal(c.score, 0);
  const fine = cellOf(molecule('gauge.t', () => gauge(words)));
  assert.equal(check(fine, 'renders').ok, true);
  assert.equal(fine.status, 'ok');
  assert.equal(fine.score, 100);
});

test('"Is anything there?" A gauge that draws nothing fails; an atom may draw nothing (a hidden trend)', () => {
  const empty = cellOf(molecule('gauge.t', () => ''));
  assert.equal(check(empty, 'non-empty').ok, false);
  assert.equal(check(empty, 'non-empty').words, 'fail: draws nothing');
  const blankTags = cellOf(molecule('gauge.t', () => '<div class="pt-gauge" data-part="gauge.t"> </div>'));
  assert.equal(check(blankTags, 'non-empty').ok, false, 'tags with no text and no picture draw nothing');
  const svgOnly = cellOf(molecule('gauge.t', () => '<div class="pt-gauge" data-part="gauge.t" data-state="on"><svg></svg></div>'));
  assert.equal(check(svgOnly, 'non-empty').ok, true, 'a picture is something');
  const dash = cellOf(molecule('gauge.t', () => '<div class="pt-gauge" data-part="gauge.t" data-state="missing"><b>–</b></div>'));
  assert.equal(check(dash, 'non-empty').ok, true, 'one character is something');
  const h3 = cellOf(molecule('gauge.t', () => `<h3 class="pt-gauge" data-part="gauge.t" data-state="on">${words}</h3>`));
  assert.equal(check(h3, 'names').ok, true, 'a root tag with a digit (h3) is still read');
  const hidden = cellOf(atom('atom.t', () => ''), 0);
  assert.equal(check(hidden, 'non-empty').ok, true);
  assert.equal(check(hidden, 'names').ok, null);
  assert.equal(hidden.status, 'ok');
});

test('"Can an agent find it on the page?" A root without data-part, or a gauge without data-state, warns and says which', () => {
  const noPart = cellOf(molecule('gauge.t', () => `<div class="pt-gauge" data-state="on">${words}</div>`));
  assert.equal(noPart.status, 'warn');
  assert.equal(check(noPart, 'names').words, 'warn: root has no data-part');
  const wrongPart = cellOf(molecule('gauge.t', () => `<div class="pt-gauge" data-part="gauge.other" data-state="on">${words}</div>`));
  assert.equal(check(wrongPart, 'names').words, 'warn: root has data-part says gauge.other');
  const noState = cellOf(molecule('gauge.t', () => `<div class="pt-gauge" data-part="gauge.t">${words}</div>`));
  assert.equal(check(noState, 'names').words, 'warn: root has no data-state');
  assert.equal(noState.words, 'warn: root has no data-state');
  const named = cellOf(molecule('gauge.t', () => gauge(words)));
  assert.equal(check(named, 'names').words, 'ok: root names its part, variant and state');
  const cluster = cellOf(organism('cluster.t', () => `<section class="pt-cluster" data-part="cluster.t">${words}</section>`));
  assert.equal(check(cluster, 'names').ok, true, 'a cluster carries no state of its own');
  assert.match(cellOf(molecule('gauge.t', () => gauge(words))).checks[2].words, /variant/, 'data-variant comes from renderPiece');
});

test('"Am I on target?" A state shown without words fails, naming the state; with words it passes', () => {
  const blank = cellOf(molecule('gauge.t', () => gauge('<span class="pt-state pt-chip" data-state="under"></span><b>163</b>')));
  assert.equal(check(blank, 'state-words').ok, false);
  assert.equal(check(blank, 'state-words').words, 'fail: state under shown without words');
  const iconOnly = cellOf(molecule('gauge.t', () => gauge('<span class="pt-state pt-dot" data-state="on"><i aria-hidden="true"></i></span>')));
  assert.equal(check(iconOnly, 'state-words').ok, false, 'a dot with no words is a mark standing alone');
  const none = cellOf(molecule('gauge.t', () => gauge('<b>191</b>')));
  assert.equal(check(none, 'state-words').words, 'fail: no state words for "on"');
  const dot = cellOf(molecule('gauge.t', () => gauge('<span class="pt-state pt-dot" data-state="on"><i aria-hidden="true"></i>on target</span>')));
  assert.equal(check(dot, 'state-words').words, 'ok: 1 state in words');
  const quiet = cellOf(organism('cluster.t', () => '<section class="pt-cluster" data-part="cluster.t"><table><tr><td>5 s</td></tr></table></section>'));
  assert.equal(check(quiet, 'state-words').words, 'ok: no state shown');
  assert.equal(check(cellOf(atom('atom.t', () => '<span class="pt-state" data-state="on"></span>'), 0), 'state-words').ok, null, 'an atom is the word itself');
});

test('"Does day mode reach it?" An inline colour fails with the value and where; a token through var() passes', () => {
  for (const [attr, value] of [['style', 'color:#ff0000'], ['style', 'background: rgb(1, 2, 3)'], ['fill', '#abc'], ['stroke', 'hsl(10 50% 50%)']]) {
    const c = cellOf(molecule('gauge.t', () => gauge(words, ` ${attr}="${value}"`)));
    assert.equal(check(c, 'no-inline-colour').ok, false, `${attr}=${value}`);
    assert.match(check(c, 'no-inline-colour').words, new RegExp(`^fail: inline colour .+ in ${attr}$`));
  }
  assert.equal(check(cellOf(molecule('gauge.t', () => gauge(words, ' style="color:#ff0000"'))), 'no-inline-colour').words, 'fail: inline colour #ff0000 in style');
  for (const attrs of [' style="--cj-sw: var(--ok)"', ' href="#gauge-power"', ' fill="var(--accent)"']) {
    assert.equal(check(cellOf(molecule('gauge.t', () => gauge(words, attrs))), 'no-inline-colour').ok, true, attrs);
  }
  assert.equal(inlineColour('<a href="#abc">x</a>'), null, 'a link to #abc is not a colour');
});

test('"What does it depend on?" An undeclared read fails naming the key; declaring it passes', () => {
  const sneaky = molecule('gauge.t', (d) => gauge(`${words}<b>${d.live.power}</b><i>${d.live.hr}</i>`), ['live.power']);
  const c = cellOf(sneaky);
  assert.equal(check(c, 'declared-reads').ok, false);
  assert.equal(check(c, 'declared-reads').words, 'fail: reads live.hr without declaring it');
  const two = cellOf(molecule('gauge.t', (d) => gauge(`${words}${d.live.hr}${d.live.cadence}`), ['live.power']));
  assert.equal(check(two, 'declared-reads').words, 'fail: reads live.cadence, live.hr without declaring them');
  const otherGroup = cellOf(molecule('gauge.t', (d) => gauge(`${words}${d.rider.ftp}`), ['live.power']));
  assert.equal(otherGroup.words, 'fail: throws "Cannot read properties of undefined (reading \'ftp\')"', 'a whole undeclared group is not handed over, so the draw itself breaks');
  const honest = cellOf(molecule('gauge.t', (d) => gauge(`${words}<b>${d.live.power}</b><i>${d.live.hr}</i>`), ['live.power', 'live.hr']));
  assert.equal(check(honest, 'declared-reads').words, 'ok: reads only what it declares');
  assert.equal(check(cellOf(atom('atom.t', () => '<span>x</span>'), 0), 'declared-reads').ok, null);
});

test('status: a fail outranks a warn; the cell\'s words are the worst check\'s words; score counts applicable checks', () => {
  const both = cellOf(molecule('gauge.t', () => `<div class="pt-gauge" data-state="on" style="color:#fff">${words}</div>`));
  assert.equal(both.status, 'fail');
  assert.equal(both.words, 'fail: inline colour #fff in style');
  assert.equal(both.score, 67, '4 of 6 applicable checks pass');
  const atomCell = cellOf(atom('atom.t', () => '<span>x</span>'), 0);
  assert.equal(atomCell.score, 100, 'n/a checks do not count against an atom');
});

test('stateWordsIn reads each state word whatever the attribute order', () => {
  assert.deepEqual(stateWordsIn('<span data-part="atom.state" class="pt-state pt-chip" data-state="on">on target</span><span data-state="over" class="pt-state">12 W <i></i>over</span>'), [{ state: 'on', words: 'on target' }, { state: 'over', words: '12 W over' }]);
  assert.deepEqual(stateWordsIn('<span class="pt-statement">x</span>'), [], 'pt-statement is not pt-state');
  assert.deepEqual(stateWordsIn('<h2 class="pt-state" data-state="on">on target</h2>'), [{ state: 'on', words: 'on target' }], 'a tag with a digit');
  assert.deepEqual(stateWordsIn('<span class="pt-state" data-state="on"></span><b>191</b>'), [{ state: 'on', words: '' }], 'an empty word stops at its own close tag');
});

test('the agent twin: --json equals the gallery\'s data, and text mode is one fact per line', () => {
  const json = JSON.parse(execFileSync('node', ['tools/parts/health.mjs', '--json'], { encoding: 'utf8' }));
  assert.deepEqual(json, JSON.parse(JSON.stringify(rows)));
  const text = execFileSync('node', ['tools/parts/health.mjs'], { encoding: 'utf8' }).trim().split('\n');
  const cells = rows.reduce((a, r) => a + r.cells.length, 0);
  assert.equal(text.length, cells + 1);
  assert.ok(text.slice(0, -1).every((l) => /^cell: \S+ \S+ \S+: (ok|warn|fail) \d+%/.test(l)));
  assert.match(text.at(-1), new RegExp(`^cells: ${cells} \\(ok \\d+, warn \\d+, fail \\d+\\)$`));
  assert.ok(text.includes('cell: atom.number inline sample-1: ok 100%'), 'atom samples count from 1');
  assert.ok(text.includes('cell: gauge.power bar on: ok 100%'), 'mock states by name');
  const one = JSON.parse(execFileSync('node', ['tools/parts/health.mjs', '--id', 'gauge.power', '--json'], { encoding: 'utf8' }));
  assert.deepEqual(one.map((r) => r.id), ['gauge.power']);
});

test('the gallery section shows every cell with its status in words (never colour alone) and every check\'s words', () => {
  const html = healthHtml(rows, MOCK_LABELS);
  assert.match(html, /<h2 class="gal-level" id="health">Health<\/h2>/);
  const cells = [...html.matchAll(/<details class="hl-cell" data-status="(ok|warn|fail)" data-cell="([^"]+)">/g)];
  const flat = rows.flatMap((r) => r.cells.map((c) => ({ ...c, id: r.id })));
  assert.equal(cells.length, flat.length);
  cells.forEach((m, i) => {
    assert.equal(m[1], flat[i].status);
    assert.equal(m[2], `${flat[i].id}|${flat[i].variant}|${flat[i].state}`);
  });
  for (const r of rows) assert.ok(html.includes(`data-row="${r.id}"`), r.id);
  assert.match(html, /<span class="hl-word">ok<\/span>/);
  assert.match(html, /<b>declared-reads<\/b> ok: reads only what it declares/);
  assert.match(html, /On target<\/span>/, 'states read as the gallery captions');
  assert.match(html, /inline · sample 1<\/span>/, 'atom samples count from 1');
  assert.doesNotMatch(html, /data-part=/, 'health cells never pose as parts');
  const broken = healthHtml([{ id: 'gauge.t', level: 'molecule', title: 'T', cells: [{ variant: 'only', state: 'on', ...cellOf(molecule('gauge.t', () => gauge(words, ' style="color:#f00"'))) }] }], MOCK_LABELS);
  assert.match(broken, /data-status="fail"[\s\S]*<span class="hl-word">fail: inline colour #f00 in style<\/span>/);
  assert.match(broken, /0 of 1 ok, 1 fail/);
});

test('the gallery wires Health after first paint, alone with ?health, hidden with ?bare, styled by job with 44 px cells', () => {
  assert.equal(readOptions('?health').health, true);
  assert.equal(readOptions('').health, false);
  const page = readFileSync('src/parts-page.js', 'utf8');
  const fn = page.slice(page.indexOf('function health('), page.indexOf('/** Fill the Built from'));
  assert.match(fn, /requestIdleCallback/);
  assert.match(fn, /opts\.bare \|\|/);
  assert.match(readFileSync('parts.html', 'utf8'), /<section id="parts-health" class="hl" hidden><\/section>/);
  const css = readFileSync('parts.css', 'utf8');
  assert.match(css, /\.hl-cell summary \{ min-height: 44px;/);
  for (const [s, tok] of [['ok', 'ok'], ['warn', 'warn'], ['fail', 'bad']]) assert.match(css, new RegExp(`\\.hl-cell\\[data-status="${s}"\\] \\{ border-left-color: var\\(--${tok}\\); \\}`));
  assert.match(css, /\.gal-bare \.hl \{ display: none; \}/);
});

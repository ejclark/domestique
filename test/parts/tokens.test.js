/**
 * Colour jobs (src/tokens.js): every custom property in theme.css is declared
 * with a job, a kind and, for colours drawn as text or a mark, the surfaces it
 * must read on. "Which colour do I use for a lost sensor?" is answered by the
 * registry, and a token added without a job, or a pair that drops under its
 * contrast need by night or day, fails here before a rider squints.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tokensJson, tokensText } from '../../tools/parts/tokens.mjs';
import { colourJobsHtml } from '../../src/part-colours.js';
import { esc } from '../../src/part-atoms.js';
import { TOKENS, KINDS, parseTheme, declaredNames, coverage, pairChecks, contrast, toHex, tokenTable } from '../../src/tokens.js';

const theme = readFileSync(new URL('../../theme.css', import.meta.url), 'utf8');

test('every custom property in theme.css is declared in the registry, and every declared token exists in theme.css', () => {
  const { undeclared, orphans } = coverage(theme);
  assert.deepEqual(undeclared, [], `declare a job and kind in src/tokens.js for: ${undeclared.join(', ')}`);
  assert.deepEqual(orphans, [], `in src/tokens.js but not theme.css: ${orphans.join(', ')}`);
  assert.equal(declaredNames(theme).length, Object.keys(TOKENS).length);
});

test('the coverage check catches a token added with no job, and a declaration left behind', () => {
  const css = ':root { --bg: #000; --glitter: #ff00ff; }\n:root[data-theme="day"] { --bg: #fff; --sparkle: var(--glitter); }';
  const reg = { bg: { kind: 'surface', job: 'x' }, gone: { kind: 'ink', job: 'y' } };
  assert.deepEqual(coverage(css, reg), { undeclared: ['glitter', 'sparkle'], orphans: ['gone'] });
  // a property set inside any other rule counts too, and var() uses and comments don't
  assert.deepEqual(declaredNames('/* --note: 1 */ .x { color: var(--bg); --local: 2px }'), ['local']);
});

test('every token has a plain job sentence and a known kind; every pair names a declared surface and a real need', () => {
  for (const [name, t] of Object.entries(TOKENS)) {
    assert.ok(KINDS[t.kind], `--${name}: kind "${t.kind}" is not one of ${Object.keys(KINDS).join(', ')}`);
    assert.ok(typeof t.job === 'string' && t.job.trim().length >= 20 && /[.]$/.test(t.job.trim()), `--${name}: job must be a sentence`);
    for (const p of t.on ?? []) {
      assert.ok(TOKENS[p.on], `--${name} on --${p.on}: surface not declared`);
      assert.ok([3, 4.5].includes(p.need), `--${name} on --${p.on}: need ${p.need}`);
      assert.ok(p.as === 'text' ? p.need === 4.5 : p.as === 'mark', `--${name} on --${p.on}: text needs 4.5, a mark is 'mark'`);
      for (const th of [...(p.themes ?? []), ...Object.keys(p.known ?? {})]) assert.ok(['night', 'day'].includes(th), `--${name}: theme ${th}`);
    }
  }
});

test('the ink made for a fill is declared as a pair with that fill', () => {
  const pairs = (n) => TOKENS[n].on.map((p) => p.on);
  assert.ok(pairs('on-accent').includes('accent'));
  assert.ok(pairs('on-warn').includes('warn'));
  for (const z of [1, 2, 3, 4, 5, 6, 7]) assert.ok(pairs('on-bright').includes(`z${z}`), `on-bright on z${z}`);
  // every text colour that isn't an on-fill ink is checked on the solid panel
  for (const [name, t] of Object.entries(TOKENS)) {
    if (name === 'work' || name === 'work-cloth') continue; // washed over the lifter's skin (strength-start.css), never on the page
    if (['ink', 'status', 'metric', 'zone-ink', 'mood'].includes(t.kind)) assert.ok(pairs(name).includes('panel-solid'), `--${name} on panel-solid`);
  }
});

test('theme.css resolves to hex per theme: day inherits night, var() follows its own theme', () => {
  const { night, day } = parseTheme(theme);
  assert.equal(day['z1'], night['z1'], 'day keeps the night zone fill');
  assert.equal(night['z1-ink'], night['z1'], 'night zone words use the fill');
  assert.notEqual(day['z1-ink'], day['z1'], 'day zone words have their own darker ink');
  assert.equal(day['mood-ride'], day.power, 'mood-ride follows the day power, not the night one');
  assert.notEqual(day['mood-ride'], night['mood-ride']);
  assert.equal(toHex(night.panel), null, 'rgba stays registered but out of contrast');
  // synthetic: chains, fallbacks, a cycle that must not hang
  const t = parseTheme(':root { --a: #123; --b: var(--a); --c: var(--b); --d: var(--nope, #fff); --x: var(--y); --y: var(--x); }\n:root[data-theme="day"] { --a: #abcdef; }');
  assert.equal(toHex(t.night.c), '#112233');
  assert.equal(t.day.c, '#abcdef');
  assert.equal(t.night.d, '#fff');
  assert.equal(toHex(t.night.x), null);
  // only the bare :root blocks count; a property set on an element rule is not the theme
  const e = parseTheme(':root { --a: #111111; }\n.x { --a: #222222; }\n:root[data-theme="day"] .y { --a: #333333; }');
  assert.equal(e.night.a, '#111111');
  assert.equal(e.day.a, '#111111');
});

test('WCAG contrast, against known values', () => {
  assert.equal(contrast('#000000', '#ffffff'), 21);
  assert.equal(contrast('#777777', '#777777'), 1);
  assert.ok(Math.abs(contrast('#767676', '#ffffff') - 4.54) < 0.01); // the classic 4.5:1 grey
  // dark channels, worked from the WCAG formula: 10/255 sits on the linear segment (c / 12.92),
  // 20/255 on the curve ((c + 0.055) / 1.055) ^ 2.4, either side of the 0.04045 knee
  assert.equal(contrast('#0a0a0a', '#ffffff').toFixed(3), '19.798');
  assert.equal(contrast('#141414', '#ffffff').toFixed(3), '18.423');
  assert.equal(toHex('#0A1428'), '#0a1428');
  assert.equal(toHex('#000'), '#000000');
  assert.equal(toHex('rgba(0, 0, 0, 0.5)'), null);
});

test('every declared pair reaches its need by night and by day, except the listed known failures', () => {
  const rows = pairChecks(parseTheme(theme));
  const unresolved = rows.filter((r) => r.ratio == null).map((r) => `${r.theme} --${r.token} on --${r.on}`);
  assert.deepEqual(unresolved, [], 'a declared pair must resolve to hex in its themes');
  const fails = rows.filter((r) => !r.ok && !r.known).map((r) => `${r.theme} --${r.token} ${r.fg} on --${r.on} ${r.bg}: ${r.ratio.toFixed(2)} < ${r.need}`);
  assert.deepEqual(fails, []);
  const stale = rows.filter((r) => r.ok && r.known).map((r) => `${r.theme} --${r.token} on --${r.on} now ${r.ratio.toFixed(2)}: drop its known note`);
  assert.deepEqual(stale, []);
  for (const r of rows.filter((x) => x.known)) assert.ok(r.known.length >= 20, `known failure needs a reason: ${r.token}`);
});

test('the pair check is two-sided: a pair under its need fails, a known one passes only with its reason', () => {
  const themes = { night: { bg: '#000000', ink: '#333333', fill: '#ffffff' }, day: { bg: '#ffffff', ink: '#333333', fill: '#ffffff' } };
  const reg = { bg: { kind: 'surface', job: 'b' }, ink: { kind: 'ink', job: 'i', on: [{ on: 'bg', need: 4.5, as: 'text' }] }, fill: { kind: 'zone', job: 'f', on: [{ on: 'bg', need: 3, as: 'mark', known: { day: 'white on white, on purpose here' } }] } };
  const rows = pairChecks(themes, reg);
  const at = (t, th) => rows.find((r) => r.token === t && r.theme === th);
  assert.equal(at('ink', 'night').ok, false); // #333 on black ~1.7
  assert.equal(at('ink', 'day').ok, true);
  assert.equal(at('fill', 'day').ok, false);
  assert.equal(at('fill', 'day').known, 'white on white, on purpose here');
  assert.equal(at('fill', 'night').known, null);
  // exactly at the need passes; a colour that isn't plain hex gives no ratio and fails
  const edge = pairChecks({ night: { w: '#ffffff', k: '#000000', g: 'rgba(0, 0, 0, 0.5)' } }, { w: { kind: 'surface', job: 'w' }, k: { kind: 'ink', job: 'k', on: [{ on: 'w', need: 21, as: 'text', themes: ['night'] }] }, g: { kind: 'line', job: 'g', on: [{ on: 'w', need: 3, as: 'mark', themes: ['night'] }] } });
  assert.equal(edge[0].ok, true);
  assert.deepEqual([edge[1].ratio, edge[1].ok, edge[1].fg], [null, false, null]);
  // a themes limit keeps a pair out of the other theme
  assert.equal(pairChecks(themes, { ...reg, ink: { ...reg.ink, on: [{ ...reg.ink.on[0], themes: ['day'] }] } }).filter((r) => r.token === 'ink').length, 1);
});

test('the token table gives every token its values and pairs, for the agent twin and the gallery', () => {
  const rows = tokenTable(theme);
  assert.equal(rows.length, Object.keys(TOKENS).length);
  const onWarn = rows.find((r) => r.name === 'on-warn');
  assert.equal(onWarn.kind, 'on-fill');
  assert.ok(onWarn.pairs.some((p) => p.on === 'warn' && p.theme === 'day' && p.ok && typeof p.ratio === 'number'));
  assert.ok(rows.every((r) => r.night != null && r.day != null), 'every token has a value in both themes');
  // each token carries only its own pairs, ratios rounded (not cut) to two places
  const raw = pairChecks(parseTheme(theme));
  for (const r of rows) {
    const mine = raw.filter((p) => p.token === r.name);
    assert.equal(r.pairs.length, mine.length, `--${r.name} pairs`);
    r.pairs.forEach((p, i) => assert.equal(p.ratio, Math.round(mine[i].ratio * 100) / 100, `--${r.name} on --${p.on}`));
  }
});

test('the agent twin prints every token as JSON by default, and one fact per line with --text', () => {
  const out = JSON.parse(execFileSync(process.execPath, ['tools/parts/tokens.mjs'], { encoding: 'utf8' }));
  assert.equal(out.length, Object.keys(TOKENS).length);
  assert.deepEqual(Object.keys(out[0]), ['name', 'kind', 'job', 'night', 'day', 'pairs']);
  assert.ok(tokensJson({ kind: 'status' }).every((t) => t.kind === 'status'));
  const text = execFileSync(process.execPath, ['tools/parts/tokens.mjs', '--text', '--kind', 'on-fill'], { encoding: 'utf8' });
  assert.match(text, /^--on-warn on --warn day \d+(\.\d+)?\/4\.5 pass$/m);
  assert.match(tokensText(tokensJson()), /^--z1 on --panel-solid day [\d.]+\/3 known: /m);
});

test('"Which colour is for a lost sensor?" The gallery\'s Colour jobs section shows every token with its job, and each text colour on its surface with the ratio, per theme', () => {
  const rows = tokenTable(theme);
  for (const mode of ['night', 'day']) {
    const html = colourJobsHtml(rows, mode);
    for (const t of rows) assert.ok(html.includes(`id="tok-${t.name}"`) && html.includes(esc(t.job)), `${mode} --${t.name}`);
    assert.match(html, /Red, real danger or stop: a lost sensor/);
    assert.match(html, new RegExp(`Showing ${mode}; <a href="\\?theme=${mode === 'day' ? 'night' : 'day'}#colour-jobs">`));
    // the on-fill pair reads as a pair: on-warn on warn with its ratio for this theme
    const onWarn = rows.find((r) => r.name === 'on-warn').pairs.find((p) => p.on === 'warn' && p.theme === mode);
    assert.ok(html.includes(`on <b>--warn</b>: ${onWarn.ratio.toFixed(2)}:1, needs 4.5:1, reads.`), `${mode} on-warn on warn`);
    // inline styles paint only through var(), and never redefine a theme token (--bg: var(--bg) would blank it)
    for (const [, style] of html.matchAll(/style="([^"]*)"/g)) {
      assert.doesNotMatch(style, /#[0-9a-f]{3,8}\b|rgba?\(/i);
      for (const [, prop] of style.matchAll(/(--[a-z0-9-]+)\s*:/g)) assert.ok(!(prop.slice(2) in TOKENS), `inline ${prop} shadows a theme token`);
    }
  }
  assert.match(colourJobsHtml(rows, 'day'), /needs 3:1, known gap\.<span class="cj-known">Day keeps the light zone fills/);
  assert.doesNotMatch(colourJobsHtml(rows, 'night'), /known gap/);
});

test('the other-theme link keeps the page\'s other options', async () => {
  const { withTheme } = await import('../../src/part-colours.js');
  assert.equal(withTheme('?colours&theme=day', 'night'), '?colours&theme=night');
  assert.equal(withTheme('', 'day'), '?theme=day');
  assert.equal(withTheme('?only=gauge.power', 'day'), '?only=gauge.power&theme=day');
});

/**
 * The garage's colors and its family of marks (Eric, Dec 27; docs/palette.md, ADR 0111). Four meanings, a color each, and none of them said by color alone.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TOKENS, pairChecks, parseTheme } from '../../tools/parts/theme-tokens.js';
import { LOOKS, measure } from '../../tools/palette/check.mjs';
import { ICONS } from '../../tools/palette/marks.mjs';
import { HELD, nibOf, sweep, wideAt } from '../../tools/palette/hand.js';

const root = fileURLToPath(new URL('../../', import.meta.url)), read = (f) => readFileSync(root + f, 'utf8'), plain = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const block = read('theme.css').split(':root[data-room="garage"] {')[1].split('}')[0], own = Object.fromEntries([...block.matchAll(/--([\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]));
const garage = { ...parseTheme(read('theme.css')).night, ...own };

test('Q: "Can I read it?" Every color of the garage reaches the contrast its job asks for', () => {
  const short = pairChecks({ night: garage, day: garage }, TOKENS).filter((r) => r.theme === 'night' && !r.ok && r.token in own).map((r) => `--${r.token} on --${r.on}: ${r.ratio?.toFixed(1)}`);
  assert.deepEqual(short, []);
});

test('Q: "Is it one set of colors?" The page wears the ones that were picked and checked for every kind of eye', () => {
  const look = LOOKS['lights-on-green'], as = { finished: 'done', press: 'go', onPress: 'on-go', work: 'ok', warn: 'warn', bg: 'bg', panel: 'panel-solid', strong: 'strong', text: 'text', muted: 'muted' };
  for (const [role, token] of Object.entries(as)) assert.equal(garage[token], look[role], `${role} is --${token}`);
  assert.deepEqual(measure(look).short, []);
  assert.match(read('strength.html'), /<html[^>]*data-room="garage"/);
});

test('Q: "Is that a button, or is it done?" What is finished never has the color of a button or of what they are working on', () => {
  assert.equal(new Set([garage.done, garage.go, garage.ok, garage.warn]).size, 4);
  const sheets = readdirSync(root).filter((f) => /^(lift-|strength|garage|progress|week|asks)/.test(f) && f.endsWith('.css')).map((f) => plain(read(f))).join('\n');
  for (const m of sheets.matchAll(/([^{}]+)\{([^{}]*var\(--done\)[^{}]*)\}/g)) assert.doesNotMatch(m[1], /button|st-primary|st-go\b/, m[1].trim());
});

test('Q: "What if I can\'t see the green?" A finished lift has its pass of paint, a finished set is filled, a step that was said is gone over, and none of them is a check mark', () => {
  const g = plain(read('garage.css'));
  assert.match(g, /\[data-did="true"\] \.st-lift-card::before \{[^}]*--paint-pass/); assert.match(g, /#sum-title::after \{[^}]*--paint-stroke/); assert.match(g, /li\[data-done="true"\]::before \{ content: '';[^}]*--paint-pass/);
  assert.match(plain(read('strength.css')), /\.st-mark\[data-at="done"\] \{[^}]*background: var\(--done\)/);
  assert.match(g, /\[data-state="trouble"\][^{]*::before[^{]*\{[^}]*--mark-warn/, 'what needs them has a triangle');
  for (const f of ['src/strength/week-ui.js', 'src/strength/main.js']) assert.doesNotMatch(read(f), /`[^`]*✓/, f);
});

test('Q: "Do they belong together?" One brush, held one way: a stroke is broad across it and thin along it, and what is in the repo is what the brush draws', () => {
  const along = [Math.cos((HELD * Math.PI) / 180), Math.sin((HELD * Math.PI) / 180)]; assert.ok(wideAt(along) < 0.51); assert.ok(wideAt([-along[1], along[0]]) > 0.99);
  assert.equal(sweep([[0, 0], [10, 0], [10, 10]], nibOf(4)).length, 2, 'a corner is two strokes that share their brush');
  for (const [k, { job, polys }] of Object.entries(ICONS)) { assert.ok(job.length > 9, k); for (const [x, y] of polys.flat()) assert.ok(x >= 0 && x <= 24 && y >= 0 && y <= 24, `${k} runs out of its square at ${x.toFixed(1)}, ${y.toFixed(1)}`); }
  execFileSync(process.execPath, ['tools/palette/marks.mjs', '--check'], { cwd: root });
});

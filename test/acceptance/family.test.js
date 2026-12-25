/**
 * One family (ADR 0063). A visitor's questions: "Is this the same thing I opened a minute ago?", "Which app am I in?" and
 * "What do I press?" Answer key: each app loads the shared look and says whose page it is, its top line spells the name its
 * tile does, and the button to press first is the same go lime everywhere, never the ride's on-target colour.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APPS } from '../../src/apps/list.js';
import { contrast, parseTheme } from '../../src/tokens.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const PAGES = ['index.html', 'ride.html', 'strength.html', 'today.html', 'dinner.html', 'devices.html'];
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

test('every app loads the shared look before its own, and says whose page it is', () => {
  for (const f of PAGES) {
    const sheets = [...read(f).matchAll(/rel="stylesheet" href="([a-z-]+\.css)"/g)].map((m) => m[1]);
    assert.equal(sheets.indexOf('family.css'), sheets.indexOf('theme.css') + 1, `${f}: family.css right after theme.css`);
    assert.ok(sheets.includes('theme.css'), f);
    assert.match(read(f), /<html[^>]* data-app="[a-z]+"/, f);
  }
});

test('"Which app am I in?" The top line spells the same name as the tile, and the tile wears the page’s colour', () => {
  for (const a of APPS) {
    const html = read(a.go.href.replace(/[?#].*/, ''));
    assert.equal(html.match(/<title>(.*)<\/title>/)[1], `Domestique · ${a.name}`);
    assert.match(html, new RegExp(`<html[^>]* data-app="${a.id}"`), a.id);
  }
});

test('"What do I press?" One go lime in every app: no page fills its main button with anything else', () => {
  const main = { 'apps.css': '.ap-go', 'from.css': '.fr-over .fr-go', 'strength.css': ':is(.st-primary, .st-go)', 'today.css': '.td button.td-go', 'theme.css': 'button.start, .sheet-done', 'finish.css': '.fin-main', 'send.css': '.send-row .send-go', 'dinner.css': '.go' };
  for (const [f, sel] of Object.entries(main)) {
    const rule = [...strip(read(f)).matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) => m[1].trim().endsWith(sel) && /background/.test(m[2]));
    assert.ok(rule, `${f}: ${sel}`);
    assert.match(rule[2], /background: ?var\(--go\)/, f);
    assert.match(rule[2], /color: ?var\(--on-go\)/, f);
  }
  for (const [mode, p] of Object.entries(parseTheme(read('theme.css')))) assert.ok(contrast(p['on-go'], p.go) >= 7, mode);
});

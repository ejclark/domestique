/**
 * View switcher (Eric, Dec 20 9:36 PM): "Only the name of the active tab should display", with left and
 * right buttons that say "I can swipe left/right to change views"; dots are too small to be accessible.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const html = read('index.html');
const css = read('switcher.css');

test('one arrow each side of the view name, wired to step one view', () => {
  const nav = /<nav class="views"[^>]*>([\s\S]*?)<\/nav>/.exec(html)[1];
  const steps = [...nav.matchAll(/data-view-step="(-?1)"/g)].map((m) => m[1]);
  assert.deepEqual(steps, ['-1', '1'], 'previous first, next last');
  assert.ok(nav.indexOf('data-view-step="-1"') < nav.indexOf('data-view-pill'), 'the left arrow sits before the names');
  assert.match(read('src/views.js'), /\[data-view-step\][\s\S]*neighbor\(current\(\), Number\(b\.dataset\.viewStep\)\)/);
});

test('only the current view name shows; the arrows are sweaty-hand size and dim at the ends', () => {
  assert.match(css, /\.views \[data-view-pill\] \{ display: none; \}/);
  assert.match(css, /\[data-view-pill\]\[aria-selected="true"\] \{ display: block;/);
  assert.match(css, /\.vw-step \{[^}]*width: 48px; min-height: 48px;/);
  assert.match(css, /\.vw-step:disabled \{ opacity/);
});

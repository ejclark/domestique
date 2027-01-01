/**
 * The front door's picture (docs/front-door-picture.md). A visitor's questions: "What is this, and where do I press?" and "Is it
 * slow?" Answer key: the picture is scenery the page is whole without, the words stand on darkened sky, the first button keeps its
 * colour and its place in front, the plain dark shows until the picture comes, and a phone set to light gets the same night door.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { APPS } from '../../src/apps/list.ts';

const at = (f) => new URL(`../../${f}`, import.meta.url), read = (f) => readFileSync(at(f), 'utf8');
const html = read('index.html'), css = read('front.css').replace(/\/\*[\s\S]*?\*\//g, '');
const scene = html.match(/<picture class="ap-scene"[\s\S]*?<\/picture>/)?.[0] ?? '';

test('where do I press? The picture says nothing, takes no tap, and stands behind the page', () => {
  assert.match(scene, /aria-hidden="true"/);
  assert.match(scene, /alt=""/);
  assert.match(css, /\.ap-scene \{[^}]*z-index: -1[^}]*pointer-events: none/);
  assert.doesNotMatch(css, /\.ap-(go|tile|demo|own|pair)/, 'buttons and tiles are drawn in apps.css');
});

test('is it slow? The words never wait: it comes last, is light, and leaves the page its own dark until then', () => {
  assert.match(scene, /loading="lazy"/);
  assert.match(scene, /fetchpriority="low"/);
  assert.doesNotMatch(html, /rel="preload"/);
  assert.ok(statSync(at('icons/front-door-tall.webp')).size < 90_000, 'a phone gets the small one');
  assert.ok(statSync(at('icons/front-door-wide.webp')).size < 220_000);
  for (const f of scene.match(/icons\/[\w-]+\.webp/g)) assert.ok(statSync(at(f)).size > 0, f);
});

test('are the tiles slow? Four small pictures, lighter together than the scene on a phone, and a name on dark whatever they show', () => {
  const pics = APPS.map((a) => a.pic().match(/icons\/tile-[\w-]+\.webp/)[0]);
  assert.ok(pics.reduce((n, f) => n + statSync(at(f)).size, 0) < 110_000);
  assert.match(read('apps.css'), /\.ap-tile::after \{[^}]*linear-gradient\(to top, color-mix\(in srgb, var\(--bg\) 92%, transparent\) 12%/);
});

test('my phone is set to light, do I get the same door? Yes: this page is always night, and nothing on it follows the phone', () => {
  assert.match(html, /<html[^>]* data-theme="night"/);
  assert.doesNotMatch(html, /prefers-color-scheme/);
  assert.doesNotMatch(read('src/apps/main.ts'), /theme\.[jt]s/);
});

test('whose sky is it? One photo, one credit: the line for the shared night (night.test.ts) names it, and that night stands aside', () => {
  assert.equal(html.match(/S\. Brunier/g)?.length, 1);
  assert.match(css, /:root:not\(\[data-theme="day"\]\) body\.ap::before \{ display: none; \}/);
});

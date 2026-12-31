/**
 * A touch of the front door's night in every app (docs/palette.md, "The household"). Scenery only.
 * Written before the build; the answers stand in each test's name.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { contrast, pairChecks, parseTheme } from '../../tools/parts/theme-tokens.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const theme = read('theme.css'), sheet = read('night.css');
const HOUSE = ':root[data-app][data-theme="night"]:not([data-room]):not(:has(> body[data-riding="true"]))';
/** The tones a page at night gets on top of theme.css. */
const own = Object.fromEntries([...sheet.slice(sheet.indexOf(`${HOUSE} {`)).split('}')[0].matchAll(/--([\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2]]));
/** The brightest patch of the sky a word can stand on, measured on the page (16 px square, tv and phone, node tools/palette/sky.mjs). */
const BRIGHTEST = '#40405d';

test('Q1 "Is it the same sky in every app?" Yes: one sheet, and no page has a copy', () => {
  assert.equal(sheet.match(/night\.webp/g)?.length, 1);
  for (const page of ['index', 'ride', 'today', 'dinner', 'devices']) {
    const html = read(`${page}.html`);
    assert.match(html, /<html[^>]* data-app="/, page);
    assert.match(html, /<link rel="stylesheet" href="family\.css">\s*<link rel="stylesheet" href="night\.css">/, page);
    assert.doesNotMatch(html, /night\.webp|--sky/, page);
  }
});

test('Q2 "Can I read the words over the purple?" Yes: every ink that reads on the page reads on the cards and on the brightest patch of sky', () => {
  const night = { ...parseTheme(theme).night, ...own };
  assert.deepEqual(Object.keys(own), ['panel', 'panel-solid', 'muted']);
  const short = pairChecks({ night, day: {} }).filter((r) => r.theme === 'night' && !r.ok && !r.known);
  assert.deepEqual(short.map((r) => `${r.token} on ${r.on}: ${r.ratio?.toFixed(1)}`), []);
  for (const ink of ['text', 'strong', 'muted']) assert.ok(contrast(night[ink], BRIGHTEST) >= 4.5, `${ink} on the clouds: ${contrast(night[ink], BRIGHTEST).toFixed(1)}`);
  assert.ok(contrast(night.text, night.muted) >= 1.3, 'quiet words stay quieter than the others');
});

test('Q3 "Is anything behind my numbers on a ride or in a set?" No: the sky goes, and on a ride the panels are the ride\'s own again', () => {
  assert.match(sheet, /body\[data-riding="true"\]::before[^{]*body:has\(#live:not\(\[hidden\]\)\)::before\s*\{ opacity: 0; \}/);
  assert.ok(sheet.includes(`${HOUSE} {`));
});

test('Q4 "Did the lifting page change before Monday?" No: its page doesn\'t load the sheet, and a room gets the sky only when it asks with data-sky', () => {
  assert.match(sheet, /\[data-room\]\[data-sky\]/);
  assert.doesNotMatch(read('strength.html'), /data-sky|night\.css/);
});

test('Q5 "Does the app open slower for it?" The picture is under 40 KB, and nothing waits for it', () => {
  assert.ok(statSync(new URL('../../icons/marks/night.webp', import.meta.url)).size < 40_000);
  assert.doesNotMatch(read('index.html') + read('ride.html'), /preload[^>]*night/);
});

test('Q6 "Whose photo is it?" The front door says so, with the license', () => {
  assert.match(read('index.html'), /class="ap-sky"[^\n]*ESO\/S\. Brunier[^\n]*creativecommons\.org\/licenses\/by\/4\.0/);
});

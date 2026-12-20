/**
 * UI audit, Dec 20, 2026: small layout fixes a rider would see mid-ride.
 * Q: "Can the next step's target split across two lines?" No: a number keeps
 * its unit and range together (keepTogether), so "212–" never ends a line.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keepTogether } from '../../src/instructions.js';

const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));

test('Q1 a band, a ceiling and a length each stay whole on a wrapped next line', () => {
  const html = keepTogether('Interval 2 of 5 · 3 min at 212–240 W');
  assert.match(html, /<span class="nb">212–240 W<\/span>/);
  assert.match(html, /<span class="nb">3 min<\/span>/);
  assert.match(keepTogether('Rest · 30 s under 110 W'), /<span class="nb">under 110 W<\/span>/);
  assert.match(keepTogether('Rest · 3 min under 149 bpm'), /<span class="nb">under 149 bpm<\/span>/);
});

test('Q2 the words a rider reads are unchanged, and markup in the text is escaped', () => {
  for (const t of ['Interval 2 of 5 · 3 min at 212–240 W', 'Finish', 'Ride easy as long as you like', 'Rest in 0:34 · under 140 W']) assert.equal(strip(keepTogether(t)), t);
  assert.doesNotMatch(keepTogether('<b>x</b> 5 W'), /<b>/);
});

test('Q3 the no-wrap class and the polish sheet are on the page, loaded last', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(links.at(-1), 'polish.css');
  assert.match(readFileSync(new URL('../../polish.css', import.meta.url), 'utf8'), /\.nb \{ white-space: nowrap; \}/);
});

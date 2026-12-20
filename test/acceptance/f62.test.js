/**
 * F-62 with P-340 (older riders without glasses, round 10 and the F-43
 * re-test): the after-ride summary opens with one big bottom line.
 * Q1 sum-06 "I only wore my strap: did I still get a load, can I trust it?":
 *    the first thing on the summary says the load and that it's from heart
 *    rate, and the line under it says what that load is good for.
 * Q2 hv3-sum-01 "How hard was it, and will I be recovered tomorrow?": the
 *    same block names the effort and tomorrow, on every ride with a load.
 * Q3 a named trust problem outranks the reassurance; no load, no block.
 * Q4 it's the biggest text on the summary, in day and night.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bottomLineText, bottomLineHtml } from '../../src/bottom-line.js';
import { summaryScreen } from '../../tools/ux-eval/screens.mjs';

const body = (screen) => screen.split('\n').slice(1).filter((l) => l.trim());

test('Q1 strap-only ride: the summary opens with the load from heart rate and what it is good for', () => {
  const lines = body(summaryScreen({ ride: 'strap', profile: 'owner' }).screen);
  // P-342: skimmers read only the big line, so how far the load holds rides on it
  assert.match(lines[0], /^[A-Z][a-z]+ ride · load 73 from heart rate, close on steady riding$/, lines[0]);
  assert.equal(lines[1], 'Heart rate reads low on short, hard efforts.');
  assert.equal(lines[2], 'Most riders recover by tomorrow.');
});

test('Q2 a power ride: effort, load and tomorrow, with no heart-rate caveat', () => {
  const lines = body(summaryScreen({ ride: 'steady', profile: 'owner' }).screen);
  assert.match(lines[0], /· load \d+$/);
  assert.doesNotMatch(lines[0], /heart rate/);
  assert.match(lines[1], /^(Most riders recover by tomorrow|Some tiredness tomorrow, gone in 2 days)\.$/);
  assert.match(lines[2], /^(Did it do its job|What did it train)\?$/, 'then straight into the questions');
});

test('Q3 a trust problem is said instead of reassurance; nothing to say, no block', () => {
  assert.deepEqual(bottomLineText({ word: 'Hard ride', load: 160, fromHr: true, recovery: 'some tiredness tomorrow, gone in 2 days', check: true }),
    { big: 'Hard ride · load 160 from heart rate', lines: ['Check the numbers below first.', 'Some tiredness tomorrow, gone in 2 days.'] });
  assert.equal(bottomLineText({}), null);
  assert.equal(bottomLineText({ word: 'Easy ride', load: 29.6 }).big, 'Easy ride · load 30', 'the load rounds as the How hard line does');
  assert.equal(bottomLineHtml({ word: null, load: null }), '');
  assert.match(bottomLineHtml({ word: 'Easy ride', load: 30, recovery: 'most riders recover by tomorrow' }), /^<div class="sm-bottom"><p class="sm-bottom-big">Easy ride · load 30<\/p><p class="sm-bottom-small">Most riders recover by tomorrow\.<\/p><\/div>$/);
});

test('Q4 the bottom line is the biggest text on the summary, strong in both themes', () => {
  const css = readFileSync(new URL('../../story.css', import.meta.url), 'utf8');
  const px = (sel) => Number(css.match(new RegExp(`${sel} \\{[^}]*font-size: ([\\d.]+)px`))?.[1]);
  assert.ok(px('\\.sm-bottom-big') > px('\\.sm-head'), 'bigger than the effort word in How hard was it?');
  assert.ok(px('\\.sm-bottom-small') >= 17);
  assert.match(css, /\.sm-bottom-big \{[^}]*color: var\(--strong\)/);
  assert.match(css, /\.sm-bottom-small \{[^}]*color: var\(--text\)/);
});

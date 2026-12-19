/**
 * Copy fixes from round 10's findings (F-63..F-66) and the Show me promise,
 * each pinned as the rider's question and its answer key (LESSONS.md).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { watchItems, spokenFor } from '../../src/spotlight.js';
import { driftLine } from '../../src/zone-style.js';
import { SHOW_SEC } from '../../src/show.js';
import { PLANS, planSec, quickSteps } from '../../src/plan.js';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const text = (re) => (re.exec(html)?.[1] ?? '').replace(/<[^>]+>/g, ' ');

test('F-63 "Is Set up my bike a practice ride too?" No: the practice line names the two practice rides, not "both"', () => {
  const why = text(/<p class="show-why">([\s\S]*?)<\/p>/);
  assert.match(why, /^Show me a ride and Simulate any workout are practice rides/);
  assert.doesNotMatch(why, /\bBoth\b/i, '"both" under three buttons can cover Set up my bike');
  assert.doesNotMatch(why, /set up/i);
});

test('F-64 "Is my heart rate up or my power down?" One drift, said one way on every screen, with the drink advice', () => {
  const live = { hr: 150, watts: 180, rpm: 88, leftPct: null };
  for (const mode of ['hr', 'power']) {
    const item = watchItems({ live, snap: { driftPct: 6.6 }, mode, zone: 'in', phase: 'riding' }).find((i) => i.key === 'drift');
    assert.equal(item.text, driftLine(6.6), `${mode}: the Check line is Focus's drift line word for word`);
    assert.equal(item.text, 'Drink: heart rate +7% at the same power');
    assert.equal(spokenFor(item, live, { driftPct: 6.6 }), 'Heart rate up 7 percent at the same power as the first half of the ride. Likely heat or thirst: drink.');
  }
  const src = readFileSync(new URL('../../src/spotlight.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /Power (fading|down)/, 'no second framing of the same drift');
});

test('F-66 "Where did my Show me a ride go?" Past rides uses the first visit\'s name and names Show me a ride', () => {
  const empty = text(/<p id="history-empty"[^>]*>([\s\S]*?)<\/p>/);
  assert.match(empty, /Practice rides \(Show me a ride, Simulate\)/);
  assert.doesNotMatch(empty, /Simulated rides/);
  assert.match(text(/<p class="show-why">([\s\S]*?)<\/p>/), /practice rides/, 'the same name on the first visit');
});

test('"How long is the guided ride?" The button\'s promise matches what plays: about 2 minutes (SHOW_SEC), not the quick plan\'s length', () => {
  const label = text(/<button id="show-ride"[^>]*>([\s\S]*?)<\/button>/);
  const m = /about (\d+) minutes/.exec(label);
  assert.ok(m, 'the label says about how long');
  assert.equal(Number(m[1]), Math.round(SHOW_SEC / 60));
  assert.ok(planSec(quickSteps(PLANS.vo2.steps)) > SHOW_SEC, 'the show stops before the quick plan ends, so the plan length is not the promise');
});

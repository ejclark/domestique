/**
 * Round 5, direction B: one zone on screen. Blind riders still guessed at
 * heart-rate drift (live-09, ease 4), weighed two "Z5"s on 1-5 and 1-7
 * scales (live-10, ease 5) and asked about a bare "+1" (live-08). Only the
 * coached row names a zone and draws a zone scale; the other row gives its
 * number and a plain word. Drift leads with the action, its reason one tap
 * (or the voice) away. Questions and keys written before the change; they
 * read the same screen text the blind riders get (tools/ux-eval/screens.mjs).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveScreen } from '../../tools/ux-eval/screens.mjs';
import { zoneBarsSvg } from '../../src/zone-bars.js';
import { driftLine, driftWhy, plainWord } from '../../src/zone-style.js';

const main = (screen) => screen.slice(screen.indexOf('[Main panel]'), screen.indexOf('[Effort control]'));
const zoneTags = (s) => s.match(/\bZ[1-7] [A-Z][A-Za-z0-9 ]+/g) ?? [];

test('Q: Which zone am I in, and is that the right one? A: power Z5, the zone this interval asks for (live-10)', () => {
  const m = main(liveScreen({ plan: 'vo2', at: 700, profile: 'new' }).screen);
  // the direction first, the zones under it (F-40)
  assert.match(m, /POWER on target: hold it\nnow Z5 · target Z5/);
  // one zone on screen: heart rate shows its number and a plain word, no zone tag and no 1-5 scale
  assert.deepEqual(m.match(/\bZ[1-7]\b/g), ['Z5', 'Z5', 'Z5', 'Z4', 'Z5']); // "Z5 on target" (F-43), power now and target; the story line's Z4 and Z5
  assert.match(m, /\n1 2 3 4 5 6 7\n/);
  assert.doesNotMatch(m, /^1 2 3 4 5$/m);
  assert.match(m, /HEART RATE\s+very hard, near max/);
  // 188 of 190 in a VO2 interval: expected there, said calmly, never "follow power" (F-3, F-21)
  assert.match(m, /188 bpm\s+normal in hard efforts/);
});

test('Q: Am I doing what I should? A: yes, on target, keep 212–240 W; heart rate is not the instruction (live-01)', () => {
  const { screen } = liveScreen({ plan: 'vo2', at: 700 });
  assert.match(screen, /212–240 W/);
  assert.match(main(screen), /on target: hold it/);
  assert.doesNotMatch(main(screen), /ease off|push harder/i);
});

test('Q: My heart rate is creeping up 7%: what does that mean? A: up 7% at the same power, likely heat or fluid loss; drink (live-09)', () => {
  const m = main(liveScreen({ plan: 'steady', mode: 'hr', at: 900, persona: 'eager', profile: 'new', heart: { driftPct: 38 } }).screen);
  // the action first, then what and against what
  assert.match(m, /Drink: heart rate \+7% at the same power/);
  assert.doesNotMatch(m, /vs 1st half/);
  // the reason sits one tap away, in plain words: why, whether it is bad, what to do
  assert.match(m, /▸ Why drink\? \(tap to open\)/);
  assert.match(m, /first half/);
  assert.match(m, /heat|fluid/);
  assert.match(m, /not a harder effort/i);
  assert.match(m, /some drift/);
  // the zone line on the coached row stays the coached zone, not a second message
  assert.match(m, /▼ \d+ bpm less \d+ bpm\nHEART RATE above target: ease off\nnow Z\d/);
});

test('Q: Is my heart rate OK, what do I do? A: over the band, 2 bpm less; power row is a plain word, no second zone (live-08)', () => {
  const m = main(liveScreen({ plan: 'steady', mode: 'hr', at: 900, persona: 'eager', heart: { driftPct: 36 } }).screen);
  assert.match(m, /▼ 3 bpm less/); // 154 against the 133–151 bpm default (F-24)
  assert.ok(zoneTags(m).length <= 1, zoneTags(m).join(' | ')); // no second zone (at the 133–151 default the owner's zone line names none)
  assert.match(m, /POWER\s+all-day pace/); // 143 W, Coggan's endurance, at the 133–151 bpm default (F-24)
  assert.doesNotMatch(m, /^1 2 3 4 5 6 7$/m);
});

test('drift words: action first, sourced bands for how much, short enough for one line', () => {
  assert.equal(driftLine(6.6), 'Drink: heart rate +7% at the same power');
  assert.equal(driftLine(4.9), null);
  assert.equal(driftLine(null), null);
  assert.match(driftWhy(7), /5–10% is some drift/);
  assert.match(driftWhy(12), /over 10% is a lot/);
  // full panel width at the drift line's size (x 12 to 388)
  assert.ok(12 + driftLine(19.6).length * 15.5 * 0.58 <= 388);
});

test('plain words for the uncoached row come from the sourced zone meanings', () => {
  assert.equal(plainWord('hr', 4), 'very hard, near max');
  assert.equal(plainWord('power', 1), 'all-day pace');
});

test('the why panel sits under the panel and keeps its open state across the once-a-second redraw', () => {
  const svg = (o) => zoneBarsSvg({ live: { watts: 130, hr: 162, rpm: 88 }, ftp: 200, maxHr: 190, band: { hr: [145, 160] }, lead: 'hr', drift: 7, ...o }).html;
  assert.match(svg(), /<details class="zb-why">/);
  assert.match(svg({ whyOpen: true }), /<details class="zb-why" open>/);
  assert.doesNotMatch(svg({ drift: 3 }), /zb-why/);
  // styled in the panel's own sheet
  assert.match(readFileSync(new URL('../../views.css', import.meta.url), 'utf8'), /\.zb-why/);
});

/**
 * Variant A, smallest honest fix: two rider questions from the blind-task
 * review (test/ux/tasks.json live-10, live-11), each with its answer key,
 * written before the change (LESSONS.md). They read the same screen text the
 * blind riders get (tools/ux-eval/screens.mjs), so they test the outcome.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveScreen } from '../../tools/ux-eval/screens.mjs';
import { zoneBarsSvg } from '../../src/zone-bars.js';
import { traceSvg } from '../../src/trace.js';

test('Q: I stopped at a red light. Does the workout keep going without me? A: it is on hold until I roll (live-11)', () => {
  const { screen, heard } = liveScreen({ plan: 'steady', mode: 'power', at: 290, persona: 'stopper', profile: 'new' });
  assert.ok(heard.some((h) => /on hold/i.test(h)), 'the voice says on hold');
  const main = screen.slice(screen.indexOf('[Main panel]'), screen.indexOf('[Effort control]'));
  assert.match(main, /on hold/i, 'the screen says so too');
  assert.match(main, /roll to resume/i, 'and how it resumes');
  assert.doesNotMatch(main, /[▲▼]/, 'no instruction to push while held');
});

test('Q: Which zone am I in, and is that the one this part asks for? A: Z5, which is the target (live-10)', () => {
  const { screen } = liveScreen({ plan: 'vo2', at: 700, profile: 'new' });
  assert.match(screen, /POWER on target: hold it/, 'the verdict first, in words (F-40)');
  assert.match(screen, /now Z5 · target Z5/, 'the zone I am in and the zone the interval asks for, in words');
});

test('held: the coached row shows the hold in the plan colour, no amber pill, no guide nag', () => {
  const svg = zoneBarsSvg({ live: { watts: 0, hr: 120, rpm: 0 }, ftp: 200, maxHr: 190, band: { power: [140, 170], hr: [130, 150] }, lead: 'power', held: true }).svg;
  assert.match(svg, /<text class="tr-next" data-m="power" data-hold="true"[^>]*>On hold · roll to resume<\/text>/);
  assert.doesNotMatch(svg, /tr-act|tr-state/);
  const lanes = traceSvg({ live: { watts: 0, hr: 120, rpm: 0 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: { power: [{ s0: 0, s1: 60, lo: 140, hi: 170 }] }, held: true }).svg;
  assert.match(lanes, /data-hold="true"[^>]*>On hold<\/text>/);
  assert.doesNotMatch(lanes, /tr-state|tr-nudge/);
});

test('target zone: one zone named alone with its meaning, a band across two named as a span', () => {
  const mean = (band, watts) => zoneBarsSvg({ live: { watts, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: band }, lead: 'power' }).svg.match(/class="tr-mean" data-m="power"[^>]*>([^<]*)</)?.[1];
  // the zone you're in, then the step's (F-40: the two stacked bare read as an error); as much as fits
  assert.equal(mean([212, 240], 190), 'now Z4 Threshold · target Z5'); // under it, in Z4: the step's zone named as the target
  assert.equal(mean([80, 110], 100), 'now Z1 Recovery · target Z1'); // 110 W is the Z1 top edge, not Z2
  assert.equal(mean([140, 170], 150), 'now Z2 · target Z2–Z3');
  assert.equal(mean(undefined, 150), 'all-day pace'); // no target: the zone you're in, as before
});

/** Tests for the persona audit's measuring tools (tools/audit/vision.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { arcmin, fontFor, contrast, deltaE, simulate } from '../tools/audit/vision.mjs';

test('contrast matches WCAG: black on white is 21, a color on itself is 1', () => {
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
  assert.equal(contrast('#3a6e00', '#3a6e00'), 1);
});

test('visual angle and font size are inverses', () => {
  const px = fontFor(16, 750);
  assert.ok(Math.abs(arcmin(px, 750) - 16) < 1e-9);
  assert.ok(arcmin(20, 600) > arcmin(20, 750), 'farther looks smaller');
});

test('red and green collapse for deutan vision but not for normal vision', () => {
  const normal = deltaE('#ff0000', '#00aa00');
  const deutan = deltaE(simulate('#ff0000', 'deutan'), simulate('#00aa00', 'deutan'));
  assert.ok(deutan < normal / 2, `${deutan} vs ${normal}`);
  assert.equal(simulate('#808080', 'normal'), '#808080');
});

// The page audit (tools/audit/page.mjs) checks what the trace really draws.
// Principle (Dec 19): test the measuring stick against known cases before
// trusting its readings, so each check must fail on a past bug.
import { readFileSync } from 'node:fs';
import { traceSvg } from '../src/trace.js';
import { sizeChecks, layoutChecks, zoneContrast, texts, width } from '../tools/audit/page.mjs';

const clean = () => traceSvg({ live: { watts: 230, hr: 175, rpm: 90 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: { power: [{ s0: 0, s1: 60, lo: 212, hi: 240 }] }, lead: 'power' }).svg;
const live = { power: 230, hr: 175, rpm: 90 };
const failsOn = (rows, what) => rows.find((r) => r.what.startsWith(what) && !r.ok);

test('page audit: layout passes on the real render', () => {
  for (const r of layoutChecks(clean(), live)) assert.ok(r.ok, `${r.what}: ${r.value}`);
});

test('page audit catches round 9: the zone scale drawn wide across the labels', () => {
  const bad = clean().replace(/class="zscale"([^>]*)width="4"/, 'class="zscale"$1width="330"');
  assert.ok(failsOn(layoutChecks(bad, live), 'zone scale'));
});

test('page audit catches round 7: the zone tag on top of the numbers', () => {
  const bad = clean().replace(/(class="tr-zone"[^>]*)y="121"/, '$1y="72"');
  assert.ok(failsOn(layoutChecks(bad, live), 'header text'));
});

test('page audit catches the dial era: a number shown twice', () => {
  const bad = clean().replace('</svg>', '<text class="tr-big" x="200" y="300" font-size="20">230</text></svg>');
  assert.ok(failsOn(layoutChecks(bad, live), 'each live number'));
});

test('page audit catches text running off the 412 px frame', () => {
  const bad = clean().replace('</svg>', '<text class="tr-time" x="380" y="352" font-size="12">next 60 seconds of ride</text></svg>');
  assert.ok(failsOn(layoutChecks(bad, live), 'text inside'));
});

test('page audit catches a big number shrunk below what the Peloton distance needs', () => {
  const bad = clean().replace(/(class="tr-num" data-m="power"[^>]*)font-size="46"/, '$1font-size="20"');
  assert.ok(failsOn(sizeChecks(bad), 'tr-num power'));
  assert.ok(!sizeChecks(clean()).find((r) => r.what.startsWith('tr-num') && !r.ok));
});

test('page audit catches a zone colour that fades on the day panel', () => {
  const story = readFileSync(new URL('../story.css', import.meta.url), 'utf8');
  const theme = readFileSync(new URL('../theme.css', import.meta.url), 'utf8');
  assert.ok(zoneContrast(story, theme).every((r) => r.ok));
  const bad = theme.replace(/(--z4-ink: )#[0-9a-f]{6}/, '$1#ffb020');
  assert.ok(zoneContrast(story, bad).find((r) => r.persona === 'day' && !r.ok));
  // and zone words painted with anything but the zone tokens fail too
  assert.ok(zoneContrast(story.replace('.tr-zone { fill: var(--zc)', '.tr-zone { fill: var(--accent)'), theme).find((r) => !r.ok));
});

test('text widths follow the screenshot measure', () => {
  // "hard, lactate likely building" at 11.5 units measured about 150 units wide
  assert.ok(Math.abs(width('hard, lactate likely building', 11.5) - 150) < 15);
  assert.equal(texts('<svg><text class="a" x="10" y="20" font-size="10">AB</text></svg>')[0].x1.toFixed(1), (10 + 15).toFixed(1));
});

test('page audit catches the Dec 19 live bug: two zone tags in capitals running together', () => {
  const caps = clean().replace(/(class="tr-zone"[^>]*>)[^<]+</g, '$1Z4 THRESHOLD<');
  assert.ok(failsOn(layoutChecks(caps, live), 'header text'));
});

test('page audit catches the Dec 19 night bug: a big number with no colour', () => {
  const bad = clean().replace('</svg>', '<text class="tr-num" data-m="speed" x="380" y="300" font-size="34" text-anchor="end">17.9</text></svg>');
  assert.ok(failsOn(layoutChecks(bad, live), 'every big number'));
});

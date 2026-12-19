/**
 * W2 live ride glance: the rider's mid-ride questions about Focus, each with
 * its answer key, written before the change that answers it (LESSONS.md).
 * States follow the cognitive walkthrough in tools/audit/glance.mjs.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneBarsSvg } from '../../src/zone-bars.js';

const base = { ftp: 220, maxHr: 190 };
const y = (svg, m) => Number(svg.match(new RegExp(`class="tr-num" data-m="${m}"[^>]* y="([\\d.]+)"`))?.[1]);

test('Q: On a heart-rate ride with no power meter, what do I do, and is power being measured?', () => {
  const svg = zoneBarsSvg({ ...base, live: { watts: null, hr: 150, rpm: null }, band: { hr: [130, 145] }, lead: 'hr' }).svg;
  // the coached metric leads: its row sits above power's, so the instruction is the first thing seen
  assert.ok(y(svg, 'hr') < y(svg, 'power'), 'heart rate row should be on top when heart rate is coached');
  assert.match(svg, /▼ 5 bpm less/);
  // a missing sensor says so in words, not a bare "--" over an empty bar
  assert.match(svg, /data-m="power"[^>]*>no power reading</);
  assert.match(svg, /class="zb-bar-empty" data-m="power"/);
  // cadence missing reads as missing too, not as a number
  assert.match(svg, /no cadence reading/);
});

test('Q: On a power ride, power stays the top row and a live reading shows no "no reading" note', () => {
  const svg = zoneBarsSvg({ ...base, live: { watts: 240, hr: 150, rpm: 90 }, band: { power: [230, 255] }, lead: 'power' }).svg;
  assert.ok(y(svg, 'power') < y(svg, 'hr'));
  assert.doesNotMatch(svg, /no (power|heart rate|cadence) reading/);
});

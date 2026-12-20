/**
 * P-310 (UI audit, severity 2): on the heart-rate zone strip the target
 * frame's side ran through the zone digit it sat on, and the heading arrow
 * was drawn into the pointer's lower tip, so where to aim read two ways.
 * Q1 the target bracket marks its band with corner stubs above and below the
 *    strip, so no side crosses the zone digits.
 * Q2 the heading arrow shows only when it clears the pointer, so the two
 *    never draw on top of each other.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneBarsSvg } from '../../src/zone-bars.js';

const svg = (o) => zoneBarsSvg({ live: { watts: 200, hr: 187, rpm: 90 }, ftp: 200, maxHr: 190, band: { hr: [174, 183] }, lead: 'hr', ...o }).svg;
const nums = (d) => d.match(/-?[\d.]+/g).map(Number);

test('Q1 the bracket sides stop short of the strip, clear of the digits', () => {
  const s = svg({});
  const d = s.match(/class="zb-target" data-m="hr" d="([^"]+)"/)?.[1];
  assert.ok(d, 'bracket drawn');
  const seg = s.match(/class="zb-seg" data-m="hr"[^>]*y="([\d.]+)"[^>]*height="([\d.]+)"/);
  const [top, h] = [Number(seg[1]), Number(seg[2])];
  // every vertical stretch of the path stays outside the middle of the strip, where the digits sit
  const parts = d.split('M').filter(Boolean).map(nums);
  for (const [x1, y1, x2, y2] of parts) {
    if (x1 !== x2) continue;
    const [lo, hi] = [Math.min(y1, y2), Math.max(y1, y2)];
    assert.ok(hi <= top + h * 0.25 || lo >= top + h * 0.85, `vertical ${lo}-${hi} crosses the digits (${top}-${top + h})`);
  }
});

test('Q2 the heading arrow is drawn only when it clears the pointer', () => {
  assert.doesNotMatch(svg({ live: { watts: 200, hr: 187, rpm: 90 }, hrHeading: 189.5 }), /zb-heading/, 'a heading inside the pointer is left out');
  assert.match(svg({ live: { watts: 200, hr: 160, rpm: 90 }, hrHeading: 175 }), /zb-heading/, 'a heading well clear still shows');
});

/** Effort rows show only what changes from row to row; what they share goes in the story. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effortsHtml } from '../src/efforts.js';

const e = (o) => ({ start: 0, sec: 240, watts: 230, zone: 5, hr: 160, peakHr: 172, hrDrop: 20, ...o });
const rows = (html) => [...html.matchAll(/<li><b>\d+<\/b> ([^<]*)<\/li>/g)].map((m) => m[1]);

test('differing length, zone and peak each stay in the rows', () => {
  const html = effortsHtml([e({ sec: 240 }), e({ sec: 300, zone: 4, peakHr: 175 })]);
  assert.deepEqual(rows(html), ['4:00 · 230 W · Z5 · heart rate up to 172, down 20 after', '5:00 · 230 W · Z4 · heart rate up to 175, down 20 after']);
  assert.doesNotMatch(html, /peaked at/);
});

test('one effort keeps everything in its row', () => {
  assert.deepEqual(rows(effortsHtml([e({})])), ['4:00 · 230 W · Z5 · heart rate up to 172, down 20 after']);
});

test('no heart rate: rows carry no heart-rate words and the story no peak', () => {
  const html = effortsHtml([e({ peakHr: null, hrDrop: null }), e({ peakHr: null, hrDrop: null, watts: 220 })]);
  assert.deepEqual(rows(html), ['230 W', '220 W']);
  assert.doesNotMatch(html, /peaked|heart rate/);
});

test('shared peak with a missing drop says only the peak in the story', () => {
  const html = effortsHtml([e({ hrDrop: null }), e({ hrDrop: null, watts: 225 })]);
  assert.deepEqual(rows(html), ['230 W', '225 W']);
  assert.match(html, /Heart rate peaked at 172 in each\./);
});

test('rows stop at 10', () => {
  assert.equal(rows(effortsHtml(Array.from({ length: 12 }, (_, i) => e({ watts: 200 + i })))).length, 10);
});

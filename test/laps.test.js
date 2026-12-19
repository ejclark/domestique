/** Laps (laps.js): tap to close one, spoken, listed after the ride. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Laps, lapLine, lapsHtml } from '../src/laps.js';

test('a lap closes with its time and averages, and the next one starts', () => {
  const l = new Laps();
  assert.equal(l.mark(), null); // nothing ridden yet
  for (let i = 0; i < 252; i++) l.add({ watts: 180 + (i % 2) * 4, hr: 168 });
  const lap = l.mark();
  assert.deepEqual(lap, { n: 1, ms: 252000, watts: 182, hr: 168, maxW: 184 });
  assert.equal(lapLine(lap), 'Lap 1: 4:12 at 182 watts, heart rate 168.');
  for (let i = 0; i < 60; i++) l.add({ watts: 300, hr: null });
  assert.equal(l.current().n, 2);
  assert.equal(lapLine(l.current()), 'Lap 2: 1:00 at 300 watts.');
});

test('the ride end keeps the last lap; one lap alone shows no table', () => {
  const l = new Laps();
  for (let i = 0; i < 30; i++) l.add({ watts: 150, hr: 140 });
  assert.equal(lapsHtml(l.all()), '');
  l.mark();
  for (let i = 0; i < 40; i++) l.add({ watts: 220, hr: 160 });
  const all = l.all();
  assert.equal(all.length, 2);
  const html = lapsHtml(all);
  assert.match(html, /<tr data-best="true"><td>2<\/td><td>0:40<\/td><td>220 W/);
});

test('glitches over 2500 W are ignored', () => {
  const l = new Laps();
  l.add({ watts: 200, hr: 150 });
  l.add({ watts: 9000, hr: 150 });
  assert.equal(l.current().watts, 200);
});

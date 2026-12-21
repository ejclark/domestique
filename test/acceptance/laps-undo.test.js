/**
 * Laps (src/laps.js). Eric, Dec 21: "Tapping the lap instantly increases the lap which feels wrong. No ability to
 * recover from accidentally tapping"; "Laps feel more like a configuration option.. to set the distance per lap
 * (default is 5 miles on garmin)". The tap still laps at once; it can be undone; laps close by distance.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Laps, AUTO_LAP_MI, UNDO_SEC } from '../../src/laps.js';

const ride = (laps, sec, live) => { let auto = null; for (let i = 0; i < sec; i++) auto = laps.add(live) ?? auto; return auto; };

test('a tapped lap can be undone: the two laps become one again, sums intact', () => {
  const l = new Laps({ autoMi: 0 });
  ride(l, 60, { watts: 200, hr: 150 });
  assert.equal(l.mark().n, 1);
  ride(l, 30, { watts: 100, hr: 120 });
  const now = l.unmark();
  assert.equal(l.done.length, 0);
  assert.equal(now.ms, 90000);
  assert.equal(now.watts, Math.round((200 * 60 + 100 * 30) / 90));
  assert.equal(l.unmark(), null, 'nothing more to undo');
});

test('laps close by themselves every 5 miles by default, as Garmin', () => {
  assert.equal(AUTO_LAP_MI, 5);
  const l = new Laps();
  const lap = ride(l, 15 * 60 + 5, { watts: 200, mph: 20 }); // 20 mph: 5 miles in 15 minutes
  assert.ok(lap, 'a lap closed');
  assert.equal(lap.auto, true);
  assert.equal(lap.n, 1);
  assert.ok(Math.abs(lap.miles - 5) < 0.02);
});

test('auto lap off: only taps close laps', () => {
  const l = new Laps({ autoMi: 0 });
  assert.equal(ride(l, 3600, { watts: 200, mph: 20 }), null);
  assert.equal(l.done.length, 0);
});

test('the page offers the undo for a few seconds and an Auto lap setting defaulting to 5 miles', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../../src/app.js', import.meta.url), 'utf8');
  assert.match(html, /id="lap-undo"[^>]*hidden/);
  assert.match(html, /id="auto-lap"[\s\S]*value="5">5 miles/);
  assert.ok(UNDO_SEC >= 5 && UNDO_SEC <= 10);
  assert.match(app, /function markLap\(\) \{\n  if \(!riding\) return;\n  const lap = laps\.mark\(\);/, 'the tap laps at once, no delay');
});

test('undo keeps the higher peak of the two laps; a speed of 0 or a glitch adds no distance', () => {
  const l = new Laps({ autoMi: 0 });
  ride(l, 10, { watts: 400 });
  l.mark();
  ride(l, 10, { watts: 150 });
  assert.equal(l.unmark().maxW, 400);
  const d = new Laps({ autoMi: 0 });
  ride(d, 60, { watts: 100, mph: 0 });
  ride(d, 60, { watts: 100, mph: 95 });
  assert.equal(d.mark().miles, undefined, 'no speed read, no miles');
  const e = new Laps({ autoMi: 0 });
  ride(e, 3600, { watts: 100, mph: 79.9 });
  assert.ok(Math.abs(e.mark().miles - 79.9) < 0.05, 'a real speed counts, every second, in miles per hour');
});

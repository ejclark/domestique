/**
 * Laps (src/laps.js). Eric, Dec 21: "Tapping the lap instantly increases the lap which feels wrong. No ability to
 * recover from accidentally tapping"; "Laps feel more like a configuration option.. to set the distance per lap
 * (default is 5 miles on garmin)". A mark still laps at once; it can be undone; laps close by themselves.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Laps, UNDO_SEC } from '../../src/laps.js';
import { DEFAULT_RULE, OFF } from '../../src/lap-rule.js';

const ride = (laps, sec, live) => { let auto = null; for (let i = 0; i < sec; i++) auto = laps.add(live) ?? auto; return auto; };

test('a tapped lap can be undone: the two laps become one again, sums intact', () => {
  const l = new Laps(OFF);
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
  assert.deepEqual(DEFAULT_RULE, { every: 5, unit: 'mi' });
  const l = new Laps();
  const lap = ride(l, 15 * 60 + 5, { watts: 200, mph: 20 }); // 20 mph: 5 miles in 15 minutes
  assert.ok(lap, 'a lap closed');
  assert.equal(lap.auto, 'mi');
  assert.equal(lap.n, 1);
  assert.ok(Math.abs(lap.miles - 5) < 0.02);
});

test('auto lap off: only taps close laps', () => {
  const l = new Laps(OFF);
  assert.equal(ride(l, 3600, { watts: 200, mph: 20 }), null);
  assert.equal(l.done.length, 0);
});

test('laps by minutes count moving time; a change mid-lap never closes one on the spot', () => {
  const l = new Laps({ every: 10, unit: 'min' });
  assert.equal(ride(l, 599, { watts: 200 }), null);
  assert.equal(ride(l, 1, { watts: 200 })?.auto, 'min', 'at ten minutes, no speed needed');
  ride(l, 12 * 60 - 120, { watts: 200 }); // 10 more minutes: lap 2 closes
  assert.equal(l.done.length, 2);
  ride(l, 7 * 60, { watts: 200 });
  l.follow({ every: 5, unit: 'min' }); // already past five
  assert.equal(ride(l, 299, { watts: 200 }), null);
  assert.equal(ride(l, 1, { watts: 200 })?.ms, 12 * 60000, 'one full length from the change');
  ride(l, 120, { watts: 200 });
  l.follow({ every: 5, unit: 'min' }); // not past it: the time ridden counts
  assert.equal(ride(l, 180, { watts: 200 })?.ms, 5 * 60000);
});

test('undoing a lap that closed by itself does not close it again at once', () => {
  const l = new Laps({ every: 5, unit: 'min' });
  assert.ok(ride(l, 300, { watts: 200 }));
  l.unmark();
  assert.equal(ride(l, 299, { watts: 200 }), null);
  assert.equal(ride(l, 1, { watts: 200 })?.ms, 600000);
});

test('no lap button on the ride screen: marking one is in Adjust, with its undo; Settings takes miles, minutes or off', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  const part = (from, to) => html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from)));
  assert.doesNotMatch(part('<section class="controls">', '</section>'), /lap-undo|id="lap"/);
  const adjust = part('<dialog id="adjust"', '</dialog>');
  assert.match(adjust, /id="lap"/);
  assert.match(adjust, /id="lap-undo"[^>]*hidden/);
  assert.match(html, /id="auto-lap" type="number"/);
  assert.match(html, /id="auto-lap-unit"[\s\S]*value="mi">miles[\s\S]*value="min">minutes[\s\S]*value="off">off/);
  assert.ok(UNDO_SEC >= 5 && UNDO_SEC <= 10);
});

test('undo keeps the higher peak of the two laps; a speed of 0 or a glitch adds no distance', () => {
  const l = new Laps(OFF);
  ride(l, 10, { watts: 400 });
  l.mark();
  ride(l, 10, { watts: 150 });
  assert.equal(l.unmark().maxW, 400);
  const d = new Laps(OFF);
  ride(d, 60, { watts: 100, mph: 0 });
  ride(d, 60, { watts: 100, mph: 95 });
  assert.equal(d.mark().miles, undefined, 'no speed read, no miles');
  const e = new Laps(OFF);
  ride(e, 3600, { watts: 100, mph: 79.9 });
  assert.ok(Math.abs(e.mark().miles - 79.9) < 0.05, 'a real speed counts, every second, in miles per hour');
});

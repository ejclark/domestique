/**
 * Answer key for Focus's zone bars: where a value sits on the bar, where
 * heart rate is heading, how far the cue says to go, which zone is lit,
 * when the drift flag shows and what the ride's hard-time line counts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barPos, heading, zoneBarsSvg } from '../src/zone-bars.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
const X = (pos) => (12 + pos * 376).toFixed(1);

test('zone bars key: each power zone gets a seventh of the bar, ending at 2x FTP', () => {
  near(barPos('power', 0, 200), 0);
  near(barPos('power', 110, 200), 1 / 7); // 55%: start of Z2
  near(barPos('power', 302, 200), 6 / 7); // 151%: start of Z7
  near(barPos('power', 351, 200), 6.5 / 7); // halfway from 151% to 200%
  near(barPos('power', 400, 200), 1);
  near(barPos('power', 900, 200), 1);
  near(barPos('power', -10, 200), 0);
});

test('zone bars key: each heart-rate zone gets a fifth, from half of max to 105%', () => {
  near(barPos('hr', 95, 190), 0);
  near(barPos('hr', 104.5, 190), 0.1); // 55%: halfway through Z1
  near(barPos('hr', 171, 190), 0.8); // 90%: start of Z5
  near(barPos('hr', 185.25, 190), 0.9); // 97.5%
  near(barPos('hr', 199.5, 190), 1);
  near(barPos('hr', 50, 190), 0);
});

const climb = (n, start = 140, rate = 1) => Array.from({ length: n }, (_, i) => ({ t: i * 1000, hr: start + i * rate }));

test('zone bars key: heading needs 10 heart-rate seconds and projects the slope 20 s on', () => {
  assert.equal(heading(climb(9)), null);
  near(heading(climb(10)), 149 + 20);
  near(heading(climb(30)), 169 + 20); // only the last 20 s count
  near(heading([...climb(10), { t: 99999, hr: null }]), 169); // dropouts skipped
  near(heading(climb(10, 150, 0)), 150);
  assert.equal(heading(Array.from({ length: 12 }, () => ({ t: 5, hr: 150 }))), null); // no time passed
  near(heading(climb(12), 10), 151 + 10);
});

const svg = (o) => zoneBarsSvg({ live: { watts: null, hr: null, rpm: null }, ftp: 200, maxHr: 190, ...o }).svg;
const state = (s, m) => s.match(new RegExp(`class="tr-state" data-m="${m}"[^>]*>([^<]*)<`))?.[1];

test('zone bars key: the coached cue rounds how far to go; the other metric only says where it sits', () => {
  assert.equal(state(svg({ live: { watts: 187.6, hr: 140 }, band: { power: [200, 250], hr: [150, 160] } }), 'power'), '\u25B2 12 W more');
  assert.equal(state(svg({ live: { watts: 263.5 }, band: { power: [200, 250] } }), 'power'), '\u25BC 14 W less');
  // on target, the status line says it all (F-40); off it, the line says which way in words
  assert.equal(state(svg({ live: { watts: 250 }, band: { power: [200, 250] } }), 'power'), undefined);
  const dir = (s) => s.match(/class="tr-dir" data-m="power" data-dir="(\w+)"[^>]*>([^<]*)</)?.slice(1).join(' ');
  assert.equal(dir(svg({ live: { watts: 250 }, band: { power: [200, 250] } })), 'ok on target: hold it');
  assert.equal(dir(svg({ live: { watts: 187.6 }, band: { power: [200, 250] } })), 'up below target: go harder');
  assert.equal(dir(svg({ live: { watts: 263.5 }, band: { power: [200, 250] } })), 'down above target: ease off');
  assert.equal(dir(svg({ live: { watts: 100 }, band: { power: [110, 140] }, stepKind: 'rest' })), 'ok on target: hold it'); // easier is fine in a rest
  assert.equal(state(svg({ live: { watts: 210, hr: 140 }, band: { hr: [150, 160] } }), 'hr'), 'below guide · follow power');
  assert.equal(state(svg({ live: { hr: 165 }, band: { hr: [150, 160] } }), 'hr'), 'above guide · follow power');
  assert.equal(state(svg({ live: { hr: 155 }, band: { hr: [150, 160] } }), 'hr'), 'in guide');
  assert.equal(state(svg({ lead: 'hr', live: { hr: 147.4 }, band: { hr: [150, 160] } }), 'hr'), '\u25B2 3 bpm more');
  assert.equal(state(svg({ live: { watts: 190 } }), 'power'), undefined); // no band, no cue
});

test('zone bars key: exactly one zone is lit, the one you are in, on the coached bar only', () => {
  const s = svg({ live: { watts: 200, hr: 160 } }); // power Z4 (100% FTP), heart rate Z4 (84% max)
  assert.deepEqual([...s.matchAll(/class="zb-seg" data-m="power" data-z="(\d)" data-lit/g)].map((m) => m[1]), ['4']);
  assert.doesNotMatch(s, /class="zb-seg" data-m="hr"/); // one zone on screen (r5-b): heart rate is a number and a word
  assert.equal([...s.matchAll(/class="zb-key" data-lit/g)].length, 1);
  assert.doesNotMatch(svg({}), /data-lit/);
  assert.match(s, /class="tr-num" data-m="power"[^>]*>200</);
  assert.match(svg({ live: { watts: 229.5 } }), /class="tr-num" data-m="power"[^>]*>230</);
});

test('zone bars key: the heart-rate drift flag shows from 5 bpm, never on power', () => {
  const at = (drift) => svg({ live: { watts: 230, hr: 160 }, drift });
  assert.match(at(5), /class="tr-mean" data-m="hr" data-drift="true"/);
  assert.doesNotMatch(at(4.9), /data-drift/);
  assert.doesNotMatch(at(NaN), /data-drift/);
  assert.doesNotMatch(at(5), /data-m="power" data-drift/);
});

test('zone bars key: the target bracket and your pointer sit at their zone positions', () => {
  // on target, so the zone-led row's slim strip (F-43): top 96, 18 tall
  const s = svg({ live: { watts: 110 }, band: { power: [110, 152] } });
  // corner stubs above and below the strip (P-310): top stubs 91 to 99, bottom 112 to 119
  assert.match(s, new RegExp(`class="zb-target" data-m="power" d="M${X(1 / 7)},91 L${X(1 / 7)},99 M${X(2 / 7)},91 L${X(2 / 7)},99 M${X(1 / 7)},112 L${X(1 / 7)},119 `));
  assert.match(s, new RegExp(`class="zb-mark" data-m="power" d="M${X(1 / 7)},95 `));
  const n = svg({ live: { watts: 110 }, next: { power: [110, 152] } });
  assert.match(n, new RegExp(`class="zb-next" data-m="power" x="${X(1 / 7)}" y="80" width="${(376 / 7).toFixed(1)}"`));
  assert.doesNotMatch(svg({ lead: 'hr', next: { power: [110, 152] } }), /zb-next/); // coached bar only
});

test('zone bars key: the heading arrow shows only for a 2 bpm change that moves the pointer', () => {
  // on the coached heart-rate bar (the only bar heart rate has since r5-b; trace.js shows it only then)
  assert.match(svg({ lead: 'hr', live: { hr: 150 }, hrHeading: 160 }), /zb-heading/);
  assert.doesNotMatch(svg({ lead: 'hr', live: { hr: 150 }, hrHeading: 151.9 }), /zb-heading/);
  assert.doesNotMatch(svg({ lead: 'hr', live: { hr: 80 }, hrHeading: 90 }), /zb-heading/); // both below the bar: no move
});

const story = (s) => s.match(/zb-story"[^>]*>([^<]*)</)?.[1];

test('zone bars key: the hard-time line counts from 5 s, joins Z6 and Z7, and switches to minutes at 60 s', () => {
  assert.equal(story(svg({ zoneMs: { power: [0, 0, 0, 4999, 5000, 3000, 2500] } })), 'This ride: Z5 5 s \u00b7 Z6+ 6 s');
  assert.equal(story(svg({ zoneMs: { power: [0, 0, 0, 59400, 60000, 89999, 0] } })), 'This ride: Z4 59 s \u00b7 Z5 1 min \u00b7 Z6+ 1 min');
  assert.equal(story(svg({ zoneMs: { power: [0, 0, 0, 90000, 0, 0, 0] } })), 'This ride: Z4 2 min');
  assert.equal(story(svg({ zoneMs: { power: [0, 0, 0, 0, 0] } })), 'This ride: no time in Z4 or harder yet');
  assert.equal(story(svg({ lead: 'hr', zoneMs: { power: [0, 0, 0, 90000, 0], hr: [0, 0, 0, 0, 6000] } })), 'Heart rate this ride: Z5 6 s');
  assert.equal(story(svg({ lead: 'hr', zoneMs: { power: [] } })), 'Heart rate this ride: no Z4 or Z5 yet');
  assert.equal(story(svg({})), undefined);
});

/**
 * Plain words for the screen parts blind riders keep stumbling on (round 9
 * expert friction, heuristic review H26 and H28, held-out F-48 reopened):
 * each rider question with its answer key, checked on the blind-rider prompt
 * (tools/ux-eval/screens.mts), which draws with the app's own code, plus the
 * pure functions' edges.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { liveScreen, startScreen } from '../../tools/ux-eval/screens.mts';
import { storyHead, chartMarks, rideSvg } from '../../src/story.ts';
import { watchText } from '../../src/spotlight.ts';
import { zoneBarsSvg } from '../../src/zone-bars.ts';
import { coachNote, readiness } from '../../src/preflight.ts';

const line = (screen, k) => screen.split('\n').find((l) => l.startsWith(k)) ?? '';
const work = (state, verdict = null, n = 1) => ({ kind: 'work', state, verdict, name: `Interval ${n} of 9` });

// H28 "How did my intervals go so far?" Threshold, rest after a first interval ridden under. Key: interval 1
// under target, 2 to go, said like a person, not "0 of 1 finished on target · 2 to go".
test('H28: the interval head says each finished interval in words, then how many are left', () => {
  const { screen } = liveScreen({ plan: 'threshold', at: 1100, persona: 'fader', view: 'workout', heart: { hrShift: 30, from: 980 } });
  assert.match(screen, /Interval by interval\s+Interval 1 under target; 2 to go/);
  assert.doesNotMatch(screen, /finished on target/);
});

test('H28: storyHead groups intervals by how they went, in ride order, both sides of each count', () => {
  assert.equal(storyHead([work('next')]), '1 interval planned');
  assert.equal(storyHead([work('done', 'low', 1), work('next', null, 2), work('next', null, 3)]), 'Interval 1 just under; 2 to go');
  assert.equal(storyHead([work('done', 'ok', 1), work('done', 'under', 2)]), 'Interval 1 on target, interval 2 under target');
  assert.equal(storyHead([work('done', 'over', 1), work('next', null, 2)]), 'Interval 1 over target; 1 to go');
  assert.equal(storyHead([work('done', 'ok', 1), work('done', 'ok', 2), work('now', null, 3)]), 'Intervals 1 and 2 on target; 1 to go');
  assert.equal(storyHead([1, 2, 3].map((n) => work('done', 'ok', n))), 'Intervals 1, 2 and 3 on target');
  assert.equal(storyHead([work('done', 'ok', 1), work('done', 'high', 2), work('done', 'ok', 3)]), 'Intervals 1 and 3 on target, interval 2 just over');
  // past three in one group, a count: a list of four numbers is read, not glanced
  assert.equal(storyHead([1, 2, 3, 4].map((n) => work('done', 'ok', n)).concat(work('done', 'low', 5))), '4 intervals on target, interval 5 just under');
});

// H28 "What do the 1 ! 2 3 marks over the chart mean?" Key: the numbers are the intervals, ! is under target.
test('H28: the chart key names the interval numbers and every mark the chart shows', () => {
  const { screen } = liveScreen({ plan: 'threshold', at: 1100, persona: 'fader', view: 'workout', heart: { hrShift: 30, from: 980 } });
  assert.match(screen, /1 ! 2 3/);
  assert.match(screen, /1 2 3 on the chart: intervals · ! under target/);
  assert.equal(chartMarks([work('done', 'ok', 1), work('done', 'low', 2), work('next', null, 3)]), '1 2 3 on the chart: intervals · ✓ on target · ▼ just under');
  assert.equal(chartMarks([work('done', 'under', 1), work('done', 'over', 2)]), '1 2 on the chart: intervals · ! well off target');
  assert.equal(chartMarks([work('done', 'high', 1), work('done', 'over', 2)]), '1 2 on the chart: intervals · ▲ just over · ! over target');
  assert.equal(chartMarks([work('next', null, 1)]), '1 on the chart: intervals');
  assert.equal(chartMarks([{ kind: 'free', state: 'now', name: '0 to 10 min' }]), '');
  // a step under way has a verdict so far, but the chart marks only finished ones, so the key names only theirs
  assert.equal(chartMarks([work('done', 'ok', 1), work('now', 'low', 2)]), '1 2 on the chart: intervals · ✓ on target');
  const seg = (state, verdict, n, t0) => ({ ...work(state, verdict, n), name: `Interval ${n} of 2`, t0, ms: 60000, left: state === 'now' ? 30000 : 0, pts: [], band: [190, 210] satisfies [number, number], hrBand: null, now: null });
  const svg = rideSvg([seg('done', 'ok', 1, 0), seg('now', 'low', 2, 60000)], 200, 0);
  assert.deepEqual([...svg.matchAll(/class="sl-rep"[^>]*>([^<]*)</g)].map((m) => m[1]), ['1 ✓', '2']);
  // the numbers come from the steps' names, not their places: a ride picked up at interval 4 says 4
  assert.equal(storyHead([work('done', 'ok', 4), work('next', null, 5)]), 'Interval 4 on target; 1 to go');
  assert.equal(chartMarks([work('done', 'ok', 4)]), '4 on the chart: intervals · ✓ on target');
});

// H26 "What's the second thing it wants me to check?" VO2 by heart rate, near max in an interval, over the band
// too. Key: heart rate near max is normal here, and heart rate is over the band: named in words, no bare "+1",
// under a label that isn't a smartwatch.
test('H26: the status line names every issue in words, under "Check", never a bare +1', () => {
  const { screen } = liveScreen({ plan: 'vo2', at: 700, persona: 'steady', mode: 'hr' });
  assert.equal(line(screen, 'Check:'), 'Check: Heart rate 188, near your max 190: normal in a hard interval · also heart rate over your band');
  assert.doesNotMatch(screen, /^Watch:/m);
  assert.doesNotMatch(screen, /\+\d\b(?! ?%)/);
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  assert.match(html, /<span class="watch-k">Check<\/span>/);
});

test('H26: watchText, one item, two, three, and none', () => {
  const a = { key: 'band', text: 'Power under your band' };
  const b = { key: 'drift', text: 'Heart rate drifting 6.2%' };
  const c = { key: 'lost-hr', text: 'No heart rate signal: power still leads, ride on' };
  assert.equal(watchText([], 'All clear'), 'All clear');
  assert.equal(watchText([]), 'All clear');
  assert.equal(watchText([], ''), 'All clear'); // the coach's idle words can be empty before the ride starts
  assert.equal(watchText([a]), 'Power under your band');
  assert.equal(watchText([c, a]), 'No heart rate signal: power still leads, ride on · also power under your band');
  assert.equal(watchText([a, b, c]), 'Power under your band · also heart rate drifting 6.2% and no heart rate signal');
});

// Zone strip "What do 1 2 3 4 5 6 7 count, and which one am I in?" Key: power zones, 1 to 7; you're in zone 1
// (a rest), heart rate zones 1 to 5 when heart rate is coached.
test('zone strip: the coached bar says whose zones it counts and which one is lit', () => {
  const p = liveScreen({ plan: 'threshold', at: 1100, persona: 'fader' }).screen;
  assert.match(p, /\n1 2 3 4 5 6 7\nPower zones 1 to 7: you're in zone 1\n/);
  const h = liveScreen({ plan: 'vo2', at: 700, persona: 'steady', mode: 'hr' }).screen;
  assert.match(h, /\n1 2 3 4 5\nHeart rate zones 1 to 5: you're in zone 5\n/);
  // no reading: the scale is named, no zone claimed
  const none = zoneBarsSvg({ live: { watts: null, hr: 150, rpm: null }, ftp: 200, maxHr: 190, band: { power: [140, 160] }, lead: 'power' }).svg;
  assert.match(none, />Power zones 1 to 7</);
  assert.doesNotMatch(none, /you're in zone/);
  // drifting: the drift line takes the slot, the caption steps aside (one line per slot, never stacked)
  const drift = zoneBarsSvg({ live: { watts: 150, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [140, 160] }, lead: 'power', drift: 8 }).svg;
  assert.doesNotMatch(drift, /zones 1 to 7/);
  // the screen reader hears it too
  const lit = zoneBarsSvg({ live: { watts: 150, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [140, 160] }, lead: 'power' }).svg;
  assert.match(lit, /aria-label="[^"]*power zone 2 of 7/);
});

// F-48 (reopened) "Only my strap is on. What will this ride coach me by?" Key: heart rate (the band sits on the
// workout's target line, ADR 0055), on a
// line of its own by the sensors, not inside the Start button.
test('F-48: strap only, a line by the sensors says the ride coaches by heart rate and what the strap gives', () => {
  for (const profile of ['new', 'owner']) {
    const s = startScreen({ hr: 'live', power: 'off', profile }).screen;
    const pre = s.indexOf('Preflight');
    const note = s.indexOf('Your strap is enough: this ride coaches by heart rate. Without the pedals, no watts show.');
    assert.match(s, /Hold 133–151 bpm/, 'the band, once');
    assert.ok(pre >= 0 && note > pre && note < s.indexOf('[button: Heart rate strap'), `${profile}: under the Preflight head, above the rows`);
    // the button says what the ride uses (F-61), no longer the place the answer hides
    assert.match(s, /\[button: Start with heart rate only\]/);
  }
  const plan = startScreen({ hr: 'live', power: 'off', profile: 'new', plan: 'threshold' }).screen;
  assert.match(plan, /Your strap is enough: this ride coaches by heart rate\. Without the pedals, no watts show\./);
});

test('F-48: coachNote speaks only when the coached sensor reads and another one needed does not', () => {
  const band = { mode: 'hr' as const, low: 145, high: 160 };
  assert.equal(coachNote({ hr: 'live', power: 'off' }, band), 'Your strap is enough: this ride coaches by heart rate. Without the pedals, no watts show.');
  assert.equal(coachNote({ hr: 'live', power: 'quiet' }, { ...band, planned: true }), 'Your strap is enough: this ride coaches by heart rate. Without the pedals, no watts show.');
  assert.equal(coachNote({ hr: 'off', power: 'live' }, { mode: 'power', low: 140, high: 160 }), 'Your pedals are enough: this ride coaches by power. Without the strap, no heart rate shows.');
  assert.equal(coachNote({ hr: 'live', power: 'live' }, band), '');
  assert.equal(coachNote({ hr: 'off', power: 'live' }, band), '');
  assert.equal(coachNote({ hr: 'off', power: 'off' }, band), '');
  assert.equal(coachNote({ hr: 'live', power: 'off' }, {}), '');
  assert.equal(readiness({ hr: 'live', power: 'off' }).start, 'Start with heart rate only'); // F-61
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  assert.match(html, /<header class="pf-head">[\s\S]*?<\/header>\s*(<!--[\s\S]*?-->\s*)?<p id="pf-coach"/);
});

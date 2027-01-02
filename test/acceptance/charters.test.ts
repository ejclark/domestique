/**
 * View charters (ADR 0025): every ride view, the rest view included, answers
 * one rider question, and each pill on the page has a charter.
 * Q (Eric, Dec 19): "Does each view have an explicit purpose?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARTERS } from '../../src/view-charters.ts';
import { VIEWS } from '../../src/views.ts';
import { restCard } from '../../src/rest-view.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');

test('Q1 every view, and every pill on the page, has one question, a moment, an act and what it leaves out', () => {
  for (const v of [...VIEWS, 'rest']) {
    const c = CHARTERS[v];
    assert.ok(c, `charter for ${v}`);
    assert.match(c.question, /\?$/, `${v} asks one question`);
    for (const k of ['moment', 'act']) assert.ok(c[k], `${v} has a ${k}`);
    assert.ok(c.shows.length && c.leaves.length, `${v} says what it shows and what it leaves`);
  }
  const pills = [...html.matchAll(/data-view-pill="([a-z]+)"[^>]*>(?:<i[^>]*><\/i>)?([^<]+)</g)].map((m) => [m[1], m[2]]);
  assert.deepEqual(pills.map(([v]) => v), VIEWS);
  for (const [v, label] of pills) assert.equal(CHARTERS[v].pill, label, `${v}'s pill reads its charter's name`);
});

test('Q2 one view revolves around the workout and one is raw data, and they show different sections', () => {
  const css = readFileSync(new URL('../../view-charters.css', import.meta.url), 'utf8');
  assert.match(CHARTERS.all.question, /workout/i);
  assert.match(CHARTERS.data.question, /raw/i);
  assert.match(css, /data-lens="workout"\] \.ride > :is\(\.trace, \.tiles, #session, \.mini, \.chart\) \{ display: none/);
  assert.match(css, /data-lens="data"\] \.ride > :is\(\.story, #plan, \.trace, \.tiles, #session, \.mini, \.chart\) \{ display: none/);
});

test('Q3 (rest view) "How did that interval go, and am I coming down?" in the unit the screen coaches', () => {
  const p = restCard({ kind: 'rest', mode: 'power', rep: 1, reps: 5, watts: 226.4, band: [212, 240], hrEnd: 187, hrNow: 152 });
  assert.equal(p.last, 'Interval 1 of 5: 226 W average, on target (212–240 W)');
  assert.equal(p.heart, 'Heart rate 152 bpm, down 35 since it ended');
  const under = restCard({ kind: 'rest', mode: 'power', rep: 2, reps: 5, watts: 190, band: [212, 240] });
  assert.match(under.last, /190 W average, under target/);
  assert.equal(under.heart, null, 'no strap: no heart line, never a zero');
  const hr = restCard({ kind: 'rest', mode: 'hr', rep: 1, reps: 5, watts: 230, band: [212, 240], peak: 178.4, ceiling: 149, hrEnd: 178, hrNow: 147 });
  assert.equal(hr.last, 'Interval 1 of 5: heart rate peaked at 178 bpm', 'coached by beats: no watts verdict');
  assert.equal(hr.heart, "Heart rate 147 bpm, down 31 since it ended · under the rest's 149 bpm");
  assert.equal(restCard({ kind: 'rest', mode: 'power', rep: 1, reps: 5, hrEnd: 150, hrNow: 149 }).heart, 'Heart rate 149 bpm, not coming down yet');
  assert.equal(restCard({ kind: 'work', mode: 'power', rep: 1, reps: 5 }), null);
  assert.equal(restCard({ kind: 'rest', mode: 'power', rep: 0, reps: 5 }), null, 'a rest before any interval shows nothing');
});

test('Q4 (Eric: "a flat data feed, organized by groupings") Data is label and value rows in groups, with dashes for what was never read', async () => {
  const { feedGroups, feedHtml } = await import('../../src/data-feed.ts');
  const g = feedGroups({ live: { watts: 226, hr: 187, rpm: 96, mph: 21.9, speedSource: 'power', leftPct: 49 }, snap: { avgWatts: 163.4, np: 181, kj: 131, avgHr: 150, maxHr: 188, avgRpm: 90, elapsedMs: 900000, movingMs: 880000, driftPct: -5.5, avgLeftPct: 49 }, ftp: 200, maxHr: 190, mode: 'power', totals: { activeMs: 600000, inBandMs: 588000, stoppedMs: 20000 }, zones: { power: [60000, 600000, 0, 0, 180000, 0, 0], hr: [0, 0, 0, 0, 0] }, lost: [] });
  assert.deepEqual(g.map((x) => x.title), ['Power', 'Heart rate', 'Cadence and speed', 'Ride so far', 'Time in power zones', 'Time in heart-rate zones', 'Settings in use', 'Sensors']);
  const zones = (mode) => feedGroups({ mode, zones: { power: [], hr: [] } }).map((x) => x.title);
  assert.deepEqual(zones('hr'), ['Heart rate', 'Power', 'Cadence and speed', 'Ride so far', 'Time in heart-rate zones', 'Time in power zones', 'Settings in use', 'Sensors'], 'coached by heart rate, it is first');
  const row = (t, k) => g.find((x) => x.title === t).rows.find(([l]) => l === k)[1];
  assert.equal(row('Power', 'Now (3 s average)'), '226 W');
  assert.equal(row('Power', 'Now, share of FTP'), '113%');
  assert.equal(row('Heart rate', 'Creep at the same power (decoupling)'), '-5.5%');
  assert.equal(row('Cadence and speed', 'Speed now (estimated from power)'), '21.9 mph');
  assert.equal(row('Ride so far', 'In the target band'), '98%');
  assert.equal(row('Time in power zones', 'Z5 VO2 max'), '3:00');
  // what comes next is on every view, this one too (critics, ADR 0094)
  const step = { name: 'Warm-up', leftMs: 471000, target: '112–150 W', next: { name: 'interval 1', kind: 'work', ms: 180000, target: '212–240 W' } };
  assert.deepEqual(feedGroups(madeUp({ live: {}, snap: {}, mode: 'power', step }))[0], { title: 'Workout', rows: [['Warm-up', '7:51 left · 112–150 W'], ['Next', 'Interval 1 · 3:00 · 212–240 W']] });
  assert.notEqual(feedGroups({ live: {}, snap: {}, mode: 'power' })[0].title, 'Workout', 'a free ride has none');
  const none = feedGroups({ live: {}, snap: {}, ftp: 200, maxHr: 190, mode: 'hr', lost: ['power'] });
  assert.equal(none.find((x) => x.title === 'Power').rows[0][1], '--', 'never read: a dash, not 0');
  assert.equal(none.find((x) => x.title === 'Sensors').rows.find(([l]) => l === 'Power')[1], 'signal lost');
  assert.ok(!g.flatMap((x) => x.rows).some(([, v]) => /on target|easy|hard|higher than usual/.test(v)), 'no verdicts in the raw feed');
  assert.match(feedHtml(g), /<dt>Average<\/dt><dd>163 W<\/dd>/);
});

test('Q5 (P-322) "How long is left in this rest?" Focus says it once: the step card yields while the live row shows time left', () => {
  const css = readFileSync(new URL('../../view-charters.css', import.meta.url), 'utf8');
  assert.match(css, /\[data-view="focus"\]:has\(\.tr-count\[data-left="true"\]\) #plan-left \{ visibility: hidden; \}/);
  const bars = readFileSync(new URL('../../src/zone-bars.ts', import.meta.url), 'utf8');
  assert.match(bars, /class="tr-count" data-m="\$\{m\}" data-left="true"/, 'the live row marks its time-left reading');
});

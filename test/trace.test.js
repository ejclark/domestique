/** Tests for the Focus view's trace-and-plan panel (trace.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { bandsAhead, bandsNow, direction, pastBands, laneScales, traceSvg, xAt, W, H, AHEAD_S } from '../src/trace.js';
import { mappingChecks, sampleRide } from '../src/layouts.js';
import { Plan, PLANS } from '../src/plan.js';

const coach = (over = {}) => ({ mode: 'power', low: 112, high: 150, anchors: { power: 200, hr: 190 }, ...over });

test('targets ahead: the coach band now, then the plan steps coming in', () => {
  const plan = new Plan(PLANS.vo2.steps);
  plan.tick(560000, true); // 40 s left in the warm-up
  const ahead = bandsAhead({ plan, coach: coach() });
  assert.deepEqual(ahead.power.map((b) => [b.s0, b.s1, b.lo, b.hi]), [[0, 40, 112, 150], [40, 60, 212, 240]]);
  assert.equal(ahead.hr.length, 2);
  assert.equal(ahead.hr[1].lo > ahead.hr[0].hi, true, 'the interval asks more heart rate too');
});

test('a steady ride shows the coached band only, flat for the next 60 s', () => {
  const ahead = bandsAhead({ plan: null, coach: coach({ mode: 'hr', low: 130, high: 145 }) });
  assert.deepEqual(Object.keys(ahead), ['hr']);
  assert.deepEqual(ahead.hr[0], { s0: 0, s1: AHEAD_S, lo: 130, hi: 145 });
  assert.deepEqual(bandsNow(ahead), { hr: [130, 145] });
});

test('arrows say which way to go', () => {
  assert.equal(direction(100, [112, 150]), 'up');
  assert.equal(direction(160, [112, 150]), 'down');
  assert.equal(direction(130, [112, 150]), 'ok');
  assert.equal(direction(null, [112, 150]), null);
  assert.equal(direction(130, undefined), null);
});

test('past target blocks merge seconds with the same band', () => {
  const now = 100000;
  const h = [];
  for (let i = 20; i >= 0; i--) h.push({ t: now - i * 1000, band: { power: i > 10 ? [100, 120] : [200, 220] } });
  const runs = pastBands(h, 'power', now);
  assert.equal(runs.length, 2);
  assert.deepEqual([runs[0].s0, runs[0].s1, runs[1].s0, runs[1].s1], [-20, -11, -10, 0]);
});

test('the power lane always has room for the target and the effort ridden', () => {
  const sc = laneScales({ ftp: 200, maxHr: 190, history: [{ watts: 420 }], bands: { power: [{ hi: 240 }] } });
  assert.ok(sc.power[1] >= 462);
  assert.deepEqual(sc.hr, [95, 190]);
});

test('now sits between 90 s of history and 60 s of plan', () => {
  assert.ok(xAt(-90) < xAt(0) && xAt(0) < xAt(60));
  assert.equal(xAt(-200), xAt(-90));
});

test('a new rider can tell every number apart, whatever the numbers', () => {
  let r = 11;
  const rand = () => (r = (r * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 30; i++) {
    const d = sampleRide(rand);
    const now = 1e6;
    const history = Array.from({ length: 91 }, (_, k) => ({ t: now - (90 - k) * 1000, watts: d.power + 20 * Math.sin(k), hr: d.hr - (90 - k) / 9, rpm: d.rpm }));
    const plan = new Plan(PLANS.threshold.steps);
    plan.tick(rand() * 2400000, true);
    const c = coach({ low: d.target[0], high: d.target[1] });
    const { svg, spec } = traceSvg({ live: { watts: d.power, hr: d.hr, rpm: d.rpm }, history, now, ftp: 200, maxHr: 190, ahead: bandsAhead({ plan, coach: c }) });
    for (const ch of mappingChecks(spec)) assert.ok(ch.named && ch.owned && ch.size, `${ch.m}: ${ch.why}`);
    for (const v of spec.values) assert.ok(v.x >= 0 && v.x + v.w <= W && v.y >= 0 && v.y + v.h <= H, v.m);
    assert.match(svg, /target \d+–\d+/);
  }
});

test('only the coached metric says how far and which way; the other says where it sits against its guide', () => {
  const ahead = { power: [{ s0: 0, s1: 60, lo: 212, hi: 240 }], hr: [{ s0: 0, s1: 60, lo: 162, hi: 181 }] };
  const live = { watts: 228, hr: 150, rpm: 95 };
  const power = traceSvg({ live, history: [], now: 0, ftp: 200, maxHr: 190, ahead, lead: 'power' }).svg;
  assert.equal((power.match(/data-coached="true"/g) ?? []).length, 1);
  assert.match(power, /data-m="power" data-dir="ok" data-coached="true"/);
  assert.match(power, /on target/);
  assert.match(power, /data-m="hr" data-dir="up" data-coached="false"/);
  assert.match(power, /below guide/);
  const hr = traceSvg({ live, history: [], now: 0, ftp: 200, maxHr: 190, ahead, lead: 'hr' }).svg;
  assert.match(hr, /data-m="hr" data-dir="up" data-coached="true"/);
  assert.match(hr, /\u25B2 12 bpm more/); // 162 - 150
  const history = [{ t: -1000, watts: 228, hr: 150, rpm: 95, band: { hr: [162, 181] } }, { t: 0, watts: 228, hr: 150, rpm: 95, band: { hr: [162, 181] } }];
  const withLine = traceSvg({ live, history, now: 0, ftp: 200, maxHr: 190, ahead, lead: 'hr' }).svg;
  assert.match(withLine, /class="tr-nudge" data-dir="up"/); // and an arrow in the lane, from your line toward the corridor
});

test('no readings yet: dashes, no lines, no arrows', () => {
  const { svg, spec } = traceSvg({ live: {}, history: [], now: 0, ftp: 200, maxHr: 190, ahead: {} });
  assert.equal(spec.values.every((v) => v.text === '--'), true);
  assert.equal(spec.graphics.length, 0);
  assert.doesNotMatch(svg, /tr-state/);
});

test('the trace speaks zones: stripes behind each lane and the zone you are in', async () => {
  const { traceSvg } = await import('../src/trace.js');
  const { svg } = traceSvg({ live: { watts: 230, hr: 175, rpm: 90 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: { power: [{ s0: 0, s1: 30, lo: 212, hi: 240 }] }, lead: 'power' });
  assert.match(svg, /class="zscale" data-m="power"/);
  assert.match(svg, /class="zs" data-m="power" data-z="5" data-lit="true"/);
  assert.match(svg, /class="zscale" data-m="hr"/);
  assert.match(svg, /class="tr-zone" data-m="power" data-z="5"[^>]*>Z5 VO2 max</);
  assert.match(svg, /<path class="tr-band"/); // targets as a corridor, not blocks
});

test('each zone says what it means in plain words: engine for heart rate, how long for power', async () => {
  const { traceSvg } = await import('../src/trace.js');
  const { svg } = traceSvg({ live: { watts: 230, hr: 175, rpm: 90 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: {}, lead: 'power' });
  assert.match(svg, /class="tr-mean" data-m="power"[^>]*>3–8 min efforts</);
  assert.match(svg, /class="tr-mean" data-m="hr"[^>]*>very hard, near your max</);
  const { plannedLoad } = await import('../src/zone-style.js');
  const { PLANS, TARGETS } = await import('../src/plan.js');
  assert.ok(plannedLoad(PLANS.threshold.steps, TARGETS) > plannedLoad(PLANS.tempo.steps, TARGETS));
});

test('heart rate creeping up at the same power takes over the heart-rate line, saying what is happening', async () => {
  const { traceSvg } = await import('../src/trace.js');
  const { svg } = traceSvg({ live: { watts: 180, hr: 160, rpm: 90 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: {}, lead: 'power', drift: 6.4 });
  assert.match(svg, /data-drift="true"[^>]*>same power, \+6% vs 1st half: drink</);
  const { spokenFor } = await import('../src/spotlight.js');
  assert.match(spokenFor({ key: 'drift' }, {}, { driftPct: 6.4 }), /Heart rate up 6 percent at the same power as the first half/);
});

test('Lab ghost: the last interval runs behind yours, aligned to the step start', async () => {
  const { traceSvg } = await import('../src/trace.js');
  const pts = Array.from({ length: 60 }, (_, i) => [i * 1000, 225, 170]);
  const { svg } = traceSvg({ live: { watts: 230, hr: 175, rpm: 90 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: {}, lead: 'power', ghost: { pts, at: 20000 } });
  assert.match(svg, /class="tr-ghost"/);
  assert.match(svg, /last interval/);
  const none = traceSvg({ live: { watts: 230, hr: 175, rpm: 90 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: {}, lead: 'power' }).svg;
  assert.doesNotMatch(none, /tr-ghost/);
});

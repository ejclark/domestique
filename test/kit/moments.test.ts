/**
 * One moment, every ride view (ADR 0148): made-up readings (good, missing, far off, a hair from an edge, nought) and clocks (between two seconds, over an hour) go into each view's own drawing, and what
 * each of them says is compared. How a view looks is its own; two that disagree on the number, the time left, the zone or what to do are a fault.
 * The same in the real page, with sensors that fall silent and a phone that sleeps: tools/e2e/readings.mts.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { zoneBarsSvg } from '../../src/zone-bars.ts';
import { traceSvg } from '../../src/trace.ts';
import { stepSvg, powerClusterSvg, hrClusterSvg } from '../../src/cluster-draw.ts';
import { dialClusterSvg } from '../../src/dial-draw.ts';
import { stackModel } from '../../src/step-stack.ts';
import { overviewStepsSvg } from '../../src/overview-steps.ts';
import { glanceModel } from '../../src/glance.ts';
import { loopSvg } from '../../src/glance-draw.ts';
import { Plan, PLANS, bandOf } from '../../src/plan.ts';
import { feedGroups } from '../../src/data-feed.ts';
import { feed, numbersOf, stepFacts, stripsNow } from '../../src/cluster-views.ts';
import { coreStrip } from '../../src/clusters.ts';
import { powerModel, powerSvg } from '../../src/power-view.ts';
import { StepLog, storyHtml, storyRows } from '../../src/story.ts';
import { Reserve } from '../../src/zones.ts';
import type { Live } from '../../src/kit/read/reading.ts';

const ftp = 212, maxHr = 186, anchors = { power: ftp, hr: maxHr };
/** The words of a drawing, one for each text in it. */
const words = (svg) => svg.replace(/<title>[^<]*<\/title>/g, '').replace(/<(?!\/?tspan)[^>]*>/g, '|').replace(/<[^>]*>/g, ' ').replace(/&lt;/g, '<').split('|').map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean);

let ridden = 0;
/** What each view says at this moment. goneMs: into the step; stepMs: a step of another length. */
function views({ live: l, mode = 'power', idx = 1, goneMs = 30000, stepMs }: { live: Live, mode?: 'hr'|'power', idx?: number, goneMs?: number, stepMs?: number }) {
  const live = { watts: null, hr: null, rpm: null, mph: null, ...l }, plan = new Plan(PLANS.vo2.steps);
  Object.assign(plan, { idx, inStep: goneMs }); if (stepMs) plan.steps[idx].ms = stepMs;
  const a = anchors[mode], step = plan.current(), band = bandOf(step, mode, a), snap = { elapsedMs: (ridden += 20) * 1000 };
  const o = { live, snap, plan, mode, anchors, band, ease: null, held: false, lost: [], fallback: null };
  for (let n = 9; n >= 0; n -= 1) feed(live, snap.elapsedMs - n * 1000, anchors); // steady for ten seconds: the gauges' own easing has arrived
  const r = feed(live, snap.elapsedMs, anchors), n = numbersOf(r, { band, mode, step }), facts = stepFacts(plan, mode, a, { band }), [lead, other] = mode === 'hr' ? [n.hr, n.power] : [n.power, n.hr];
  const w = {
    loop: words(loopSvg({ ...glanceModel({ ...o, asked: band, strips: stripsNow(o) }), words: true })), 'step row': words(stepSvg(facts)), dial: words(dialClusterSvg(lead, { facts, other: { text: '', rpm: '' }, h: 560 })),
    overview: words(overviewStepsSvg({ steps: stackModel({ plan, mode, anchor: a, band }), lead, other, cells: coreStrip(r), h: 560 })), power: words(powerClusterSvg(n.power, true, { act: n.hr.ask })), heart: words(hrClusterSvg(n.hr, true, { act: n.power.ask })),
    bars: words(zoneBarsSvg({ live, ftp, maxHr, band: { [mode]: band }, lead: mode, leftMs: plan.left(), stepKind: step.kind }).svg), data: feedGroups({ live, snap, ftp, maxHr, mode, step: facts }).flatMap((g) => g.rows.map((row) => row.join(': '))),
    lanes: words(traceSvg({ live, history: [], now: 0, ftp, maxHr, ahead: { [mode]: [{ s0: 0, s1: 60, lo: band[0], hi: band[1] }] }, lead: mode, stepKind: step.kind }).svg), trial: words(powerSvg(powerModel({ watts: live.watts, ftp, reserve: new Reserve(ftp), zonesMs: [0, 0, 0, 0, 0, 0, 0] }))),
  };
  return Object.assign(w, { all: Object.entries(w), workout: words(storyHtml(storyRows(plan, new StepLog(), ftp, maxHr, live), ftp, maxHr, mode)).filter((s) => / left$/.test(s)) }); // the list of steps: its clock alone
}
const CLOCK = /\b(?:\d+:)?\d{1,2}:\d\d\b/g;
/** Every clock that counts this step down, by view. */
const clocks = (v) => Object.fromEntries(['loop', 'step row', 'dial', 'overview', 'bars', 'data', 'workout'].map((k) => [k, v[k].find((s) => CLOCK.test(s) && !(CLOCK.lastIndex = 0))?.match(CLOCK)[0]]));
const PUSH = /push \+|more$|go harder|^push above|pick it up/i, EASE = /ease -|less$|ease off|^ease under/i, HOLD = /on target|hold it|resting right/i;
/** Which way each view that coaches sends him. */
const asks = (v) => Object.fromEntries(['loop', 'dial', 'overview', 'power', 'heart', 'bars', 'lanes'].map((k) => [k, [...new Set(v[k].map((s) => (HOLD.test(s) ? 'hold' : PUSH.test(s) ? 'push' : EASE.test(s) ? 'ease' : null)).filter(Boolean))].join()]).filter(([, s]) => s));
const same = (o, want, what) => assert.deepEqual(Object.entries(o).filter(([, x]) => x !== want), [], `${what}: these say something other than ${want}`);

test('the time left is one time, between two seconds and over an hour', () => {
  for (const [goneMs, stepMs, want] of [[30000, 0, '2:30'], [30400, 0, '2:30'], [30600, 0, '2:29'], [179700, 0, '0:00'], [30000, 5400000, '1:29:30'], [30000, 3600000, '59:30']] as const) same(clocks(views({ live: { watts: 240, hr: 150 }, goneMs, stepMs })), want, `${goneMs} ms into ${stepMs || 180000}`);
});

test('the number, its zone and the way to go are one, at the target\'s edges and far off', () => {
  for (const [watts, n, way] of [[240, 240, 'hold'], [224.6, 225, 'hold'], [224.4, 224, 'push'], [254.4, 254, 'hold'], [254.6, 255, 'ease'], [90, 90, 'push'], [420, 420, 'ease']] as const) {
    const v = views({ live: { watts, hr: 150, rpm: 88 } });
    for (const [k, s] of v.all) if (k !== 'heart' && k !== 'step row') assert.ok(s.some((x) => new RegExp(`\\b${n}\\b`).test(x)), `${k} at ${watts} W doesn't show ${n}: ${s.join(' | ')}`);
    same(asks(v), way, `${watts} W`);
    for (const [k, s] of v.all) assert.ok(!s.some((x) => /\b0 (W|bpm) (more|less)|[+-]0\b/.test(x)), `${k} at ${watts} W asks for nothing: ${s.join(' | ')}`);
  }
  for (const hr of [165, 157, 178]) same(asks(views({ live: { watts: 200, hr }, mode: 'hr' })), hr === 165 ? 'hold' : hr < 165 ? 'push' : 'ease', `${hr} bpm`);
  same(asks(views({ live: { watts: 60, hr: 150 }, idx: 2 })), 'hold', 'an easy rest');
  same(asks(views({ live: { watts: 60, hr: 80 }, mode: 'hr', idx: 2 })), 'hold', 'a slow heart in a rest');
  const last = PLANS.vo2.steps.length - 1;
  for (const [mode, live] of [['power', { watts: 40, hr: 110 }], ['hr', { watts: 90, hr: 84 }]] as const) same(asks(views({ live, mode, idx: last })), 'hold', `a cool-down ridden easier than asked, by ${mode}`);
  same(asks(views({ live: { watts: 180, hr: 120 }, idx: last })), 'ease', 'a cool-down ridden too hard');
});

test('no reading is a dash in every view: never 0, and nothing is judged, asked or called easy', () => {
  for (const mode of ['power', 'hr'] as const) {
    const v = views({ live: {}, mode });
    assert.deepEqual(asks(v), {}, mode);
    for (const [k, s] of v.all) {
      if (k !== 'step row') assert.ok(s.some((x) => x.includes('--')), `${k} (${mode}) says nothing of it: ${s.join(' | ')}`);
      if (k !== 'lanes') assert.ok(!s.some((x) => /^0( ?(W|bpm|rpm))?$|NaN|undefined|null|^easy$|resting|^Easy/i.test(x)), `${k} (${mode}): ${s.join(' | ')}`); // a lane's scale starts at 0
    }
  }
});

test('still legs are nought watts, a reading: no view calls it missing, and none sends him anywhere for it', () => {
  const v = views({ live: { watts: 0, hr: 120, rpm: 0 } });
  for (const k of ['loop', 'dial', 'overview', 'power']) assert.equal(asks(v)[k], undefined, k);
  for (const k of ['loop', 'dial', 'overview', 'power', 'bars', 'data', 'lanes']) assert.ok(v[k].some((x) => /(^|: )0( W)?$/.test(x)), `${k}: ${v[k].join(' | ')}`);
  for (const [k, s] of v.all) assert.ok(!s.some((x) => /no (power )?(reading|signal)/i.test(x)), `${k}: ${s.join(' | ')}`);
});

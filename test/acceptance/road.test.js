/**
 * The road on Overview (Eric, Dec 22: this interval and the next are "large blocks of text ... geographically separated";
 * make them one piece, tied to "the metrics that the interval is tracking or the range").
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Plan, PLANS } from '../../src/plan.js';
import { roadModel, roadSvg, roadSaid, repTicks, SOON_MS } from '../../src/road.js';
import { overviewRoadSvg } from '../../src/overview-road.js';
import { overviewSvg } from '../../src/cluster-draw.js';
import { Ride, powerCluster, hrCluster, coreStrip } from '../../src/clusters.js';

/** The road `sec` seconds into a plan, at a value. */
function at(planId, sec, value, o = {}) {
  const plan = new Plan(PLANS[planId].steps);
  for (let i = 0; i < sec; i++) plan.tick(1000, true);
  return roadModel({ plan, mode: 'power', anchor: 200, value, ...o });
}
const box = { h: 200, zone: 4 };
const num = (svg, cls, attr) => Number(svg.match(new RegExp(`class="${cls}"[^>]* ${attr}="([\\d.-]+)"`))?.[1]);
const edgesOf = (svg) => [...svg.matchAll(/class="rw-edge"[^>]*y="([\d.]+)"/g)].map((m) => Number(m[1]));

test('Q: Am I inside what this interval asks, over it or under it?', () => {
  const y = (w) => num(roadSvg(at('vo2', 1000, w), box), 'rw-you', 'cy');
  const [hi, lo] = edgesOf(roadSvg(at('vo2', 1000, 226), box));
  assert.ok(y(226) > hi && y(226) < lo, 'inside the block on target');
  assert.ok(y(255) < y(226) && y(190) > y(226), 'higher is more');
  assert.deepEqual([255, 226, 190, null].map((w) => at('vo2', 1000, w).state), ['over', 'on', 'under', 'none']);
  assert.match(roadSvg(at('vo2', 1000, 120), { ...box, far: true }), /class="rw-gap" data-state="under" data-far="true"/);
});

test('Q: How far through am I, and where do I have to go next?', () => {
  const x = (sec) => num(roadSvg(at('vo2', sec, 226), box), 'rw-you', 'cx');
  assert.ok(x(970) < x(1040) && x(1040) < x(1130), 'the marker walks to the end of the block');
  const svg = roadSvg(at('vo2', 1000, 226), box);
  assert.match(svg, />3:00<tspan[^>]*>rest</);
  assert.match(svg, />under 110</);
  assert.match(roadSvg(at('vo2', 1236, 95), box), />212\u2013240</, 'and in the rest, the next interval');
});

test('Q: Which interval is this, without reading a sentence?', () => {
  const ticks = (sec) => [...repTicks(at('vo2', sec, 200), 392, 4).matchAll(/data-s="(\w+)"/g)].map((m) => m[1]).join(' ');
  assert.equal(ticks(100), 'left left left left left', 'the warm-up is none of them');
  assert.equal(ticks(1000), 'done now left left left');
  assert.equal(ticks(1236), 'done done left left left', 'a rest lights none');
  assert.equal(repTicks(at('endurance', 900, 130), 392, 4), '', 'one long block needs no count');
});

test('Q: The change is seconds away: do I see it?', () => {
  assert.equal(at('vo2', 960 + 180 - SOON_MS / 1000 - 1, 226).soon, false);
  assert.equal(at('vo2', 960 + 180 - 5, 226).soon, true);
});

test('awkward steps still draw: a sprint beside an easy spin, long beside short, the last step, no step', () => {
  for (const id of Object.keys(PLANS).filter((k) => PLANS[k].steps.length)) {
    const plan = new Plan(PLANS[id].steps);
    for (let i = 0; !plan.done && i < 20000; i += 7) {
      for (const [mode, anchor, value] of [['power', 200, 150], ['hr', 190, 150]]) {
        const m = roadModel({ plan, mode, anchor, value });
        assert.ok(m.share >= 0.36 && m.share <= 0.8, `${id}: both blocks keep room for their words`);
        const svg = roadSvg(m, box);
        assert.doesNotMatch(svg, /NaN|undefined|Infinity/, id);
        for (const [, y] of svg.matchAll(/ y="([\d.-]+)"/g)) assert.ok(+y > -30 && +y < 235, `${id} ${mode}: ${y} is off the road`);
      }
      plan.tick(7000, true);
    }
  }
  const last = at('vo2', 2500, 104);
  assert.equal(last.next, null);
  assert.match(roadSvg(last, box), />finish</);
  assert.equal(roadModel({ plan: null, mode: 'power', anchor: 200, value: 150 }), null, 'a free ride has no road');
  assert.doesNotMatch(roadSvg(at('vo2', 1000, null), box), /rw-you|rw-gap/, 'no reading, no marker');
});

test('a heart-rate ride draws the same road in beats, and a -2 tap moves the block', () => {
  const hr = at('vo2', 1000, 170, { mode: 'hr', anchor: 190 });
  assert.equal(hr.unit, 'bpm');
  assert.ok(hr.now.hi < 190 && hr.now.lo > 150);
  assert.match(roadSaid(hr), /interval 2 of 5, 2:20 left, \d+\u2013\d+ bpm, then rest 3 min, under \d+ bpm/);
  assert.equal(at('vo2', 1000, 226, { band: [210, 238] }).now.lo, 210);
});

/** Overview's own pieces, for one ride. */
function overview(o = {}) {
  const r = new Ride({ ftp: 200, maxHr: 190 });
  for (let i = 0; i < 60; i++) r.add({ watts: 226, hr: 165, rpm: 92, mph: 21 });
  const [lead, other] = [powerCluster(r, -1, { lo: 212, hi: 240 }), hrCluster(r)];
  const cells = coreStrip(r);
  return { svg: overviewRoadSvg({ road: at('vo2', 1000, 226), lead, other, cells: o.cells ?? cells, h: 600, held: o.held }), cells, lead, other };
}

test('Overview says each number once: the coached one large on top, the others at the foot', () => {
  const { svg } = overview();
  for (const label of ['power', 'heart', 'cadence', 'speed']) assert.equal(svg.split(`>${label}<`).length - 1, 1, label);
  assert.match(svg, /class="ov-v"[^>]*font-size:82px">226</, 'the live watts stay a big figure; the marker only adds to it');
  assert.equal(svg.split('>226<').length - 1, 1);
  assert.match(svg, />2:20</);
  assert.doesNotMatch(svg, /NEXT|left after this/);
});

test('paused, it says so where the time left stands, and gives no orders', () => {
  const { svg } = overview({ held: true });
  assert.match(svg, />paused</);
  assert.doesNotMatch(svg, />On target</);
});

test('cadence and speed can drop out and the rest closes up', () => {
  const { cells } = overview();
  const one = overview({ cells: cells.filter((c) => c.key !== 'mph') }).svg;
  assert.doesNotMatch(one, />speed</);
  assert.match(one, />cadence</);
  const none = overview({ cells: cells.filter((c) => c.key === 'power' || c.key === 'hr') }).svg;
  assert.doesNotMatch(none, />cadence<|>speed</);
  assert.match(none, />heart</);
});

test('a free ride keeps the four numbers and draws no step', () => {
  const { cells, lead, other } = overview();
  const svg = overviewSvg({ power: lead, hr: other, cells, h: 500 });
  assert.doesNotMatch(svg, /rw-|st-t/);
  for (const label of ['power', 'heart', 'cadence', 'speed']) assert.ok(svg.includes(`>${label}<`));
});

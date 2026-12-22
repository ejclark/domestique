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
import { SpeedMoment } from '../../src/speed-moment.js';
import { Ride, powerCluster, hrCluster, coreStrip } from '../../src/clusters.js';

/** The road `sec` seconds into a plan, at a value. */
function at(planId, sec, value, o = {}) {
  const plan = new Plan(PLANS[planId].steps);
  for (let i = 0; i < sec; i++) plan.tick(1000, true);
  return roadModel({ plan, mode: 'power', anchor: 200, value, ...o });
}
const box = { h: 200, zone: 4 };
const num = (svg, cls, attr) => Number(svg.match(new RegExp(`class="${cls}"[^>]* ${attr}="([\\d.-]+)"`))?.[1]);
const edgesOf = (svg) => [...svg.matchAll(/class="rw-edge"[^>]*y="([\d.]+)">\d/g)].map((m) => Number(m[1]));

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
  for (const t of ['next: rest', '3:00', 'under 110 W']) assert.ok(svg.includes(`>${t}<`), t);
  assert.match(roadSvg(at('vo2', 1236, 95), box), />212\u2013240 W</, 'and in the rest, the next interval');
});

test('Q: 110 on a rest: is that a goal or a limit?', () => {
  assert.match(roadSvg(at('vo2', 1236, 95), box), /class="rw-edge"[^>]*>under 110</);
});

test('well off target early in a step, the line back to the block never runs through its number', () => {
  const svg = roadSvg(at('vo2', 965, 112), box);
  const line = num(svg, 'rw-gap', 'x1');
  assert.ok(num(svg, 'rw-edge', 'x') - 40 > line, 'the edges stand at the far end');
  assert.match(roadSvg(at('vo2', 1000, 226), box), /class="rw-edge" x="[\d.]+" text-anchor="start"/);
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
function overview({ keep = () => true, reading = {}, ...o } = {}) {
  const r = new Ride({ ftp: 200, maxHr: 190 });
  for (let i = 0; i < 60; i++) r.add({ watts: 226, hr: 165, rpm: 92, mph: 21, ...reading });
  const [lead, other] = [powerCluster(r, -1, { lo: 212, hi: 240 }), hrCluster(r)];
  const cells = coreStrip(r).filter((c) => c.key !== 'mph' && keep(c));
  return { svg: overviewRoadSvg({ road: at('vo2', 1000, 226), lead, other, cells, h: 600, ...o }), cells, lead, other };
}
const xOf = (svg, text) => Number(svg.match(new RegExp(`<text[^>]* x="([\\d.]+)"[^>]*>${text}<`))[1]);

test('Q: What are my watts, and am I in the right gear? The watts stay a big figure, with the cadence right beside them', () => {
  const { svg } = overview();
  assert.match(svg, /class="ov-v"[^>]*font-size:78px">226</, 'the marker on the road adds to the number, never replaces it');
  assert.equal(svg.split('>226<').length - 1, 1, 'said once');
  assert.match(svg, />92<\/text><text[^>]*>rpm</);
  assert.ok(xOf(svg, '226') < xOf(svg, '92') && xOf(svg, '92') < xOf(svg, '2:20'), 'a pair, then the time');
  assert.doesNotMatch(svg, /NEXT|left after this|mph/);
  // a climb at low cadence, an easy spin at high cadence
  for (const rpm of [58, 104]) assert.ok(overview({ reading: { rpm } }).svg.includes(`>${rpm}<`));
});

test('Q: No cadence sensor? Then there is no empty box for it', () => {
  const { svg } = overview({ keep: (c) => c.key !== 'rpm' });
  assert.doesNotMatch(svg, />rpm<|no sensor|>--</);
  assert.match(svg, />heart</);
});

test('paused, it says so where the time left stands, and gives no orders', () => {
  const { svg } = overview({ held: true });
  assert.match(svg, />paused</);
  assert.doesNotMatch(svg, />On target</);
});

test('a free ride keeps the pair and the heart, and draws no step', () => {
  const { cells, lead, other } = overview();
  const svg = overviewSvg({ power: lead, hr: other, cells, h: 500 });
  assert.doesNotMatch(svg, /rw-|st-t/);
  for (const label of ['power', 'cadence', 'heart']) assert.ok(svg.includes(`>${label}<`), label);
});

/** Seconds of one speed. */
const go = (m, sec, mph, o = {}) => { let r = null; for (let i = 0; i < sec; i++) r = m.add({ mph, wheel: true, at: (m.t = (m.t ?? 0) + 1000), ...o }); return r; };
const phone = (best) => { const kept = best ? { 'ride-coach:best-mph': String(best) } : {}; return { kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };

test('Q: Am I flying? Speed shows when it nears my best, says when it beats it, and goes away again', () => {
  const m = new SpeedMoment(phone(30.2));
  assert.equal(go(m, 60, 22), null, 'an ordinary speed is not news');
  assert.deepEqual(go(m, 6, 29.4), { mph: 29.4, best: 30.2, state: 'near' });
  assert.equal(go(m, 6, 31).state, 'best');
  assert.equal(go(m, 3, 25).state, 'best', 'still there for a glance a moment later');
  assert.equal(go(m, 8, 22), null);
  assert.match(overview({ fast: { mph: 29.4, best: 30.2, state: 'near' } }).svg, />29\.4 mph \u00b7 best 30\.2</);
});

test('a best is real: held five seconds, measured by a wheel, kept only from a real ride', () => {
  const s = phone(30);
  const m = new SpeedMoment(s);
  go(m, 4, 45);
  assert.equal(go(m, 1, 20), null, 'one bad reading is no record');
  assert.equal(go(m, 20, 40, { wheel: false }), null, 'worked out from the watts, it does not count');
  go(m, 6, 31.5);
  m.keep();
  assert.equal(s.kept['ride-coach:best-mph'], '31.5');
  const first = new SpeedMoment(phone());
  assert.equal(go(first, 60, 30), null, 'the first ride sets the mark');
  const demo = new SpeedMoment(null);
  go(demo, 60, 30);
  demo.keep();
});

/**
 * Overview's steps and strips. Eric, Dec 22, on the picture of the road: "I thought there's 7 power zones"; the zones
 * "horizontal ... a very small amount of height"; the steps "a stacking model ... starting with the next segment, but you
 * could also scale that out".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Plan, PLANS } from '../../src/plan.ts';
import { standIn, stackModel, stackSvg, stackSaid, stackFit, repTicks, SOON_MS, STACK_MIN } from '../../src/step-stack.ts';
import { overviewStepsSvg, STEPS_MIN } from '../../src/overview-steps.ts';
import { overviewSvg } from '../../src/cluster-draw.ts';
import { fallbackTarget } from '../../src/spotlight.ts';
import { SpeedMoment } from '../../src/speed-moment.ts';
import { Ride, powerCluster, hrCluster, coreStrip } from '../../src/clusters.ts';

/** The stack `sec` seconds into a plan. */
function at(planId, sec, o = {}) {
  const plan = new Plan(PLANS[planId].steps);
  for (let i = 0; i < sec; i++) plan.tick(1000, true);
  return stackModel({ plan, mode: 'power', anchor: 200, ...o });
}
const rowsOf = (svg) => [...svg.matchAll(/<g class="ss-row"[^>]*>.*?<\/g>/g)].map((g) => [...g[0].matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((t) => t[1].replace(/<[^>]+>/g, '')).join(' | '));
const sizeOf = (svg, cls) => Number(svg.match(new RegExp(`class="${cls}"[^>]*font-size:([\\d.]+)px`))[1]);

test('Q: How long is left in this one? It is the first thing on the step, and big', () => {
  const svg = stackSvg(at('vo2', 1000), { h: 340 });
  assert.match(svg, /class="ss-t"[^>]*>2:20<tspan[^>]*>left</);
  assert.ok(sizeOf(svg, 'ss-t') >= 72, 'at arm\'s length');
  assert.ok(sizeOf(stackSvg(at('endurance', 900), { h: 340 }), 'ss-t') >= 72, 'a longer time too');
  const fill = (sec) => Number(stackSvg(at('vo2', sec), { h: 340 }).match(/class="st-fill"[^>]*width:([\d.]+)px/)[1]);
  assert.ok(fill(970) < fill(1040) && fill(1040) < fill(1130), 'the fill reaches the end as it runs out');
});

test('Q: What comes next, how long, how hard, and after that?', () => {
  assert.deepEqual(rowsOf(stackSvg(at('vo2', 1000), { h: 340 })).slice(0, 3), ['Next: Rest | 3 min | under 110 W', 'Interval 3 | 3 min | 212\u2013240 W', 'Rest | 3 min | under 110 W']);
  assert.match(stackSvg(at('vo2', 1000), { h: 340 }), />then \d more steps, \d+ min</);
  assert.deepEqual(rowsOf(stackSvg(at('vo2', 2500), { h: 340 })), ['Next: Finish |  | '], 'the last step');
  assert.deepEqual(rowsOf(stackSvg(at('sweetspot', 60), { h: 350 })).at(-1), 'Finish |  | ', 'a short plan is all there');
});

test('Q: How many steps fit? Four on his phone, three while the coach has a question up, never fewer than one', () => {
  assert.equal(stackFit(350, 7).rows, 4);
  assert.equal(stackFit(280, 7).rows, 3);
  assert.ok(stackFit(STACK_MIN + 26, 7).rows >= 1);
  for (let h = STACK_MIN + 26; h < 620; h += 3) for (const later of [0, 1, 4, 9, 30]) {
    const f = stackFit(h, later);
    assert.ok(f.nowH + f.rows * (f.rowH + 5) + (f.all ? 0 : 26) <= h + 5, `${h} px, ${later} to come: it runs over`);
  }
});

test('Q: I paused: is everything I was reading still where it was?', () => {
  for (let riding = STACK_MIN + 26; riding < 620; riding += 3) for (const sign of [64, 80]) for (const later of [0, 1, 4, 9, 30]) {
    const h = riding - sign; if (h < STACK_MIN - 21) continue;
    const [was, now] = [stackFit(riding, later), stackFit(h, later, riding)]; const say = `${riding} px less ${sign}, ${later} to come`;
    if (h >= was.nowH + 26) assert.equal(now.nowH, was.nowH, `${say}: the step you are in changed size`);
    if (now.rows) assert.equal(now.rowH, was.rowH, `${say}: a row changed size`);
    assert.ok(now.rows <= was.rows && now.nowH + now.rows * (now.rowH + 5) + (now.all ? 0 : 26) <= h + 1, `${say}: it runs over`);
  }
  const [riding, paused] = [stackSvg(at('vo2', 1000), { h: 319 }), stackSvg(at('vo2', 1000), { h: 239, riding: 319 })];
  assert.equal(sizeOf(paused, 'ss-t'), sizeOf(riding, 'ss-t'), 'the time left is as big as it was');
  assert.deepEqual(rowsOf(paused), rowsOf(riding).slice(0, 1), 'the next step stays');
  assert.match(paused, />then \d more steps, \d+ min</, 'and what the sign covers is counted');
  assert.match(stackSvg(at('vo2', 2500), { h: 200, riding: 280 }), />then the finish</, 'on the last step too');
});

test('Q: Which interval is this, without reading a sentence?', () => {
  const ticks = (sec) => [...repTicks(at('vo2', sec), 392, 4).matchAll(/data-s="(\w+)"/g)].map((m) => m[1]).join(' ');
  assert.equal(ticks(100), 'left left left left left', 'the warm-up is none of them');
  assert.equal(ticks(1000), 'done now left left left');
  assert.equal(ticks(1236), 'done done left left left', 'a rest lights none');
  assert.equal(repTicks(at('endurance', 900), 392, 4), '', 'one long block needs no count');
});

test('Q: The change is seconds away: do I see it?', () => {
  assert.equal(at('vo2', 960 + 180 - SOON_MS / 1000 - 1).soon, false);
  assert.match(stackSvg(at('vo2', 960 + 180 - 5), { h: 340 }), /class="ss-row" data-kind="rest" data-soon="true"/);
});

test('every plan draws at every moment, in watts and beats; a free ride has no steps', () => {
  for (const id of Object.keys(PLANS).filter((k) => PLANS[k].steps.length)) {
    const plan = new Plan(PLANS[id].steps);
    for (let i = 0; !plan.done && i < 20000; i += 7) {
      for (const [mode, anchor] of [['power', 200], ['hr', 190]] as const) assert.doesNotMatch(stackSvg(stackModel({ plan, mode, anchor }), { h: 300 }), /NaN|undefined|Infinity|null/, id);
      plan.tick(7000, true);
    }
  }
  assert.equal(stackModel({ plan: null, mode: 'power', anchor: 200 }), null);
});

test('a heart-rate ride says it in beats, and a -2 tap moves the target', () => {
  assert.match(stackSaid(at('vo2', 1000, { mode: 'hr', anchor: 190 })), /interval 2 of 5, 2:20 left, \d+\u2013\d+ bpm, then rest 3 min, under \d+ bpm/);
  assert.match(stackSvg(at('vo2', 1000, { band: [210, 238] }), { h: 340 }), /class="ss-aim"[^>]*>210\u2013238 W</);
});

/** Overview's own pieces, for one ride. */
function overview({ keep = () => true, reading = {}, band = { lo: 212, hi: 240 }, ...o }: { keep?: (c: ReturnType<typeof coreStrip>[number]) => boolean; reading?: object; band?: { lo: number; hi: number } } & Partial<Parameters<typeof overviewStepsSvg>[0]> = {}) {
  const r = new Ride({ ftp: 200, maxHr: 190 });
  for (let i = 0; i < 60; i++) r.add({ watts: 226, hr: 165, rpm: 92, mph: 21, ...reading });
  const [lead, other] = [powerCluster(r, -1, band), hrCluster(r)];
  const cells = coreStrip(r).filter((c) => c.key !== 'mph' && keep(c));
  return { svg: overviewStepsSvg({ steps: at('vo2', 1000), lead, other, cells, h: 632, ...o }), cells, lead, other };
}
const xOf = (svg, text) => Number(svg.match(new RegExp(`<text[^>]* x="([\\d.]+)"[^>]*>${text}<`))[1]);

test('Q: Where am I in my zones, all seven of them, and where should I be?', () => {
  const { svg } = overview();
  const strips = svg.split('class="ov-zs"').length - 1;
  assert.equal(strips, 7 + 5, 'every power zone and every heart rate zone');
  for (const z of ['Z1', 'Z6', 'Z7']) assert.ok(svg.includes(`>${z}<`), z);
  const [x1, x2] = ['x1', 'x2'].map((a) => Number(svg.match(new RegExp(`ov-tab" .*?${a}="([\\d.]+)"`))[1]));
  const you = (w) => Number(overview({ reading: { watts: w } }).svg.match(/class="ov-zm" x="([\d.]+)"/)[1]);
  assert.ok(you(226) > x1 && you(226) < x2, 'on target, he is under the lit stretch');
  assert.ok(you(150) < x1 && you(270) > x2, 'and beside it when he is not');
});

test('Q: "Recovery" beside my heart while I am told to push: which is it? On a workout only the asked number gives words', () => {
  assert.doesNotMatch(overview({ reading: { hr: 100, watts: 112 } }).svg, />Recovery</);
});

test('power and heart rate are the same drawing', () => {
  const { svg } = overview();
  const heights = [...svg.matchAll(/class="ov-zs"[^>]* height="([\d.]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(heights).size, 1);
});

test('Q: What are my watts, and am I in the right gear? The watts stay a big figure, with the cadence right beside them', () => {
  const { svg } = overview();
  assert.match(svg, /class="ov-v"[^>]*font-size:8\dpx">226</);
  assert.equal(svg.split('>226<').length - 1, 1, 'said once');
  assert.match(svg, />92<\/text><text[^>]*>rpm</);
  assert.ok(xOf(svg, '226') < xOf(svg, '92'), 'a pair');
  assert.doesNotMatch(svg, /mph/);
  // a climb at low cadence, an easy spin at high cadence
  for (const rpm of [58, 104]) assert.ok(overview({ reading: { rpm } }).svg.includes(`>${rpm}<`));
});

test('Q: No cadence sensor? Then there is no empty box for it', () => {
  const { svg } = overview({ keep: (c) => c.key !== 'rpm' });
  assert.doesNotMatch(svg, />rpm<|no sensor|>--</);
  assert.match(svg, />heart</);
});

test('Q: Am I well off target? Then the act is said in amber, and paused it gives no orders', () => {
  assert.match(overview({ reading: { watts: 112 } }).svg, /class="ov-w cl-st" data-ask="under" data-far="true"[^>]*>Push \+100 W</);
  const { svg } = overview({ held: true });
  assert.match(svg, /class="ss-left"[^>]*>left</, 'the sign on the bar says paused, once (paused.js)');
  assert.doesNotMatch(svg, />On target<|>paused</);
});

test('a free ride keeps the pair and the heart, and draws no step; a short screen keeps the step row', () => {
  const { cells, lead, other } = overview();
  const svg = overviewSvg({ power: lead, hr: other, cells, h: 500 });
  assert.doesNotMatch(svg, /class="ss|st-t/);
  for (const label of ['power', 'cadence', 'heart']) assert.ok(svg.includes(`>${label}<`), label);
  assert.ok(STEPS_MIN < 480, 'the shortest phone with an address bar still gets the steps');
});

/** Seconds of one speed. */
const go = (m, sec, mph, o = {}) => { let r = null; for (let i = 0; i < sec; i++) r = m.add({ mph, wheel: true, at: (m.t = (m.t ?? 0) + 1000), ...o }); return r; };
const phone = (best?) => { const kept = best ? { 'ride-coach:best-mph': String(best) } : {}; return { kept, getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; };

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
  const swiped = new SpeedMoment(phone(30));
  for (let i = 0; i < 9; i++) assert.equal(swiped.add({ mph: 40, wheel: true, at: 1000 }), null, 'nine swipes in one second are still one second');
  const first = new SpeedMoment(phone());
  assert.equal(go(first, 60, 30), null, 'the first ride sets the mark');
  const demo = new SpeedMoment(null);
  go(demo, 60, 30);
  demo.keep();
});

test('Q: The pedals went quiet in an interval. What do I ride by now? The step says it, never watts nobody can read (critics)', () => {
  assert.equal(standIn({ by: 'feel', detail: '6\u20137 of 10 (10 = all out)' }), 'Feel 6\u20137 of 10');
  assert.equal(standIn({ by: 'feel', detail: 'spin easy' }), 'Spin easy');
  assert.equal(standIn({ by: 'hr', detail: 'about 165 bpm' }), 'about 165 bpm');
  assert.equal(standIn(null), undefined);
  const plan = new Plan(PLANS.vo2.steps);
  plan.tick(610000, true);
  const m = stackModel({ plan, mode: 'power', anchor: 200, fallback: { by: 'feel', detail: '6\u20137 of 10 (10 = all out)' } });
  const svg = stackSvg(m, { h: 340 });
  assert.match(svg, /class="ss-aim"[^>]*>Feel 6\u20137 of 10</);
  assert.match(svg, /Interval 2[\s\S]*212\u2013240 W/, 'the next ones keep theirs: it may be back by then');
});

test('Q: My pedals are gone and my heart is near max: can I read what to do instead?', () => { // it was drawn into "1 of 3" (a rehearsed ride, Dec 31)
  const lost = (hr) => standIn(fallbackTarget({ mode: 'power', kind: 'power', step: new Plan(PLANS.threshold.steps).steps[1], ftp: 200, recentHr: hr, anchors: { hr: 185, power: 200, lthr: 170 } }));
  assert.equal(lost(174), 'Easy spin, 2\u20133 of 10');
  for (const id of ['threshold', 'vo2', 'sweetspot']) for (const hr of [150, 174]) {
    const m = at(id, 700, { fallback: { by: 'feel', detail: lost(hr).toLowerCase() } });
    const svg = stackSvg(m, { h: 340 });
    const [, end, aim] = /class="ss-aim" x="([\d.]+)"[^>]*>([^<]+)</.exec(svg);
    const count = /class="ss-word" x="([\d.]+)"[^>]*>([^<]+)</.exec(svg);
    if (count) assert.ok(Number(count[1]) + count[2].length * 7 < Number(end) - aim.length * 10, `${id}: "${count[2]}" runs into "${aim}"`);
    assert.ok(hr > 170 || count || /ss-tick/.test(svg), `${id}: which interval it is has gone, with room for it`);
  }
});

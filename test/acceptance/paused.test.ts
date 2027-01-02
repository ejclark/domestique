/**
 * A paused ride (Eric, Dec 23: "we should be able to clearly tell"). The rider's questions, standing at a light with the
 * phone at arm's length: "Is it paused? For how long? Is my time running? What do I press? What did I lose?"
 * What the page itself does with it, on every view, is tools/e2e/paused.mts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { barClock, pausedFor, pausedSince, resumeHint, PEDAL_HINT, TAP_HINT } from '../../src/paused.ts';
import { RideStats } from '../../src/metrics.ts';
import { RideLog } from '../../src/ride-log.ts';
import { feed, numbersOf, stripsNow } from '../../src/cluster-views.ts';
import { powerClusterSvg, hrClusterSvg, overviewSvg } from '../../src/cluster-draw.ts';
import { coreStrip, Ride } from '../../src/clusters.ts';
import { dialClusterSvg } from '../../src/dial-draw.ts';
import { loopSvg } from '../../src/glance-draw.ts';
import { glanceModel } from '../../src/glance.ts';
import { overviewStepsSvg } from '../../src/overview-steps.ts';
import { stackModel, stackSvg } from '../../src/step-stack.ts';
import { StepLog, storyRows, storyHtml } from '../../src/story.ts';
import { effortBandText } from '../../src/coach-ui.ts';
import { Coach } from '../../src/coach.ts';
import { Plan, PLANS } from '../../src/plan.ts';
import { CHECKS } from '../../src/ride-checks.ts';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const S = 1000;
const ORDERS = /on target|\bpush\b|\bease\b/i;

/** A ride of a second a sample; held: [from, to) seconds are paused. */
const ridden = (n, held = [Infinity, Infinity]) => Array.from({ length: n }, (_, i) => ({ t: i * S, watts: 200, hr: 150, rpm: 90, ...(i >= held[0] && i < held[1] ? { held: true } : {}) }));
const statsOf = (samples) => { const s = new RideStats(); samples.forEach((x) => s.add(x)); return s; };

test('Q: Is my ride time running while I stand here? No: it waits, and goes on from the same second', () => {
  assert.equal(barClock(statsOf(ridden(693)).snapshot()), '11:33');
  assert.equal(barClock(statsOf(ridden(693 + 42, [693, Infinity])).snapshot()), '11:33', 'after 42 seconds of pause');
  assert.equal(barClock(statsOf(ridden(693 + 43, [693, 693 + 42])).snapshot()), '11:34', 'one second after Resume');
  assert.equal(statsOf(ridden(735, [693, Infinity])).snapshot().elapsedMs, 735 * S, 'the ride itself still knows all the time that went by');
});

test('Q: I pedalled off without tapping Resume. Does my time have those seconds?', () => {
  const samples = ridden(700, [600, Infinity]);
  const s = statsOf(samples);
  for (const x of samples.filter((y) => y.t >= 690 * S)) { s.giveBack(x, S); delete x.held; }
  assert.equal(barClock(s.snapshot()), '10:10');
  assert.equal(barClock(statsOf(samples).snapshot()), '10:10', 'and the same when the page is loaded again and counts from the log');
});

test('Q: How long have I been standing here? Counted from the tap, through a new version of the app too', () => {
  const log = new RideLog(null);
  log.start(0, 'a');
  assert.equal(pausedSince(log.data.events), null);
  log.event(693 * S, 'pause');
  log.event(700 * S, 'coach-cue');
  assert.equal(pausedFor(log.data.events, 735 * S), '0:42');
  // the page loads again (app.ts startRide): the log ends that pause and begins it once more
  const since = pausedSince(log.data.events);
  log.resume(log.data, 740 * S);
  assert.equal(pausedSince(log.data.events), null);
  log.event(740 * S, 'pause', { since });
  assert.equal(pausedFor(log.data.events, 753 * S), '1:00');
  log.event(760 * S, 'resume');
  assert.equal(pausedSince(log.data.events), null);
  log.event(800 * S, 'pause');
  assert.equal(pausedFor(log.data.events, 801 * S), '0:01', 'the next pause starts from nothing');
  assert.match(read('src/app.ts'), /const since = was && pausedSince\(resumeData\.events\);[^\n]*\n\s*log\.resume\(/, 'asked before the log ends the pause');
});

test('Q: What do I press? Resume, and pedaling does it too, where that is true', () => {
  assert.equal(resumeHint({ practice: false, pedals: true }), PEDAL_HINT);
  assert.equal(resumeHint({ practice: true, pedals: true }), TAP_HINT, 'made-up legs end no pause');
  assert.equal(resumeHint({ practice: false, pedals: false }), TAP_HINT, 'a heart rate alone ends no pause');
});

const anchors = { power: 200, hr: 190 };
/** Everything a view is drawn from, the legs still turning at these watts. */
function at({ watts, hr = 165, mode = 'power', held = true, ease = null, rest = false }: { watts: number; hr?: number; mode?: 'hr' | 'power'; held?: boolean; ease?: string | null; rest?: boolean }) {
  const plan = new Plan(PLANS.vo2.steps);
  const sec = rest ? 800 : 690;
  for (let i = 0; i < sec; i++) plan.tick(S, true);
  const step = plan.current();
  const band = mode === 'hr' ? [160, 170] satisfies [number, number] : rest ? [0, 110] satisfies [number, number] : [212, 240] satisfies [number, number];
  const live = { watts, hr, rpm: 90 };
  const r = new Ride({ ftp: 200, maxHr: 190, smoothSec: 1 });
  for (let i = 0; i < 10; i++) r.add({ ...live, mph: null }, false);
  return { r, plan, step, live, o: { live, plan, mode, anchors, band: ease ? null : band, ease, held, lost: [], snap: { elapsedMs: sec * S } }, n: numbersOf(r, { band: ease ? null : band, ease, mode, step, held }) };
}
/** Each view's drawing. */
const views = (a) => {
  const { r, plan, n, o } = a;
  const cells = coreStrip(r);
  const [lead, other] = o.mode === 'hr' ? [n.hr, n.power] : [n.power, n.hr];
  return {
    overview: overviewStepsSvg({ steps: stackModel({ plan, mode: o.mode, anchor: 200, band: o.band }), lead, other, cells, h: 600, held: o.held }),
    'overview, no plan': overviewSvg({ power: n.power, hr: n.hr, cells, lead: o.mode }),
    power: powerClusterSvg(n.power, true, { act: n.hr.ask }) + hrClusterSvg(n.hr, false),
    'heart rate': hrClusterSvg(n.hr, true, { act: n.power.ask }) + powerClusterSvg(n.power, false),
    dial: dialClusterSvg(lead, { other: { text: '', rpm: '' }, h: 500 }),
    loop: loopSvg({ ...glanceModel({ ...o, asked: o.band, strips: (feed(o.live, 0, anchors), feed(o.live, 5 * S, anchors), stripsNow({ ...o, snap: { elapsedMs: 9 * S } })) }), words: true }),
  };
};

test('Q: It says "On target" and I am standing still? Paused, no view asks anything of me, whatever the legs do', () => {
  const states: Record<string, Parameters<typeof at>[0]> = { 'on target': { watts: 225 }, 'far under': { watts: 60 }, over: { watts: 300 }, 'by heart rate': { watts: 200, hr: 150, mode: 'hr' }, 'in a rest': { watts: 180, rest: true }, 'near max': { watts: 225, hr: 186, ease: 'ease to 150 W' } };
  for (const [state, x] of Object.entries(states)) {
    for (const [view, svg] of Object.entries(views(at(x)))) assert.doesNotMatch(svg.replace(/<path[^>]*>/g, ''), ORDERS, `${view}, ${state}`);
    const riding = Object.values(views(at({ ...x, held: false })));
    assert.ok(riding.every((svg) => ORDERS.test(svg)), `riding, ${state}, every view says what to do`);
  }
});

test('and the stretch to aim for stays drawn, so I can see what I go back to', () => {
  for (const view of ['overview', 'power', 'dial', 'loop']) assert.match(views(at({ watts: 0 }))[view], /cl-tab/, view);
});

test('Q: Workout says I am on target so far, in the step I paused in? Not while it waits; finished steps keep their word', () => {
  const plan = new Plan(PLANS.vo2.steps);
  const log = new StepLog();
  for (let i = 0; i < 60; i++) log.add(0, { watts: 130, hr: 120 }, [112, 150], 'warmup');
  plan.advance();
  for (let i = 0; i < 30; i++) log.add(1, { watts: 230, hr: 160 }, [212, 240], 'work', i * S);
  const rows = storyRows(plan, log, 200, 190, { watts: 231, hr: 161 });
  const now = (held) => storyHtml(rows, 200, 190, 'power', held);
  assert.match(now(false), /ON TARGET SO FAR/);
  assert.doesNotMatch(now(true), /SO FAR/);
  assert.match(now(true), /✓ ON TARGET/);
});

test('a heart near its limit asks nobody to ease off during a pause: the target bar shows the step again', () => {
  const c = new Coach({ mode: 'power', low: 190, high: 210 });
  c.hot = { kind: 'ease', to: { effort: 'ease to 150 W', short: 'Ease to about 150 W' } };
  assert.equal(effortBandText(c), 'ease to 150 W');
  c.pause(0);
  assert.doesNotMatch(effortBandText(c), ORDERS);
  assert.match(effortBandText(c), /\d+–\d+ W/);
});

test('Q: Am I paused? Every drawing goes grey whole, the heart rate too, as in the picture he said yes to (Dec 25)', () => {
  const css = read('paused.css');
  assert.match(css, /:is\(#cluster-view, #glance\) svg \{ filter: var\(--still\); \}/);
});

test('Q: Did the screen change its shape on me? On a short phone the next step moves into the line, and nothing else goes', () => {
  const m = stackModel({ plan: at({ watts: 0 }).plan, mode: 'power', anchor: 200 });
  const short = stackSvg(m, { h: 136 });
  assert.doesNotMatch(short, /class="ss-row"/);
  assert.match(short, />Next: Rest 3 min, then \d+ more</);
});

test('the sign stands on the bar, and says it once', () => {
  const html = read('ride.html');
  assert.match(html, /<p id="paused-sign"[^>]*><i aria-hidden="true"><\/i><b>Paused<\/b><span>for <time id="paused-for">0:00<\/time><\/span><\/p>\s*<!--[^>]*-->\s*<section class="controls">/);
  assert.doesNotMatch(read('styles.css') + read('step-stack.css'), /PAUSED|data-paused|data-held/, 'the old ways of saying it are gone');
  assert.match(read('paused.css'), /\.live-dot \{ display: none; \}/);
});

test('one lime at a time: over a pause that is Resume', () => {
  assert.match(read('ride-bar.css'), /\.pause\[aria-pressed="true"\] \{[^}]*background: var\(--go\)/);
});

test('the ride asks afterwards whether it could be told at a glance', () => {
  const c = CHECKS.find((x) => x.id === 'paused-look');
  assert.ok(c.used('resume', {}) && !c.used('pause', {}));
  assert.match(c.ask, /at a glance/);
});

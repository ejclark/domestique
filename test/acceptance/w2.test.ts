/**
 * W2 live ride glance: the rider's mid-ride questions about Focus, each with
 * its answer key, written before the change that answers it (LESSONS.md).
 * States follow the cognitive walkthrough in tools/audit/glance.mts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneBarsSvg } from '../../src/zone-bars.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const base = { ftp: 220, maxHr: 190 };
const y = (svg, m) => Number(svg.match(new RegExp(`class="tr-num" data-m="${m}"[^>]* y="([\\d.]+)"`))?.[1]);

test('Q: On a heart-rate ride with no power meter, what do I do, and is power being measured?', () => {
  const svg = zoneBarsSvg({ ...base, live: { watts: null, hr: 150, rpm: null }, band: { hr: [130, 145] }, lead: 'hr' }).svg;
  // the coached metric leads: its row sits above power's, so the instruction is the first thing seen
  assert.ok(y(svg, 'hr') < y(svg, 'power'), 'heart rate row should be on top when heart rate is coached');
  assert.match(svg, /▼ 5 bpm less/);
  // a missing sensor says so in words, not a bare "--" over an empty bar
  assert.match(svg, /data-m="power"[^>]*>no power reading</);
  // one zone on screen (r5-b): the uncoached row has no bar, so no dimmed bar either; the words carry it
  assert.doesNotMatch(svg, /data-m="power" data-z=/);
  // cadence missing reads as missing too, not as a number
  assert.match(svg, /no cadence reading/);
});

test('Q: On a power ride, power stays the top row and a live reading shows no "no reading" note', () => {
  const svg = zoneBarsSvg({ ...base, live: { watts: 240, hr: 150, rpm: 90 }, band: { power: [230, 255] }, lead: 'power' }).svg;
  assert.ok(y(svg, 'power') < y(svg, 'hr'));
  assert.doesNotMatch(svg, /no (power|heart rate|cadence) reading/);
});

test('Q: Ten seconds before the step changes, am I on target now, and what comes next and when?', async () => {
  const { TraceView } = await import('../../src/trace.ts');
  // 10 to 15 s out: the plan's colour (cyan) names the next target, its zone and the seconds to go, in place
  // of the zone line
  const early = zoneBarsSvg({ ...base, live: { watts: 245, hr: 170, rpm: 92 }, band: { power: [230, 255] }, next: { power: [90, 120] }, nextIn: 12.4, lead: 'power' }).svg;
  assert.equal(early.match(/class="tr-next"[^>]*>([^<]*)</)?.[1], 'next Z1 90–120 W in 12 s');
  assert.match(early, /on target: hold it/); // now stays the verdict
  assert.doesNotMatch(early, /3–8 min efforts/);
  // the last 10 s (F-22): the countdown and the next step are the biggest thing, watts smaller but primary
  const svg = zoneBarsSvg({ ...base, live: { watts: 245, hr: 170, rpm: 92 }, band: { power: [230, 255] }, next: { power: [90, 120] }, nextIn: 9.6, lead: 'power' }).svg;
  assert.match(svg, /class="tr-count"[^>]*font-size="46">Next step in 10 s</);
  assert.equal(svg.match(/class="tr-next"[^>]*>([^<]*)</)?.[1], 'then ease to 90–120 W');
  assert.match(svg, /class="tr-num" data-m="power"[^>]*font-size="34"[^>]*>245</);
  assert.match(svg, />✓ on target</); // now stays the verdict, beside the number
  assert.doesNotMatch(svg, /3–8 min efforts/);
  // outside the last seconds, no next line
  assert.doesNotMatch(zoneBarsSvg({ ...base, live: { watts: 245 }, band: { power: [230, 255] }, lead: 'power' }).svg, /tr-next/);
  // the live view passes the seconds left in the step
  const el = { innerHTML: '' };
  const view = new TraceView(madeUp(el));
  const plan = { done: false, idx: 0, steps: [{ kind: 'work', ms: 180000, target: [1.05, 1.15] }, { kind: 'rest', ms: 120000, target: [0.4, 0.55] }], left: () => 8000 };
  view.update({ live: { watts: 240, hr: 165, rpm: 90 }, coach: { mode: 'power', anchors: { power: 220, hr: 190 }, low: 231, high: 253 }, plan, now: 1000, bars: true });
  assert.match(el.innerHTML, /class="tr-count"[^>]*>Rest in 8 s</);
  assert.match(el.innerHTML, /class="tr-next"[^>]*>then ease to 88–121 W</);
});

test('Q: On a power interval, heart rate is off its guide: do I need to do anything about it?', () => {
  const st = (live) => zoneBarsSvg({ ...base, live, band: { power: [230, 255], hr: [160, 175] }, lead: 'power' }).svg.match(/class="tr-state" data-m="hr"[^>]*>([^<]*)</)?.[1];
  // no: heart rate lags power, so the row says where it sits and points back to the coached metric
  assert.equal(st({ watts: 150, hr: 128 }), 'below guide · follow power');
  assert.equal(st({ watts: 245, hr: 180 }), 'above guide · follow power');
  assert.equal(st({ watts: 245, hr: 168 }), 'in guide'); // nothing to resolve, nothing added
  // and on a heart-rate ride, power's guide points back to heart rate
  const hrRide = zoneBarsSvg({ ...base, live: { watts: 300, hr: 140 }, band: { power: [150, 200], hr: [135, 150] }, lead: 'hr' }).svg;
  assert.match(hrRide, /class="tr-state" data-m="power"[^>]*>above guide · follow HR</);
});

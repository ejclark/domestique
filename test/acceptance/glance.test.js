/**
 * Glance views (src/glance.js, src/glance-draw.js): Bars (E2), Dial (F3), Loop (E1), one model.
 * Rider questions: live-01/06 "am I where I should be?", live-03 "how long?", live-04 "what's next, when?",
 * live-07 "am I resting right?". Eric, Dec 21: the picture carries the instruction (words off by default),
 * every view shows what's next, and motion must actually run (the drawing keeps one shape so CSS glides).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Plan, PLANS } from '../../src/plan.js';
import { glanceModel, glanceScale, stepScale, GLANCE_DRAW } from '../../src/glance.js';
import { dialSvg, loopSvg, loopPoint, dialPoint, shareOf } from '../../src/glance-draw.js';
import { barsSvg } from '../../src/glance-sketch.js';
import { CHARTERS } from '../../src/view-charters.js';
import { VIEWS } from '../../src/views.js';

const anchors = { power: 200, hr: 190 };
function at(kind, rep, inSec) {
  const p = new Plan(PLANS.vo2.steps);
  while (!(p.current().kind === kind && (p.current().rep ?? 0) === rep)) p.advance();
  p.tick(inSec * 1000, true);
  return p;
}
const active = (o = {}) => glanceModel({ plan: at('work', 1, 90), live: { watts: 204, hr: 184, rpm: 96 }, mode: 'power', anchors, ...o });
const rest = () => glanceModel({ plan: at('rest', 1, 90), live: { watts: 96, hr: 132, rpm: 88 }, mode: 'power', anchors });
const tags = (svg) => [...svg.matchAll(/<(\w+)/g)].map((m) => m[1]).join(' ');

test('8 W short mid-interval: under, band-edge words for the voice, 1:30 left, next is the rest', () => {
  const m = active();
  assert.equal(m.state, 'under');
  assert.equal(m.say, 'Push above 212 W');
  assert.equal(m.title, 'Interval 1 of 5 · 4 left after this');
  assert.equal(m.next.name, 'Rest');
});

test('the picture carries the instruction: no words on screen by default, all three views', () => {
  for (const draw of [barsSvg, dialSvg, loopSvg]) {
    const svg = draw({ ...active(), words: false });
    assert.doesNotMatch(svg, />Push above 212 W</, draw.name);
    assert.match(svg, /data-state="under"/, `${draw.name} colours the off-target mark`);
    assert.match(svg, />1:30</, `${draw.name} shows time left`);
  }
  assert.match(barsSvg({ ...active(), words: true }), />Push above 212 W</, 'words are an option');
});

test('every view shows what is next and when', () => {
  for (const draw of [barsSvg, dialSvg, loopSvg]) {
    assert.match(draw(active()), /Rest/, draw.name);
    assert.match(draw(rest()), /Interval 2 of 5/, draw.name);
    // Bars (sketch E2) names the next step under its own big time left: "Next: Rest, ..."
    assert.match(draw(active()), /(NEXT · IN 1:30|Next in 1:30|>Next: rest)/, draw.name);
  }
});

test('a second later the drawing has the same shape, so bars, needle and dot glide instead of jumping', () => {
  const later = glanceModel({ plan: at('work', 1, 91), live: { watts: 230, hr: 185, rpm: 97 }, mode: 'power', anchors });
  for (const draw of [barsSvg, dialSvg, loopSvg]) assert.equal(tags(draw(later)), tags(draw(active())), draw.name);
  const css = readFileSync(new URL('../../glance.css', import.meta.url), 'utf8');
  assert.match(css, /\.g-pfill \{ transition: width/);
  assert.match(css, /\.g-loop-done \{ transition: stroke-dasharray/);
  assert.match(css, /\.g-needle, \.g-dot \{ transition: transform/);
});

test('the power bar stops short of the target box at 204 and sits in it at 226', () => {
  const short = barsSvg(active());
  const fill = (svg) => Number(/class="sk-fill"[^>]*width:([\d.]+)px/.exec(svg)[1]);
  const box = (svg) => Number(/class="sk-box" x="([\d.]+)"/.exec(svg)[1]);
  assert.ok(24 + fill(short) < box(short), 'bar ends left of the box');
  const on = barsSvg(active({ live: { watts: 226 } }));
  assert.ok(24 + fill(on) > box(on));
});

test('dial and loop geometry: ends, halfway, finish at the top', () => {
  assert.deepEqual(dialPoint(0).map(Math.round), [60, 360]);
  assert.deepEqual(dialPoint(1).map(Math.round), [340, 360]);
  const [x0, y0] = loopPoint(0);
  const [xh, yh] = loopPoint(0.5);
  assert.equal(Math.round(x0), 200);
  assert.ok(Math.abs(xh - 200) < 0.5 && yh > y0 + 400, 'halfway is the bottom of the loop');
  assert.equal(shareOf(-5, [0, 269]), 0);
});

test('no glance without a live step or with the coached sensor lost; a missing reading is a dash', () => {
  assert.equal(glanceModel({ plan: null, live: {}, mode: 'power', anchors }), null);
  assert.equal(glanceModel({ plan: at('work', 1, 10), live: { watts: 200 }, mode: 'power', anchors, lost: ['power'] }), null);
  assert.match(barsSvg(active({ live: { watts: null, hr: null } })), />-- W</);
});

test('the bars zoom on the step so an 8 W gap shows (about 2 px a watt on a 368 px bar)', () => {
  const [b0, b1] = stepScale([212, 240], false);
  assert.ok(368 / (b1 - b0) >= 2.5, `${(368 / (b1 - b0)).toFixed(2)} px per W`);
  assert.ok(b0 < 204 && b1 > 240);
  assert.deepEqual(stepScale([0, 110], true), [0, 183]);
});

test('heart-rate mode draws in bpm and shows power small; the ride scale stays for reference', () => {
  const m = glanceModel({ plan: at('work', 2, 30), live: { watts: 230, hr: 150, rpm: 90 }, mode: 'hr', anchors });
  assert.equal(m.unit, 'bpm');
  assert.equal(m.other, '230 W');
  const p = new Plan(PLANS.vo2.steps);
  assert.deepEqual(glanceScale(p, 'power', 200), [0, Math.round(240 * 1.12)]);
});

test('Bars, Dial and Loop are one-screen views; Loop is a pilot; each lens has a drawing', () => {
  for (const v of ['focus', 'dial', 'lap']) assert.ok(VIEWS.includes(v) && CHARTERS[v].focus, v);
  assert.deepEqual([CHARTERS.focus.pill, CHARTERS.dial.pill, CHARTERS.lap.pill], ['Bars', 'Dial', 'Loop']);
  assert.equal(CHARTERS.lap.pilot, true);
  assert.deepEqual(Object.keys(GLANCE_DRAW).sort(), ['', 'dial', 'lap']);
});

test('the morph walks text beside elements, so the time beside its "left" tspan updates', () => {
  const src = readFileSync(new URL('../../src/svg-morph.js', import.meta.url), 'utf8');
  assert.match(src, /childNodes\.length !== b\.childNodes\.length/);
  assert.match(src, /x\.nodeValue = y\.nodeValue/);
});

test('the dial shows your number as a needle from the centre (riders read a rim marker as the target)', () => {
  const svg = dialSvg(active());
  assert.match(svg, /class="g-needle" data-state="under" style="transform:rotate\(-?[\d.]+deg\)"/);
  assert.doesNotMatch(svg, /g-mark|g-arc-v/);
});

test('the loop says one lap is this interval and which way round it runs', () => {
  const svg = loopSvg(active());
  assert.match(svg, />one lap = this interval</);
  assert.match(svg, /class="g-dir"/);
  assert.match(loopSvg(rest()), />one lap = this rest</);
});

/**
 * Glance views (src/glance.js, src/glance-draw.js): Bars (E2), Loop (E1), one model. Dial was
 * the third until Dec 22; its keys are in dial-riders.test.js now.
 * Rider questions: live-01/06 "am I where I should be?", live-03 "how long?", live-04 "what's next, when?",
 * live-07 "am I resting right?". Eric, Dec 21: the picture carries the instruction (words off by default),
 * every view shows what's next, and motion must actually run (the drawing keeps one shape so CSS glides).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Plan, PLANS, bandOf } from '../../src/plan.js';
import { glanceModel, glanceScale, stepScale, GLANCE_DRAW } from '../../src/glance.js';
import { loopSvg, loopPoint, shareOf } from '../../src/glance-draw.js';
import { barsSvg } from '../../src/glance-sketch.js';
import { Ride } from '../../src/clusters.js';
import { numbersOf, stripsNow } from '../../src/cluster-views.js';
import { CHARTERS } from '../../src/view-charters.js';
import { VIEWS } from '../../src/views.js';

const anchors = { power: 200, hr: 190 };
function at(kind, rep, inSec) {
  const p = new Plan(PLANS.vo2.steps);
  while (!(p.current().kind === kind && (p.current().rep ?? 0) === rep)) p.advance();
  p.tick(inSec * 1000, true);
  return p;
}
let clockSec = 9000; // each model is a ride of its own: a clock that went back starts another record (cluster-views.js feed)
const show = (o) => {
  clockSec -= 60;
  const step = o.plan?.current();
  const asked = o.asked ?? (step ? bandOf(step, o.mode, anchors[o.mode]) : null);
  const at = (sec) => stripsNow({ ...o, band: asked, snap: { elapsedMs: (clockSec + sec) * 1000 } });
  at(0);
  at(5);
  return glanceModel({ ...o, asked, strips: at(10) });
};
const active = (o = {}) => show({ plan: at('work', 1, 90), live: { watts: 204, hr: 184, rpm: 96 }, mode: 'power', anchors, ...o });
const rest = () => show({ plan: at('rest', 1, 90), live: { watts: 96, hr: 132, rpm: 88 }, mode: 'power', anchors });
const tags = (svg) => [...svg.matchAll(/<(\w+)/g)].map((m) => m[1]).join(' ');

test('8 W short mid-interval: under, band-edge words for the voice, 1:30 left, next is the rest', () => {
  const m = active();
  assert.equal(m.state, 'under');
  assert.equal(m.say, 'Push above 212 W');
  assert.equal(m.title, 'Interval 1 of 5 · 4 left after this');
  assert.equal(m.next.name, 'Rest');
});

test('the picture carries the instruction: no words on screen by default, both views', () => {
  for (const draw of [barsSvg, loopSvg]) {
    const svg = draw({ ...active(), words: false });
    assert.doesNotMatch(svg, />Push above 212 W</, draw.name);
    assert.match(svg, /data-state="under"/, `${draw.name} colours the off-target mark`);
    assert.match(svg, />1:30</, `${draw.name} shows time left`);
  }
  assert.match(barsSvg({ ...active(), words: true }), />Push above 212 W</, 'words are an option');
});

test('every view shows what is next and when', () => {
  for (const draw of [barsSvg, loopSvg]) {
    assert.match(draw(active()), /Rest/, draw.name);
    assert.match(draw(rest()), /Interval 2 of 5/, draw.name);
    // Bars (sketch E2) names the next step under its own big time left: "Next: Rest, ..."
    assert.match(draw(active()), /(NEXT · IN 1:30|Next in 1:30|>Next: rest)/, draw.name);
  }
});

test('a second later the drawing has the same shape, so bars and dot glide instead of jumping', () => {
  const later = show({ plan: at('work', 1, 91), live: { watts: 230, hr: 185, rpm: 97 }, mode: 'power', anchors });
  for (const draw of [barsSvg, loopSvg]) assert.equal(tags(draw(later)), tags(draw(active())), draw.name);
  const css = readFileSync(new URL('../../glance.css', import.meta.url), 'utf8');
  assert.match(css, /\.g-loop-done \{ transition: stroke-dasharray/);
  assert.match(css, /\.g-dot \{ transition: transform/);
});

test('the power bar stops short of the target box at 204 and sits in it at 226', () => {
  const short = barsSvg(active());
  const fill = (svg) => Number(/class="sk-fill"[^>]*width:([\d.]+)px/.exec(svg)[1]);
  const box = (svg) => Number(/class="sk-box" x="([\d.]+)"/.exec(svg)[1]);
  assert.ok(24 + fill(short) < box(short), 'bar ends left of the box');
  const on = barsSvg(active({ live: { watts: 226 } }));
  assert.ok(24 + fill(on) > box(on));
});

test('loop geometry: halfway, finish at the top', () => {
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

test('heart-rate mode draws in bpm; the ride scale stays for reference', () => {
  const m = glanceModel({ plan: at('work', 2, 30), live: { watts: 230, hr: 150, rpm: 90 }, mode: 'hr', anchors });
  assert.equal(m.unit, 'bpm');
  const p = new Plan(PLANS.vo2.steps);
  assert.deepEqual(glanceScale(p, 'power', 200), [0, Math.round(240 * 1.12)]);
});

test('Bars and Loop are one-screen views; Loop is a pilot; each lens has a drawing', () => {
  for (const v of ['focus', 'lap']) assert.ok(VIEWS.includes(v) && CHARTERS[v].focus, v);
  assert.deepEqual([CHARTERS.focus.pill, CHARTERS.lap.pill], ['Bars', 'Loop']);
  assert.equal(CHARTERS.lap.pilot, true);
  assert.deepEqual(Object.keys(GLANCE_DRAW).sort(), ['', 'lap']);
});

test('the morph walks text beside elements, so the time beside its "left" tspan updates', () => {
  const src = readFileSync(new URL('../../src/svg-morph.js', import.meta.url), 'utf8');
  assert.match(src, /childNodes\.length !== b\.childNodes\.length/);
  assert.match(src, /x\.nodeValue = y\.nodeValue/);
});

test('the loop says one lap is this interval and which way round it runs', () => {
  const svg = loopSvg(active());
  assert.match(svg, />one lap = this interval</);
  assert.match(svg, /class="g-dir"/);
  assert.match(loopSvg(rest()), />one lap = this rest</);
});

// Eric, Dec 22: the zone bars of Power and Heart rate "could fit inside of the track", instead of a watts bar "without the
// heart or the power zones", and "we could just leverage the same component there".
const strips = (svg) => svg.split('class="sc-v"').slice(1);
const lit = (part) => [...part.matchAll(/<rect class="ov-zs" data-on="(\w+)"/g)].map((z) => z[1] === 'true');

test('Q: Which zone am I in, for power and for heart? Loop answers with the shared strip, power first, inside the track', () => {
  const svg = loopSvg(active());
  const [power, hr, more] = strips(svg);
  assert.equal(more, undefined);
  assert.match(power, />204<tspan[^>]*>W</);
  assert.match(hr, />184<tspan[^>]*>bpm</);
  assert.deepEqual([lit(power).length, lit(power).indexOf(true)], [7, 3], '204 W of 200 is Z4 of seven');
  assert.deepEqual([lit(hr).length, lit(hr).indexOf(true)], [5, 4], '184 of 190 is Z5 of five');
  assert.equal(svg.match(/>184</g).length, 1, 'heart rate once');
  assert.doesNotMatch(svg, /g-ptrack|g-pfill/, 'the old bar is gone');
  // every strip corner stays inside the ring's inner edge (radius 150 less half its 20 stroke, below the straight at y 326)
  for (const [, x, y, w, h] of svg.matchAll(/class="ov-zs"[^>]*x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) {
    const half = Math.sqrt(140 ** 2 - Math.max(0, +y + +h - 326) ** 2);
    assert.ok(+x > 200 - half + 3 && +x + +w < 200 + half - 3, `clear of the track at y ${y}`);
  }
});

test('Q: Where should I be, and which way? The target is lit with its own edges, on the coached number alone', () => {
  const [power, hr] = strips(loopSvg(active()));
  assert.match(power, /cl-tab/);
  assert.match(power, />212\u2013240 W</);
  assert.match(power, />Push \+8</);
  assert.doesNotMatch(hr, /cl-tab|Push|Ease/);
  const [easy] = strips(loopSvg(rest()));
  assert.match(easy, />under 110 W</);
  assert.match(easy, />On target</);
});

test('the target the rider moved is the one Loop shows, on the strip and by the dot', () => {
  const m = active({ asked: [195, 220] });
  assert.equal(m.state, 'on');
  assert.match(loopSvg(m), />195\u2013220 W</);
  assert.match(loopSvg(m), /class="g-dot" data-state="on"/);
});

test('a heart rate ride puts the heart on top; with no pedals there is one strip', () => {
  const [first, second] = strips(loopSvg(active({ mode: 'hr' })));
  assert.match(first, /bpm<[\s\S]*cl-tab/);
  assert.match(second, />204</);
  assert.equal(strips(loopSvg(active({ mode: 'hr', live: { watts: null, hr: 170, rpm: null } }))).length, 1);
});

test('no strap: no heart strip. A strap that went quiet mid-ride keeps its place and says so', () => {
  const one = loopSvg(active({ live: { watts: 204, hr: null, rpm: 96 } }));
  assert.equal(strips(one).length, 1);
  assert.doesNotMatch(one, /bpm/);
  const o = { plan: at('work', 1, 90), mode: 'power', anchors, band: [212, 240] };
  stripsNow({ ...o, live: { watts: 204, hr: 170 }, snap: { elapsedMs: 0 } });
  stripsNow({ ...o, live: { watts: 204, hr: 170 }, snap: { elapsedMs: 200000 } });
  const [, hr] = stripsNow({ ...o, live: { watts: 204, hr: null }, snap: { elapsedMs: 205000 }, lost: ['hr'] });
  assert.deepEqual([hr.m.value, hr.missing], [null, 'strap lost']);
  const both = loopSvg(active());
  const gone = loopSvg({ ...active(), strips: [active().strips[0], hr] });
  assert.match(gone, />strap lost</);
  assert.equal(tags(gone), tags(both), 'nothing jumps');
});

test('paused asks for nothing, and a heart brought down says the coach\'s own words', () => {
  assert.doesNotMatch(strips(loopSvg(active({ held: true }))).join(''), /Push/);
  const r = new Ride({ ftp: 200, maxHr: 190 });
  const { hr } = numbersOf(r, { mode: 'hr', ease: 'ease to 150 W' });
  assert.match(loopSvg({ ...active(), strips: [{ m: hr, unit: 'bpm' }] }), />Ease to 150 W</, 'watts beside a heart keep their unit');
});

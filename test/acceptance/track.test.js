/**
 * Track view (src/track-view.js, sketch B2, a pilot). Q (sketch round 1):
 * riders loved the lap but missed the target at a glance, so the target lane
 * is named in the middle and time left and what to do are the sky's rows.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Plan, PLANS } from '../../src/plan.js';
import { skyModel } from '../../src/sky-view.js';
import { trackSvg, radiusOf, pointAt } from '../../src/track-view.js';
import { CHARTERS } from '../../src/view-charters.js';
import { VIEWS } from '../../src/views.js';

const anchors = { power: 200, hr: 190 };
function at(kind, rep, inSec) {
  const p = new Plan(PLANS.vo2.steps);
  while (!(p.current().kind === kind && (p.current().rep ?? 0) === rep)) p.advance();
  p.tick(inSec * 1000, true);
  return p;
}

test('8 W short mid-interval: the lane is named, the rider is amber, time left and the instruction lead', () => {
  const svg = trackSvg(skyModel({ plan: at('work', 1, 90), live: { watts: 204, hr: 184, rpm: 96 }, mode: 'power', anchors }));
  assert.match(svg, />W · lane 212–240 W</);
  assert.match(svg, /class="tk-rider" data-state="under"/);
  assert.match(svg, />1:30</);
  assert.match(svg, />Push above 212 W</);
  assert.match(svg, />184 bpm · 96 rpm</);
});

test('one lap is one step: halfway through, the rider is at the top of the oval', () => {
  const [x0, y0] = pointAt(0, 1);
  const [xh, yh] = pointAt(0.5, 1);
  assert.ok(Math.abs(x0 - xh) < 0.5 && yh < y0, 'start at the bottom, halfway at the top');
});

test('higher on the banking means more watts, on the ride\u2019s fixed scale', () => {
  assert.ok(radiusOf(240, [0, 269]) > radiusOf(212, [0, 269]));
  assert.equal(radiusOf(-5, [0, 269]), radiusOf(0, [0, 269]));
});

test('focus is a setting of a view: the sky and the track fit one screen, and the track is a pilot', () => {
  assert.ok(VIEWS.includes('lap'));
  assert.equal(CHARTERS.focus.focus, true);
  assert.equal(CHARTERS.lap.focus, true);
  assert.equal(CHARTERS.lap.pilot, true);
  assert.ok(!CHARTERS.all.focus && !CHARTERS.data.focus, 'Workout and Data scroll');
});

test('the track keeps the ride controls (Lap, Pause, Stop, effort) on screen', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../sky.css', import.meta.url), 'utf8');
  const rule = /data-lens="lap"\] \.ride > :is\(([^)]*)\) \{ display: none/.exec(css);
  assert.ok(rule, 'the track hides a named list of sections');
  for (const keep of ['.controls', '.effort-bar', '#summary', '.sheet-body']) assert.ok(!rule[1].includes(keep), `${keep} stays`);
});

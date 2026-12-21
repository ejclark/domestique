/**
 * Sky Focus (src/sky-view.js, sketch D3). Rider questions from the frozen
 * bank and the deprivation test, answered by the model the screen draws:
 * live-01/06 "am I where I should be, what do I change?", live-03 "how long
 * until this hard part is over?", live-07 "am I resting right?",
 * live-04/13 "what's next, how many are left?".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Plan, PLANS } from '../../src/plan.js';
import { skyModel, skySvg, skyScale } from '../../src/sky-view.js';

const anchors = { power: 200, hr: 190 };
/** The VO2 plan moved to a step, then `inSec` seconds into it. */
function at(kind, rep, inSec) {
  const p = new Plan(PLANS.vo2.steps);
  while (!(p.current().kind === kind && (p.current().rep ?? 0) === rep)) p.advance();
  p.tick(inSec * 1000, true);
  return p;
}

test('8 W short mid-interval: push above the band edge the voice names, 1:30 left, 4 after this', () => {
  const m = skyModel({ plan: at('work', 1, 90), live: { watts: 204, hr: 184, rpm: 96 }, mode: 'power', anchors });
  assert.equal(m.state, 'under');
  assert.equal(m.say, 'Push above 212 W');
  assert.equal(m.gap, '8 W short');
  assert.equal(m.title, 'Interval 1 of 5 · 4 left after this');
  assert.equal(m.bandText, '212–240 W');
  assert.match(m.next.text, /^Rest/);
  const svg = skySvg(m);
  assert.match(svg, />1:30</);
  assert.match(svg, />Push above 212 W</);
  assert.match(svg, /data-state="under"/);
  assert.match(svg, />184 bpm</);
});

test('in a rest under the ceiling: resting right, and the next interval leads the second line', () => {
  const m = skyModel({ plan: at('rest', 1, 90), live: { watts: 96, hr: 132, rpm: 88 }, mode: 'power', anchors });
  assert.equal(m.state, 'on');
  assert.equal(m.say, 'Easy: resting right');
  assert.equal(m.title, 'Rest · 4 intervals to go');
  assert.equal(m.bandText, 'under 110 W');
  assert.match(skySvg(m), />Next: Interval 2 of 5/);
});

test('heart-rate mode draws the sky in bpm and shows power small', () => {
  const m = skyModel({ plan: at('work', 2, 30), live: { watts: 230, hr: 150, rpm: 90 }, mode: 'hr', anchors });
  assert.equal(m.unit, 'bpm');
  assert.equal(m.state, 'under');
  assert.match(m.say, /^Pick it up, above 162 bpm$/);
  assert.equal(m.other, '230 W');
});

test('no sky without a live plan step or with the coached sensor lost', () => {
  assert.equal(skyModel({ plan: null, live: {}, mode: 'power', anchors }), null);
  assert.equal(skyModel({ plan: at('work', 1, 10), live: { watts: 200 }, mode: 'power', anchors, lost: ['power'] }), null);
});

test('a missing reading is a dash, never zero', () => {
  const m = skyModel({ plan: at('work', 1, 10), live: { watts: null, hr: null }, mode: 'power', anchors });
  assert.equal(m.state, 'missing');
  assert.match(skySvg(m), />--</);
  assert.match(skySvg(m), />-- bpm</);
});

test('the scale holds for the whole ride, so the sun never jumps between steps', () => {
  const p = new Plan(PLANS.vo2.steps);
  const s = skyScale(p, 'power', 200);
  assert.deepEqual(s, [0, Math.round(240 * 1.12)]);
  p.advance();
  assert.deepEqual(skyScale(p, 'power', 200), s);
});

test('the band words move below the band when the sun rides its top edge', () => {
  const m = skyModel({ plan: at('work', 1, 90), live: { watts: 240, hr: 180 }, mode: 'power', anchors });
  const svg = skySvg(m);
  const sunY = Number(/<circle cx="[\d.]+" cy="([\d.]+)"/.exec(svg)[1]);
  const labelY = Number(/class="sky-band-t" x="[\d.]+" y="([\d.]+)"/.exec(svg)[1]);
  assert.ok(labelY > sunY + 20, `label ${labelY} clear of sun ${sunY}`);
});

test('the band words sit on the side away from the sun', () => {
  const late = skySvg(skyModel({ plan: at('work', 1, 175), live: { watts: 226 }, mode: 'power', anchors }));
  assert.match(late, /class="sky-band-t" x="12" y="[\d.]+" text-anchor="start"/);
  const early = skySvg(skyModel({ plan: at('work', 1, 5), live: { watts: 226 }, mode: 'power', anchors }));
  assert.match(early, /class="sky-band-t" x="388" y="[\d.]+" text-anchor="end"/);
});

test('a group ride keeps its riders panel in the sky Focus', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../../sky.css', import.meta.url), 'utf8');
  assert.match(css, /\.tiles > :not\(#duo\)/);
  assert.doesNotMatch(css, /:is\(\.tiles,/);
});

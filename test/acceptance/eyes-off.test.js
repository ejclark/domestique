/**
 * Eyes-off (issue #4): what the voice says when the screen is hidden
 * (docs/eyes-off.md). Each test is a live task from the frozen bank, ridden
 * on the same seeded virtual ride the eyes-off prompts are built from.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { heardFor } from '../../tools/eyes-off/render.mjs';
import { Coach } from '../../src/coach.js';

const bank = JSON.parse(readFileSync(new URL('../ux/tasks.json', import.meta.url), 'utf8'));
const task = (id) => bank.tasks.find((t) => t.id === id);

// live-07 "I'm in a rest. Am I resting right?" Key: no, power is over the rest band
// (117 W against 80-110 W): ease under 110 W. The voice promises to speak when you
// drift out of your target, so within the last 30 s it says the ceiling.
test('live-07: a rest ridden over its band is said by voice, as a target', () => {
  const heard = heardFor(task('live-07'));
  assert.ok(heard.some((h) => /^Ease under 110 watts\./.test(h.text)), `heard: ${JSON.stringify(heard)}`);
});

// Root cause of live-07's silence: one in-band second inside a run over the band reset
// the out-of-band clock and chimed "Back in your band", so a rider hovering just over
// the ceiling with ordinary second-to-second power noise was never told.
test('a run over the band is not undone by one in-band second', () => {
  const coach = new Coach({ mode: 'power', low: 80, high: 110 });
  coach.ceilingOnly = true;
  const watts = [122, 120, 118, 109, 121, 124, 119, 108, 120, 123]; // over, with a dip every few seconds
  const said = [];
  for (let s = 1; s <= 60; s++) {
    const { cue } = coach.update(s * 1000, { watts: watts[s % watts.length], hr: 120 });
    if (cue) said.push([s, cue]);
  }
  assert.ok(said.some(([, c]) => /^Ease under 110 watts\./.test(c)), JSON.stringify(said));
  assert.ok(!said.some(([, c]) => /Back in your band/.test(c)), JSON.stringify(said));
});

test('back in the band, held, still gets its "back in" after a nudge', () => {
  const coach = new Coach({ mode: 'power', low: 80, high: 110 });
  coach.ceilingOnly = true;
  const said = [];
  for (let s = 1; s <= 120; s++) {
    const { cue } = coach.update(s * 1000, { watts: s <= 60 ? 125 : 100, hr: 120 });
    if (cue) said.push([s, cue]);
  }
  assert.ok(said.some(([, c]) => /^Ease under 110 watts\./.test(c)), JSON.stringify(said));
  assert.ok(said.some(([s, c]) => s > 60 && /Back in your band/.test(c)), JSON.stringify(said));
});

test('the trail\'s edge: averaging exactly the ceiling counts as back in, a hair over does not', () => {
  const run = (back) => {
    const coach = new Coach({ mode: 'power', low: 80, high: 110 });
    coach.ceilingOnly = true;
    const said = [];
    for (let s = 1; s <= 90; s++) {
      const w = s <= 50 ? 125 : back[s % back.length];
      const { cue } = coach.update(s * 1000, { watts: w, hr: 120 });
      if (cue && s > 50) said.push(cue);
    }
    return said;
  };
  assert.ok(run([110]).includes('Back in your band.'));
  // 110 and 111 alternate: every 110 reading is in band, but the trail averages 110.5, over it
  assert.ok(!run([110, 111]).includes('Back in your band.'));
});

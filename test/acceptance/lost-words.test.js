/**
 * The rider's questions as an interval starts while a sensor is gone (made-up rides, Dec 26): the coach said "Go. 190 to 210
 * watts." to a rider with no watts to read, beside a screen that asked for a feel of 4 to 5 out of 10.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Coach } from '../../src/coach.js';
import { Workout } from '../../src/workout.js';
import { fallbackTarget, lossLine } from '../../src/spotlight.js';
import { standIn } from '../../src/step-stack.js';
import { installFakeDom, memoryStorage } from '../../tools/replay/fake-dom.mjs';

installFakeDom();
const ANCHORS = { power: 200, hr: 185 };

/** A whole workout with the coached sensor gone or not. @returns {{said: string[], screens: string[], workout: Workout}} */
function ridden({ mode, plan = 'threshold', gone = () => true, powerOk = false, sec = 3000 }) {
  const said = [];
  const coach = new Coach({ mode, low: 100, high: 140 });
  coach.anchors = ANCHORS;
  let t = 0;
  const lost = (step) => (gone(t) ? fallbackTarget({ mode, kind: mode, step, ftp: 200, powerOk, anchors: ANCHORS }) : null);
  const workout = new Workout({ say: (x) => { said.push(x); return true; }, onBand() {}, storage: memoryStorage(), lost });
  workout.start(coach, 0, false, plan);
  const screens = [];
  for (; t < sec; t++) {
    workout.tick({ now: t * 1000, live: { watts: powerOk ? 150 : null, hr: null, rpm: 88 }, phase: 'riding' });
    const step = workout.plan.current();
    if (step && !workout.plan.done) screens.push(standIn(lost(step)));
  }
  return { said, screens, workout };
}

test('Q1 my power is gone as the interval starts: what do I ride by?', () => {
  const { said, screens } = ridden({ mode: 'power' });
  const steps = said.filter((x) => /^Go|^Rest\.|seconds\. Then|Cool|Warm/i.test(x));
  assert.ok(steps.length > 8, steps.join(' / '));
  for (const x of steps) assert.doesNotMatch(x, /\bto \d+ watts|under \d+ watts/i, 'watts he cannot read');
  assert.ok(steps.includes('Go. By feel: 4 to 5 out of 10.'), steps.join(' / '));
  assert.ok(steps.some((x) => /Then by feel: 4 to 5 out of 10, for 8 minutes\.$/.test(x)));
  assert.ok(steps.includes('Rest. Spin easy.'));
  assert.ok(screens.includes('Feel 4\u20135 of 10'), 'the same as on the screen');
});

test('Q2 my strap is gone and my power reads: which number do I follow?', () => {
  const { said } = ridden({ mode: 'hr', powerOk: true });
  assert.ok(said.includes('Go. By power: 190 to 210 watts.'), said.join(' / '));
  assert.ok(said.some((x) => /^Rest\. By power: under \d+ watts\.$/.test(x)));
  for (const x of said) assert.doesNotMatch(x, /beats/, 'beats he cannot read');
});

test('Q3 my power is back mid-interval: what am I riding to now?', () => {
  const { workout } = ridden({ mode: 'power', gone: () => false, sec: 700 });
  const line = (kind, o) => lossLine(kind, 'back', { mode: 'power', planned: true, ...o });
  assert.equal(workout.target(), '190 to 210 watts');
  assert.deepEqual([line('power', { target: workout.target() }).say, line('power', { target: workout.target() }).kind], ['Power back: 190 to 210 watts.', 'step']);
  assert.equal(ridden({ mode: 'power', gone: () => false, sec: 1075 }).workout.target(), '', 'ten seconds before the rest, the rest is the news');
  assert.equal(ridden({ mode: 'power', gone: () => false, sec: 1100 }).workout.target(), '', 'and in it there is nothing to aim at');
  assert.equal(line('hr', { target: workout.target() }).say, 'Heart rate back.', 'the other sensor changed nothing');
  assert.equal(line('power', { planned: false, target: '' }).say, 'Power back.');
});

test('Q4 nothing is wrong: do I hear what I always heard?', () => {
  const { said } = ridden({ mode: 'power', gone: () => false });
  assert.ok(said.includes('Go. 190 to 210 watts.'));
  assert.ok(said.some((x) => /Then 190 to 210 watts, for 8 minutes\.$/.test(x)));
});

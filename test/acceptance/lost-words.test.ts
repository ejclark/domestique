/**
 * The rider's questions as an interval starts while a sensor is gone (made-up rides, Dec 26): the coach said "Go. 190 to 210
 * watts." to a rider with no watts to read, beside a screen that asked for a feel of 4 to 5 out of 10.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Coach } from '../../src/coach.ts';
import { Workout } from '../../src/workout.ts';
import { fallbackTarget, lossLine } from '../../src/spotlight.ts';
import { standIn } from '../../src/step-stack.ts';
import { installFakeDom, memoryStorage } from '../../tools/replay/fake-dom.mts';

installFakeDom();
const ANCHORS = { power: 200, hr: 185 };

/** A whole workout with the coached sensor gone or not. */
function ridden({ mode, plan = 'threshold', gone = () => true, powerOk = false, sec = 3000, watts = () => (powerOk ? 150 : null) }: { mode: any; plan?: string; gone?: (...a: any[]) => any; powerOk?: boolean; sec?: number; watts?: (...a: any[]) => any }): {said: string[], screens: string[], workout: Workout} {
  const said = [];
  const coach = new Coach({ mode, low: 100, high: 140 });
  coach.anchors = ANCHORS;
  let t = 0;
  const lost = (step) => (gone(t) ? fallbackTarget({ mode, kind: mode, step, ftp: 200, powerOk, anchors: ANCHORS }) : null);
  const workout = new Workout({ say: (x) => { said.push(x); return true; }, onBand() {}, storage: memoryStorage(), lost });
  workout.start(coach, 0, false, plan);
  const screens = [];
  for (; t < sec; t++) {
    workout.tick({ now: t * 1000, live: { watts: watts(t), hr: null, rpm: 88 }, phase: 'riding' });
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

test('Q5 my power dropped out for most of an interval: am I marked down for it?', () => {
  // the first of ten 30-second efforts read for its first eight seconds, on the way up; then nothing
  const start = 600;
  const some = (from) => ridden({ mode: 'power', plan: 'anaerobic', sec: start + 35, gone: (t) => t > start + from, watts: (t) => (t > start + from ? null : t > start ? 211 : 120) });
  const blind = some(8).said.at(-1);
  assert.equal(blind, 'Rest. Spin easy.', 'no average, no eased targets, nothing about how much VO2 work it was');
  const read = some(26);
  assert.match(read.said.at(-1), /averaged 208 watts/, 'read nearly to its end, it is told as before');
});

test('Q4 nothing is wrong: do I hear what I always heard?', () => {
  const { said } = ridden({ mode: 'power', gone: () => false });
  assert.ok(said.includes('Go. 190 to 210 watts.'));
  assert.ok(said.some((x) => /Then 190 to 210 watts, for 8 minutes\.$/.test(x)));
});

test('Q4 I made it harder, and then my power came back: is it the range on my screen?', () => {
  for (const [mode, says] of [['power', (c) => `${c.low} to ${c.high} watts`], ['hr', (c) => `under ${c.high} beats`]] as const) {
    const { workout } = ridden({ mode, gone: () => false, sec: 700 });
    const { coach } = workout;
    coach.nudge(1, 700000); // the screen draws the coach's own range
    assert.equal(workout.target(), says(coach), 'the plan\'s range, from before he changed it (made-up ride 25, Dec 26)');
  }
});

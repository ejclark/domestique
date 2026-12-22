// Picture rounds (ADR 0044): the facts come from the ride and the plan, never the screen, and the grade is honest
// about its sample (three riders in one agent count as one look at each task).
import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeRound, passes } from '../../tools/ux-eval/view-round.mjs';
import { truthOf } from '../../tools/ux-eval/view-shots.mjs';

const steady = (secs, r) => Array.from({ length: secs + 1 }, () => r);

test('the facts of a moment: target, gap, time left and what is next, from the readings and the plan', () => {
  const t = truthOf({ id: 'x', plan: 'vo2', mode: 'power', at: 690 }, steady(690, { watts: 200, hr: 150, rpm: 90 }));
  assert.equal(t.step, 'Interval 1 of 5');
  assert.equal(t.target, '212 to 240 W');
  assert.equal(t.againstTarget, '12 under');
  assert.equal(t.timeLeftInStep, '1:30');
  assert.equal(t.next, 'Rest, 3:00');
});

test('a silent strap is no reading, and a free ride has no target or time left', () => {
  const t = truthOf({ id: 'x', plan: 'steady', mode: 'power', at: 60, quiet: ['hr'] }, steady(60, { watts: 150, hr: 140, rpm: 90 }));
  assert.equal(t.heartRate, null);
  assert.equal(t.target, 'none');
  assert.equal(t.timeLeftInStep, null);
});

test('an answer passes when every group matches and nothing barred does', () => {
  const task = { must: [['push', 'more'], ['1[0-5]\\s*w']], mustNot: ['ease off'] };
  assert.equal(passes(task, 'Push about 12 W more'), true);
  assert.equal(passes(task, 'Push a bit'), false);
  assert.equal(passes(task, 'Ease off 12 W, not more'), false);
});

test('a round counts tasks solved by most riders, and gives the interval on tasks, not on answers', () => {
  const tasks = [{ id: 'a', must: [['yes']] }, { id: 'b', must: [['yes']] }];
  const say = (a, b) => [{ id: 'a', answer: a, ease: 6 }, { id: 'b', answer: b, ease: 2 }];
  const g = gradeRound(tasks, [say('yes', 'no'), say('yes', 'yes'), say('no', 'no')]);
  assert.equal(g.solved, 1);
  assert.equal(g.attempts, 6);
  assert.equal(g.pass, 0.5);
  assert.equal(g.ease, 4);
  assert.ok(g.ci.hi - g.ci.lo > 0.5, 'two tasks say very little');
});

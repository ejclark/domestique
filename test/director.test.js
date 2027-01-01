/** Tests for the voice director, VO2 work time and the quick demo plan. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Director, speechMs } from '../src/director.js';
import { vo2Time } from '../src/zones.js';
import { PLANS, Plan, quickSteps, QUICK_PACE } from '../src/plan.js';
import { pivotFor } from '../src/pivots.js';
import { lengthSaid as mins } from '../src/kit/time/clock.js';

const rig = () => {
  let t = 0;
  const spoken = [];
  const chimes = [];
  const d = new Director({ speak: (s) => spoken.push(s), chime: (k) => chimes.push(k), now: () => t });
  return { d, spoken, chimes, at: (ms) => (t = ms) };
};

test('director: a line the phone would not say is over, so nothing waits for it', () => {
  const { d, spoken, at } = rig();
  d.answer('Okay, a lap every 10 minutes. Say undo that if I got it wrong.');
  at(100);
  d.unheard('some older line');
  assert.equal(d.answer('Next.'), false, 'another line failing says nothing about this one');
  d.unheard('Okay, a lap every 10 minutes. Say undo that if I got it wrong.');
  assert.equal(d.line.cut, true);
  assert.equal(d.until, 100);
  assert.equal(d.answer('Next.'), true);
  assert.equal(spoken.at(-1), 'Next.');
  const { until } = d;
  at(until + 5000);
  d.unheard('Next.');
  assert.equal(d.until, until, 'one long over stays over since then');
});

test('director: events always speak, info waits for quiet, lower never cuts in (F-14)', () => {
  const { d, spoken, at } = rig();
  assert.equal(d.say('Go. 212 to 240 watts.', 'step'), true);
  at(1000);
  assert.equal(d.say('Status line.', 'info'), false); // still playing a step line
  at(5000);
  assert.equal(d.say('Status line.', 'info'), false); // needs 40 s of quiet
  assert.equal(d.say('Push a little.', 'nudge'), false); // needs 15 s
  at(20000);
  assert.equal(d.say('Push a little.', 'nudge'), true);
  at(20500);
  assert.equal(d.say('Feeling strong?', 'choice'), true); // a choice cuts in
  at(70000);
  assert.equal(d.say('Push a little.', 'nudge'), true);
  at(90000);
  assert.equal(d.say('Push a little.', 'nudge'), false); // same line within 30 s
  at(101000);
  assert.equal(d.say('Push a little.', 'nudge'), true); // repeats allowed after 30 s
  assert.equal(spoken.length, 5);
});

test('director: same line twice is dropped, small good news is a chime', () => {
  const { d, spoken, chimes, at } = rig();
  d.say('Rest. Ease under 110 watts.', 'step');
  at(10000);
  assert.equal(d.say('Rest. Ease under 110 watts.', 'step'), false);
  assert.equal(d.say('Back in your band.', 'nudge'), true);
  assert.deepEqual(chimes, ['good']);
  assert.equal(spoken.length, 1);
  assert.ok(speechMs('one two three') > speechMs('one'));
});

test('VO2 work counts zones 5 to 7, or heart rate zone 5 with no power', () => {
  assert.equal(vo2Time([1, 2, 3, 4, 5, 6, 7], [9, 9, 9, 9, 9]), 18);
  assert.equal(vo2Time([0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 30]), 30);
});

test('quick demo: three short intervals, offers and stretches shrink with it', () => {
  const steps = quickSteps(PLANS.vo2.steps);
  assert.deepEqual(steps.map((s) => s.kind), ['warmup', 'work', 'rest', 'work', 'rest', 'work', 'cooldown']);
  assert.equal(steps.reduce((a, s) => a + s.sec, 0), 20 + 35 * 3 + 30 * 2 + 15);
  const p = new Plan(steps, QUICK_PACE);
  p.tick(20000 + 26000, true); // 9 s left in interval 1
  const offer = pivotFor({ plan: p, live: { watts: 230, hr: 170 }, anchors: { power: 200, hr: 190 }, reservePct: 80, hotMs: 0, offered: new Set() });
  assert.equal(offer.id, 'strong');
  assert.equal(offer.options[0].label, '+12 s');
  p.extend(60);
  assert.equal(p.left(), 9000 + 12000);
  assert.equal(mins(90000), '90 seconds');
  assert.equal(mins(180000), '3 minutes');
  assert.equal(mins(60000), '1 minute');
});

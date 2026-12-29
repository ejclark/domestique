/**
 * hplan (issue #4): heuristic findings H4 and H5, as rider questions with
 * answer keys worked out from the stated rules (difficulty.js, story.js).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Difficulty, repVerdict, RIDE_RAISE_CAP, TOTAL_CAP } from '../../src/difficulty.js';
import { planNote } from '../../src/workout.js';
import { StepLog, storyRows, storyHtml } from '../../src/story.js';
import { Plan } from '../../src/plan.js';

const memory = () => {
  const store = new Map();
  return { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
};

// H4 "I averaged 280 W on a 212–240 W interval and the screen told me to ease. Did that raise my plan?"
// Key: no. Over the band is over, not strong; the plan stays.
test('H4: an interval ridden over its band does not raise the plan', () => {
  assert.equal(repVerdict(280, [212, 240]), null);
  assert.equal(repVerdict(247.3, [212, 240]), null); // just past 103% of the top (247.2)
  assert.equal(repVerdict(247.2, [212, 240]), 'strong'); // 103% of the top, the window's edge
  assert.equal(repVerdict(235.2, [212, 240]), 'strong'); // 98% of the top
  assert.equal(repVerdict(235.1, [212, 240]), null);
  assert.equal(repVerdict(206, [180, 200]), 'strong'); // exactly 103% of a 200 W top
  assert.equal(repVerdict(206.01, [180, 200]), null);
  assert.equal(repVerdict(196, [180, 200]), 'strong'); // exactly 98%
  const d = new Difficulty();
  assert.equal(d.interval(repVerdict(280, [212, 240])), 0);
  assert.equal(d.level, 1);
});

// H4 "I nailed the top of interval 1. Does that stick for next time?" Key: it lifts the rest of this
// ride 1%; the next ride keeps a raise only after two or more strong intervals (2-for-2). Guards F-11 too: no raise without a ceiling.
test('H4: one strong interval lifts this ride only; two earn a kept raise', () => {
  const store = memory();
  const one = new Difficulty();
  assert.equal(one.interval('strong'), 0.01);
  assert.equal(one.interval(null), 0);
  one.save(store, 'vo2');
  assert.equal(Difficulty.load(store, 'vo2'), 1);
  const two = new Difficulty();
  two.interval('strong');
  two.interval('strong');
  two.save(store, 'vo2');
  assert.equal(Difficulty.load(store, 'vo2'), 1.02);
  const eased = new Difficulty();
  assert.equal(eased.interval('weak'), -0.02); // a missed one eases at once, and easing is always kept
  eased.save(store, 'vo2');
  assert.equal(Difficulty.load(store, 'vo2'), 0.98);
});

// H4 "How far can one ride, or many, push my targets up?" Key: 2% a ride, 5% over the plan as written.
test('H4: raises stop at 2% a ride and 5% in total, easing is never blocked', () => {
  assert.equal(RIDE_RAISE_CAP, 0.02);
  assert.equal(TOTAL_CAP, 1.05);
  const d = new Difficulty();
  for (let i = 0; i < 12; i++) d.interval('strong');
  for (let i = 0; i < 5; i++) d.nudge('harder');
  assert.equal(d.level, 1.02);
  assert.equal(d.nudge('easier'), -0.03); // easing still works after the cap
  assert.equal(d.level, 0.99);
  const store = memory();
  store.setItem('ride-coach:level:vo2', '1.15'); // a level saved under the old 15% ceiling
  assert.equal(Difficulty.load(store, 'vo2'), 1.05);
  const carried = new Difficulty(1.04);
  carried.nudge('harder');
  assert.equal(carried.level, 1.05); // the ride may add 2%, but not past 5% in total
});

// H4 "Why does this interval read 4% higher than the plan?" Key: carried from the last ride; tap to ride it as written.
test('H4: a carried level says so on screen, and how to undo it', () => {
  assert.equal(planNote('up', 2, 'carried'), 'Started 2% up, carried from your last ride \u00b7 tap the level to ride it as written');
  assert.equal(planNote('down', 3, 'carried'), 'Started 3% down, carried from your last ride \u00b7 tap the level to ride it as written');
});

// H5 "I just started my rest. Am I resting right?" (power falling from 190 W to 94 W, live reading on target)
// Key: the Workout view gives no average verdict while the rider is still easing off; once judged,
// it judges the rest after the ease-down, so 94 W reads on target, never "too hard".
test('H5: a rest is not judged while the rider is easing off, then judged after it', () => {
  const plan = new Plan([{ kind: 'work', sec: 480, rep: 1 }, { kind: 'rest', sec: 240, rep: 1 }, { kind: 'work', sec: 480, rep: 2 }]);
  const log = new StepLog();
  for (let i = 0; i < 480; i++) log.add(0, { watts: 200, hr: 165 }, [190, 210], 'work', i * 1000);
  plan.advance();
  const coming = [190, 170, 150, 130, 115, 104, 98, 96, 95, 94];
  coming.forEach((w, i) => log.add(1, { watts: w, hr: 165 - i }, [80, 110], 'rest', i * 1000));
  plan.inStep = 10000;
  let rows = storyRows(plan, log, 200, 190, { watts: 94, hr: 156 });
  assert.equal(rows[1].verdict, null);
  assert.equal(rows[1].hrVerdict, null); // heart rate is still coming down: not graded in a rest
  let html = storyHtml(rows, 200, 190);
  assert.doesNotMatch(html, /TOO HARD/);
  for (let i = 10; i < 60; i++) log.add(1, { watts: 94, hr: 150 }, [80, 110], 'rest', i * 1000);
  plan.inStep = 60000;
  rows = storyRows(plan, log, 200, 190, { watts: 94, hr: 150 });
  assert.equal(rows[1].verdict, 'ok');
  html = storyHtml(rows, 200, 190);
  assert.match(html, /ON TARGET SO FAR/);
  assert.doesNotMatch(html, /TOO HARD/);
  // the same rest, finished: still on target, and its last 15 s spinning up to the next interval don't count
  for (let i = 60; i < 225; i++) log.add(1, { watts: 94, hr: 140 }, [80, 110], 'rest', i * 1000);
  for (let i = 225; i < 240; i++) log.add(1, { watts: 180, hr: 140 }, [80, 110], 'rest', i * 1000);
  plan.advance();
  plan.inStep = 0;
  rows = storyRows(plan, log, 200, 190, null);
  assert.equal(rows[1].verdict, 'ok');
  // a rest really ridden hard after the ease-down is still called too hard
  const hot = new StepLog();
  for (let i = 0; i < 120; i++) hot.add(1, { watts: 140, hr: 160 }, [80, 110], 'rest', i * 1000);
  const p2 = new Plan(plan.steps.map((s) => ({ ...s, sec: s.ms / 1000 })));
  p2.advance();
  p2.inStep = 120000;
  assert.equal(storyRows(p2, hot, 200, 190, null)[1].verdict, 'hot');
});

// H5 edges, worked out from restAvg's stated rule: judged from 30 s in, up to 15 s before an interval, scaled by pace.
test('H5: the judged part of a rest starts at 30 s and stops 15 s before the next interval', async () => {
  const { restAvg, REST_EASE_MS, REST_SPIN_MS } = await import('../../src/story.js');
  assert.equal(REST_EASE_MS, 30000);
  assert.equal(REST_SPIN_MS, 15000);
  assert.equal(restAvg([[29999, 190, null]], 240000), null);
  assert.equal(restAvg([[29999, 190, null], [30000, 90, null]], 240000), 90);
  assert.equal(restAvg([[224999, 90, null], [225000, 200, null]], 240000), 90);
  assert.equal(restAvg([[224999, 90, null], [225000, 200, null]], 240000, 1, false), 145); // no interval next: the end counts
  assert.equal(restAvg([[5999, 190, null], [6000, 90, null], [27000, 200, null]], 30000, 0.2), 90); // quick demo: 6 s and 3 s
  assert.equal(restAvg([[40000, null, 150]], 240000), null); // no power reading: no verdict, not zero
  const { storyRows: rows } = await import('../../src/story.js');
  const plan = new Plan([{ kind: 'rest', sec: 240, rep: 1 }, { kind: 'cooldown', sec: 60 }]);
  const log = new StepLog();
  log.add(0, { watts: 90, hr: 120 }, [80, 110], 'rest', 30000);
  log.add(0, { watts: 140, hr: 120 }, [80, 110], 'rest', 230000);
  plan.inStep = 235000;
  assert.equal(rows(plan, log, 200, 190, null)[0].verdict, 'high'); // 115 W: a cool-down next, so the end counts
});

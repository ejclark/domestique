/** Tests for Data's interval-by-interval story. */
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('a step is judged against its target, a rest only against its ceiling', async () => {
  const { stepVerdict } = await import('../src/story.ts');
  assert.equal(stepVerdict('work', 230, [225, 254]), 'ok');
  assert.equal(stepVerdict('work', 200, [225, 254]), 'under');
  assert.equal(stepVerdict('work', 280, [225, 254]), 'over');
  assert.equal(stepVerdict('rest', 60, [80, 110]), 'ok');
  assert.equal(stepVerdict('rest', 140, [80, 110]), 'hot');
  assert.equal(stepVerdict('work', null, [225, 254]), null);
});

test('rows show what was ridden, what is being ridden and what is next', async () => {
  const { StepLog, storyRows, storyHead, storyHtml } = await import('../src/story.ts');
  const { Plan } = await import('../src/plan.ts');
  const plan = new Plan([{ kind: 'warmup', sec: 180 }, { kind: 'work', sec: 180, rep: 1 }, { kind: 'rest', sec: 60, rep: 1 }, { kind: 'work', sec: 180, rep: 2 }]);
  const log = new StepLog();
  for (let i = 0; i < 60; i++) log.add(0, { watts: 130, hr: 120 }, [112, 150], 'warmup');
  plan.advance();
  for (let i = 0; i < 30; i++) log.add(1, { watts: 230, hr: 160 }, [212, 240], 'work', i * 1000);
  const rows = storyRows(plan, log, 200, 190, { watts: 231, hr: 161 });
  assert.deepEqual(rows.map((r) => r.state), ['done', 'now', 'next', 'next']);
  assert.equal(rows[0].verdict, 'ok');
  assert.equal(Math.round(rows[1].watts), 230);
  assert.equal(rows[2].watts, null);
  assert.equal(storyHead(rows), '2 intervals planned');
  const html = storyHtml(rows, 200, 190);
  assert.match(html, /Interval by interval/);
  assert.match(html, /now · /);
  assert.match(html, /under 110 W/); // a rest shows its ceiling
  assert.match(html, /avg so far/); // the step being ridden says its numbers are so far
  assert.match(html, /ON TARGET SO FAR/);
  assert.match(html, /<b>231<\/b> W/); // the step being ridden shows the live number
  assert.match(html, /polyline/); // and the ride as a line in its lane
  assert.match(html, /guide \d+\u2013\d+/); // each ridden step of 3 min or more has a heart-rate guide
  assert.equal(rows[1].hrVerdict === null, false);
  assert.equal(rows[2].hrBand, null); // a 1-minute rest has none
});

test('the head counts intervals on target once one is done', async () => {
  const { storyHead } = await import('../src/story.ts');
  const rows = [
    { kind: 'work', state: 'done' as const, verdict: 'ok' },
    { kind: 'rest', state: 'done' as const, verdict: 'hot' },
    { kind: 'work', state: 'done' as const, verdict: 'under' },
    { kind: 'work', state: 'now' as const, verdict: 'ok' },
  ];
  assert.equal(storyHead(rows), 'Interval 1 on target, interval 2 under target; 1 to go');
});

test('a target the coach moved says so in its row', async () => {
  const { StepLog, storyRows, storyHtml } = await import('../src/story.ts');
  const { Plan } = await import('../src/plan.ts');
  const plan = new Plan([{ kind: 'work', sec: 60, rep: 1 }, { kind: 'rest', sec: 60, rep: 1 }, { kind: 'work', sec: 60, rep: 2 }]);
  plan.setLevel(1.04);
  const html = storyHtml(storyRows(plan, new StepLog(), 200, 190), 200);
  assert.match(html, /coach raised 4%/);
});

test('zones run through the story: chart stripes, zone chips, target named by zone', async () => {
  const { StepLog, storyRows, storyHtml } = await import('../src/story.ts');
  const { Plan } = await import('../src/plan.ts');
  const plan = new Plan([{ kind: 'work', sec: 60, rep: 1 }, { kind: 'rest', sec: 60, rep: 1 }]);
  const log = new StepLog();
  for (let i = 0; i < 20; i++) log.add(0, { watts: 225, hr: 172 }, [212, 240], 'work', i * 1000);
  const html = storyHtml(storyRows(plan, log, 200, 190, { watts: 226, hr: 172 }), 200, 190);
  assert.match(html, /class="zscale"/); // a zone scale on the chart
  assert.match(html, /class="sy-z" data-m="power" data-z="5">Z5</); // your power's zone beside the number
  assert.match(html, /target Z5 VO2 max/); // the step's target named by its zone
  assert.match(html, /power in Z5 for \d+% of it/); // time in the target zone, metric named
});

test('a free ride tells its story ten minutes at a time, by engine', async () => {
  const { StepLog, freeRows, storyHtml, BLOCK_MS } = await import('../src/story.ts');
  const log = new StepLog();
  for (let i = 0; i < 600; i++) log.add(0, { watts: 200, hr: 165 }, [0, Infinity], 'free', i * 1000);
  for (let i = 0; i < 120; i++) log.add(1, { watts: 230, hr: 178 }, [0, Infinity], 'free', i * 1000);
  const rows = freeRows(log, BLOCK_MS + 120000, { watts: 232, hr: 179 });
  assert.deepEqual(rows.map((r) => r.state), ['done', 'now']);
  const html = storyHtml(rows, 200, 190);
  assert.match(html, /ten minutes at a time/);
  assert.match(html, /0 to 10 min/);
  assert.match(html, /heart rate mostly in Z4 \(100%\): hard, lactate likely building/);
  assert.match(html, /12:00 so far/);
  assert.doesNotMatch(html, /ON TARGET|target /); // no plan, so no verdicts to chase
});

test('the list reads like a feed: the one under way, then newest finished first, then still to come', async () => {
  const { feed } = await import('../src/story.ts');
  const rows = [{ name: 'a', state: 'done' }, { name: 'b', state: 'done' }, { name: 'c', state: 'now' }, { name: 'd', state: 'next' }, { name: 'e', state: 'next' }];
  const order = feed(rows).map((r) => (typeof r === 'symbol' ? '|' : r.name));
  assert.deepEqual(order, ['c', 'b', 'a', '|', 'd', 'e']);
  assert.deepEqual(feed(rows.slice(0, 2)).map((r) => (r as typeof rows[number]).name), ['b', 'a']); // ride over: newest first, nothing to come
});

test('finished steps add detail: peak power and heart rate for intervals, the fall for rests', async () => {
  const { stepDetail } = await import('../src/story.ts');
  const work = { kind: 'work', pts: Array.from({ length: 30 }, (_, i): [number, number, number] => [i * 1000, i === 10 ? 900 : 220 + i, 150 + i]) };
  assert.equal(stepDetail(work), 'best 5 s 366 W · heart rate 152 to 177'); // a 900 W spike is damped over 5 s
  const rest = { kind: 'rest', pts: Array.from({ length: 30 }, (_, i): [number, number, number] => [i * 1000, 100, 175 - i]) };
  assert.equal(stepDetail(rest), 'heart rate fell 25 bpm, 173 to 148');
});
